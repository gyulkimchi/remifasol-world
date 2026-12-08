// AI 도우미 탭 — ① 선생님 찾아 주는 AI  ② 자동 예약 AI (결제는 언제나 사람이 지갑에서 승인)
// 서버(/api/agent, Claude)가 연결돼 있으면 그걸로 말뜻을 이해하고, 없으면 앱 안의 규칙으로 이해해요.
import { Fragment, useEffect, useRef, useState } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'
import { TEACHERS, COUNTRIES, tzOf, modesOf } from './teachers.js'
import { slotDays, slotsFor } from './availability.js'
import { shopStore, kindOf } from './shop.js'
import { fmtTime, fmt24 } from './BookingSheet.jsx'
import { reviewStore } from './reviews.js'
import { loadChats } from './ChatTab.jsx'

const DOW = ['일', '월', '화', '수', '목', '금', '토']
const RULES_KEY = 'rw-ai-rules'
const CHAT_KEY = 'rw-ai-chat'

const TIMES = {
  아침: [7, 11], 오전: [7, 11], 점심: [11, 14], 낮: [12, 17], 오후: [12, 18], 저녁: [18, 21], 밤: [20, 23],
}
const CATEGORY = {
  타악기: ['타블라'], 드럼: ['타블라'], 북: ['타블라'], 리듬: ['타블라'],
  노래: ['판소리'], 보컬: ['판소리'], 소리: ['판소리'],
  현악기: ['시타르', '사랑기', '가야금', '코라', '밴조', '플라멩코 기타'],
  기타: ['플라멩코 기타', '블루스 기타'], 관악기: ['재즈 트럼펫'], 나팔: ['재즈 트럼펫'],
  국악: ['가야금', '판소리'], 재즈: ['재즈 트럼펫'], 블루그래스: ['밴조'], 플라멩코: ['플라멩코 기타'],
}

const loadJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* 무시 */ } }

const instrumentsOf = (t) => (t.instruments?.length ? t.instruments : [t.instrument]).filter(Boolean)
const hourText = (h, m = 0) => `${h < 12 ? `오전 ${h}` : h === 12 ? '낮 12' : `오후 ${h - 12}`}시${m ? ` ${m}분` : ''}`
const myTime = (d) => `${DOW[d.getDay()]}요일 ${d.getMonth() + 1}/${d.getDate()} ${d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })}`
const theirTime = (d, t) => d.toLocaleTimeString('ko-KR', { timeZone: tzOf(t.country, t.city), hour: 'numeric', minute: '2-digit' })

// ── 말 이해하기 (앱 안의 규칙) ─────────────────────────────
export function parseLocal(text) {
  const s = text.replace(/\s+/g, ' ')
  const f = {}
  const country = Object.keys(COUNTRIES).find((c) => s.includes(c))
  if (country) f.country = country
  const allInst = [...new Set(TEACHERS.flatMap(instrumentsOf))]
  const inst = allInst.filter((x) => s.includes(x))
  if (inst.length) f.instruments = inst
  else {
    const cat = Object.keys(CATEGORY).find((k) => s.includes(k))
    if (cat) f.instruments = CATEGORY[cat]
  }
  const who = TEACHERS.find((t) => t.name && s.includes(t.name))
  if (who) f.teacherId = who.id
  const budget = s.match(/(?:한\s?달|월|매달)\s*\$?\s*(\d+)\s*(?:달러|불|usd|\$)?/i)
  if (budget) f.budget = Number(budget[1])
  const price = s.replace(budget?.[0] || '§', '').match(/\$?\s*(\d+)\s*(?:달러|불|usd|\$)?\s*(?:이하|까지|아래|미만|안에서|안쪽|이내)/i)
  if (price) f.maxPrice = Number(price[1])
  if (/대면|직접|만나|오프라인|현지에서/.test(s)) f.mode = 'inperson'
  else if (/화상|온라인|비대면|영상으로/.test(s)) f.mode = 'video'
  const days = []
  if (/주말/.test(s)) days.push(0, 6)
  if (/평일/.test(s)) days.push(1, 2, 3, 4, 5)
  DOW.forEach((d, i) => { if (new RegExp(`${d}요일`).test(s)) days.push(i) })
  if (days.length) f.days = [...new Set(days)]
  const exact = s.match(/(아침|오전|낮|오후|저녁|밤)?\s*(\d{1,2})\s*시/)
  if (exact) {
    let h = Number(exact[2])
    if (['오후', '저녁', '밤'].includes(exact[1]) && h < 12) h += 12
    if (!exact[1] && h < 7) h += 12
    f.hour = h
    if (!exact[1] && h >= 7 && h < 12) f.hourAlt = h + 12 // '7시'처럼 오전·오후를 안 말하면 저녁 7시도 같이 찾아요
  } else {
    const part = Object.keys(TIMES).find((k) => s.includes(k))
    if (part) f.hours = TIMES[part]
  }
  if (/매주|자동|정기|매번|알아서|꾸준히|규칙/.test(s)) f.auto = true
  const md = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/)
  const now = new Date()
  if (md) {
    const d = new Date(now.getFullYear(), Number(md[1]) - 1, Number(md[2]))
    if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(d.getFullYear() + 1)
    f.date = ymd(d)
  } else if (/오늘|내일|모레/.test(s)) {
    const d = new Date(now); d.setDate(d.getDate() + (/모레/.test(s) ? 2 : /내일/.test(s) ? 1 : 0)); f.date = ymd(d)
  }
  return f
}

// 서버(Claude)가 있으면 먼저 물어보고, 없으면 앱 안의 규칙으로
// ── AI 2판: 앱 상태를 같이 보내고, 답을 한 글자씩 받아요 ─────────────
// 내가 이미 넣은 예약 요청(채팅 기록 기준)
function myBookings() {
  const out = []
  try {
    for (const [tid, list] of Object.entries(loadChats() || {})) {
      for (const m of list || []) {
        if (m.type !== 'pending' || !m.start) continue
        const st = m.status || 'waiting'
        if (st !== 'waiting' && st !== 'accepted') continue
        if (new Date(m.start).getTime() < Date.now() - 3 * 60 * 60 * 1000) continue // 시작 후 3시간까지는 진행 중인 레슨으로 봐요
        out.push({ teacherId: tid, start: new Date(m.start), status: st, mode: m.mode, amount: m.amount })
      }
    }
  } catch { /* 무시 */ }
  return out.sort((a, b) => a.start - b.start)
}

export function buildContext(walletConnected, rules, opt = {}) {
  const mine = myBookings()
  const now = new Date()
  const lines = [`오늘(학생 기준): ${ymd(now)} (${DOW[now.getDay()]}) ${fmt24(now)}`, `학생 지갑 연결: ${walletConnected ? '됨' : '안 됨'}`]
  if (opt.role === 'teacher') lines.push('지금 계정: 선생님 (선생님 지갑으로 들어와 있어요. 아래 예약 목록은 수강생이 이 선생님들에게 넣은 요청 기록이에요.)')
  else lines.push('지금 계정: 수강생')
  // 중요한 것부터: 결제한 예약 → NFT → 규칙 → 빈 시간
  lines.push('', '[학생이 이미 결제한 예약] (결제 완료·예약금 보관 중. 같은 시간은 빈 시간 목록에서 빠져 있어요)')
  if (!mine.length) lines.push('- 없음')
  else lines.push(`- 결제한 예약은 모두 ${mine.length}건 (같은 시간에 겹쳐 결제된 것 포함)`)
  const seen = new Map()
  for (const b of mine) { const k = `${b.teacherId}|${b.start.getTime()}|${b.mode}`; seen.set(k, { b, n: (seen.get(k)?.n || 0) + 1 }) }
  for (const { b, n } of [...seen.values()].slice(0, 30)) lines.push(`- ${TEACHERS.find((t) => t.id === b.teacherId)?.name || b.teacherId} ${ymd(b.start)}(${DOW[b.start.getDay()]}) ${fmt24(b.start)} ${b.mode === 'inperson' ? '대면' : '화상'} $${b.amount} · ${b.status === 'accepted' ? '선생님 수락(확정)' : '선생님 수락 대기'}${n > 1 ? ` · 같은 시간이 ${n}번 겹쳐 결제됨` : ''}`)
  lines.push('', '[NFT 샵] (여기 없는 선생님은 올린 NFT가 없어요)')
  for (const t of TEACHERS) {
    if (t.mine) continue
    const items = shopStore.items(t.id)
    if (items.length) lines.push(`- ${t.id} ${t.name}(${t.country}): ${items.map((x) => `"${x.title}" $${x.price}${x.freeFor ? `(영수증 ${x.freeFor}개면 무료)` : ''} 남은 ${x.supply - x.sold}개`).join(', ')}`)
  }
  if (rules?.length) lines.push('', `[학생의 자동 예약 규칙] ${rules.map((r) => `${TEACHERS.find((t) => t.id === r.teacherId)?.name || r.teacherId} 매주 ${DOW[r.day]} ${r.hour}시 월 $${r.budget}`).join(', ')}`)
  if (opt.brief) return lines.join('\n') // 도움 창: 빈 시간 목록은 빼고 빠르게
  lines.push('', '[선생님별 빈 시간 전체, 오늘부터 60일] (학생 시간 기준. 날짜: 시작 시각들)')
  for (const t of TEACHERS) {
    if (t.mine) continue
    const out = []
    for (const day of slotDays(60)) {
      const sl = slotsFor(t, day).filter((d) => !mine.some((b) => b.teacherId === t.id && b.start.getTime() === d.getTime()))
      if (sl.length) out.push(`${ymd(day)}(${DOW[day.getDay()]}) ${sl.map((d) => fmt24(d)).join(' ')}`)
    }
    lines.push(`- ${t.id} ${t.name} (${modesOf(t).map((m) => (m === 'inperson' ? '대면' : '화상')).join('·')}): ${out.length ? out.join(' / ') : '60일 안에 빈 시간 없음'}`)
  }
  return lines.join('\n')
}

export async function chatStream({ text, history, context, mode }, onText) {
  const ctrl = new AbortController()
  let timer = setTimeout(() => ctrl.abort(), 20000)
  try {
    const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, history, context, mode }), signal: ctrl.signal })
    if (!r.ok || !r.body || !(r.headers.get('content-type') || '').includes('event-stream')) return null
    const reader = r.body.getReader()
    const dec = new TextDecoder()
    let buf = '', full = '', actions = [], failed = false
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      clearTimeout(timer); timer = setTimeout(() => ctrl.abort(), 20000)
      buf += dec.decode(value, { stream: true })
      let i
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i).trim(); buf = buf.slice(i + 2)
        if (!chunk.startsWith('data:')) continue
        const data = chunk.slice(5).trim()
        if (data === '[DONE]') continue
        let ev
        try { ev = JSON.parse(data) } catch { continue }
        if (ev.t) { full += ev.t; onText(cleanAi(full, true)) }
        if (ev.actions) actions = ev.actions
        if (ev.error) failed = true
      }
    }
    if (failed && !full) return null
    return { text: cleanAi(full).trim(), actions }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// AI 답에 섞여 나온 내부 표시([show_teachers 호출], [화면에 … 띄웠음] 등)를 지워요
function cleanAi(s, streaming = false) {
  let t = String(s || '').replace(/[ \t]*\[[^\[\]\n]{0,120}?(호출|띄웠음|show_|prepare_|create_auto|_schedule|_nfts|_teachers|_booking)[^\[\]\n]{0,120}?\]/g, '')
  if (streaming) t = t.replace(/[ \t]*\[[A-Za-z_가-힣 ]{0,40}$/, '')
  return t.replace(/\n{3,}/g, '\n\n')
}

// 도구 호출 → 화면에서 쓰는 조건으로 바꾸기
function fromActions(actions) {
  const pick = (n) => actions.find((a) => a.name === n)?.input
  let x
  if ((x = pick('prepare_booking'))) {
    let startIso = x.start_iso
    // 날짜(YYYY-MM-DD)와 시각(HH:MM, 학생 시간)으로 받으면 실제 시각으로 바꿔요
    const dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(x.date || ''), tm = /^(\d{1,2}):(\d{2})$/.exec(x.time || '')
    if (dm && tm) startIso = new Date(+dm[1], +dm[2] - 1, +dm[3], +tm[1], +tm[2]).toISOString()
    // 여러 주를 한꺼번에: dates 목록 + 같은 시각
    const startIsos = tm && Array.isArray(x.dates) ? [...new Set([x.date, ...x.dates].filter(Boolean))].map((d) => /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(d)).filter(Boolean).map((m) => new Date(+m[1], +m[2] - 1, +m[3], +tm[1], +tm[2]).toISOString()) : []
    return { f: { teacherId: x.teacher_id, startIso: startIso || startIsos[0], startIsos, mode: x.mode }, action: 'book', show: '' }
  }
  if ((x = pick('create_auto_rule'))) return { f: { teacherId: x.teacher_id, days: x.weekday != null ? [x.weekday] : undefined, hour: x.hour, budget: x.monthly_budget, auto: true }, action: '', show: '', trusted: true }
  if ((x = pick('show_schedule'))) return { f: { teacherId: x.teacher_id, days: x.days, hours: x.hours, date: x.date }, action: '', show: 'schedule' }
  if ((x = pick('show_nfts'))) return { f: { teacherIds: x.teacher_ids, country: x.country }, action: '', show: 'nft' }
  if ((x = pick('show_teachers'))) return { f: { teacherIds: x.teacher_ids, mode: x.mode }, action: '', show: '' }
  return { f: {}, action: '', show: '' }
}

async function understand(text, history = []) {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    const r = await fetch('/api/agent', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, history, today: `${ymd(new Date())} (${'일월화수목금토'[new Date().getDay()]})` }), signal: ctrl.signal })
    clearTimeout(timer)
    if (r.ok) {
      const j = await r.json()
      if (j && j.filters) return { filters: j.filters, reply: cleanAi(j.reply || ''), show: j.show || '', action: j.action || '', by: 'claude' }
    }
  } catch { /* 서버가 없으면 아래로 */ }
  return { filters: parseLocal(text), show: /nft|엔에프티|음원|악보|굿즈|입장권|마스터클래스/i.test(text) ? 'nft' : /언제|일정|스케줄|빈 ?시간|가능한 ?시간/.test(text) ? 'schedule' : '', action: /예약해|예약 해|결제해|결제 해|신청해|잡아 ?줘|잡아주/.test(text) ? 'book' : '', by: 'local' }
}

// ── 선생님 고르기 ─────────────────────────────
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function slotOk(d, f) {
  if (f.date && ymd(d) !== f.date) return false
  if (f.days?.length && !f.days.includes(d.getDay())) return false
  if (f.hour != null && d.getHours() !== f.hour && d.getHours() !== f.hourAlt) return false
  if (f.hours && (d.getHours() < f.hours[0] || d.getHours() > f.hours[1])) return false
  return true
}

export function recommend(f) {
  const days = slotDays(14)
  const out = []
  for (const t of TEACHERS) {
    if (t.mine) continue
    if (f.teacherId && t.id !== f.teacherId) continue
    if (f.teacherIds?.length && !f.teacherIds.includes(t.id)) continue
    if (f.country && t.country !== f.country) continue
    if (f.instruments?.length && !instrumentsOf(t).some((x) => f.instruments.includes(x))) continue
    if (f.maxPrice && t.price > f.maxPrice) continue
    if (f.mode && !modesOf(t).includes(f.mode)) continue
    let slot = null
    for (const day of days) { slot = slotsFor(t, day).find((d) => slotOk(d, f)); if (slot) break }
    const reasons = []
    if (f.maxPrice) reasons.push(f.maxPrice > t.price ? `예산 $${f.maxPrice}보다 $${f.maxPrice - t.price} 저렴해요` : `예산 $${f.maxPrice}에 딱 맞아요`)
    if (f.mode) reasons.push(f.mode === 'inperson' ? `대면 레슨 가능${t.place ? ` · ${t.place}` : ''}` : '화상 레슨 가능')
    reasons.push(slot ? `${DOW[slot.getDay()]} ${slot.getMonth() + 1}/${slot.getDate()} ${slot.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })} 가능 (현지 ${theirTime(slot, t)})` : '말씀하신 시간에는 비어 있지 않아요')
    if (t.intro) reasons.push(t.intro)
    out.push({ t, slot, reasons, score: (slot ? 10 : 0) + (t.lessons || 0) / 100 })
  }
  const order = (t) => (f.teacherIds?.length ? f.teacherIds.indexOf(t.id) : 0)
  return out.sort((a, b) => order(a.t) - order(b.t) || b.score - a.score).slice(0, 3)
}

// 이번 달 남은 같은 요일 레슨 수 (자동 예약 예산 계산)
function remainingThisMonth(start) {
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1)
  let n = 0
  for (let d = new Date(start); d < end; d.setDate(d.getDate() + 7)) n++
  return n
}

function nextFor(rule) {
  const t = TEACHERS.find((x) => x.id === rule.teacherId)
  if (!t) return null
  for (const day of slotDays(14)) {
    const s = slotsFor(t, day).find((d) => d.getDay() === rule.day && d.getHours() === rule.hour && d.getMinutes() === (rule.minute || 0))
    if (s) return s
  }
  return null
}

// 이 선생님을 추천한 이유: 출신·학교·경력·평점·레슨 횟수
function whyOf(t) {
  const out = []
  out.push(t.who || t.intro)
  if (t.schools?.[0]) out.push(`${t.schools[0]} 졸업`)
  if (t.careers?.[0]) out.push(t.careers[0])
  const rv = reviewStore.forTeacher(t.id)
  if (rv.length) {
    const avg = rv.reduce((a, r) => a + r.stars, 0) / rv.length
    out.push(`평점 ${avg.toFixed(1)} · 후기 ${rv.length}개`)
  }
  if (t.focus) out.push(t.focus)
  if (t.lessons) out.push(`레슨 ${t.lessons}회 완료`)
  if (modesOf(t).includes('inperson')) out.push('화상·대면 레슨 모두 가능')
  return out.filter(Boolean).slice(0, 4)
}

// 선생님 일정: 작은 달력 + 시간 고르기 (고른 시간으로 예약 창)
function ScheduleCard({ s, book, onOpenTeacher, onRequest }) {
  const t = TEACHERS.find((x) => x.id === s.teacherId)
  const days = slotDays(60)
  // 달력에는 언제나 모든 빈 날을 보여 주고, 학생이 말한 조건(날짜·요일·시간)에 맞는 첫 날을 미리 골라 둬요
  const byDay = t ? days.map((d) => slotsFor(t, d)) : []
  const want = byDay.findIndex((x) => x.some((d) => slotOk(d, s.f || {})))
  const first = want >= 0 ? want : Math.max(0, byDay.findIndex((x) => x.length))
  const [di, setDi] = useState(first)
  const [pick, setPick] = useState(null)
  const modes = t ? modesOf(t) : ['video']
  const [mode, setMode] = useState(s.f?.mode && modes.includes(s.f.mode) ? s.f.mode : modes[0])
  const mk = (d) => d.getFullYear() * 12 + d.getMonth()
  const [month, setMonth] = useState(mk(days[first] || days[0]))
  if (!t) return null
  const tz = tzOf(t.country, t.city)
  const sameTz = tz === Intl.DateTimeFormat().resolvedOptions().timeZone
  const base = days[0].getTime()
  const idxOf = (dt) => Math.round((dt.getTime() - base) / 86400000)
  const slots = byDay[di] || []
  const m0 = mk(days[0])
  const monthGrid = (m) => {
    const y = Math.floor(m / 12), mo = m % 12
    const lead = new Date(y, mo, 1).getDay(), last = new Date(y, mo + 1, 0).getDate()
    return (
      <div key={m} className="ai-s2-month">
        <div className="ai-s2-mrow">
          <span className="ai-s2-mlabel"><b>{mo + 1}월</b><small>{y}</small></span>
          <span className="ai-s2-nav">
            <button disabled={m <= m0} onClick={() => setMonth(m - 1)} aria-label="이전 달">‹</button>
            <button disabled={m >= mk(days[days.length - 1])} onClick={() => setMonth(m + 1)} aria-label="다음 달">›</button>
          </span>
        </div>
        <div className="ai-s2-grid">
          {DOW.map((w, k) => <span key={w} className={`w ${k === 0 ? 'sun' : k === 6 ? 'sat' : ''}`}>{w}</span>)}
          {Array.from({ length: lead }, (_, k) => <span key={`b${k}`} />)}
          {Array.from({ length: last }, (_, k) => {
            const dt = new Date(y, mo, k + 1)
            const i = idxOf(dt)
            const open = i >= 0 && i < days.length && byDay[i].length > 0
            return (
              <button key={k} disabled={!open} className={`d${open ? ' open' : ''}${i === di ? ' on' : ''}${dt.getDay() === 0 ? ' sun' : dt.getDay() === 6 ? ' sat' : ''}`} onClick={() => { setDi(i); setPick(null) }}>
                <b>{k + 1}</b><i />
              </button>
            )
          })}
        </div>
      </div>
    )
  }
  const picked = slots.find((x) => x.getTime() === pick)
  const modeName = mode === 'inperson' ? '대면' : '화상'
  const ico = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }
  return (
    <div className="ai-sched2-wrap">
      <div className="ai-sched2">
        <div className="ai-s2-head">
          <div className="ai-s2-title"><b>{t.name} 선생님 일정</b></div>
          <div className="ai-s2-modes">
            <button disabled={!modes.includes('video')} className={mode === 'video' ? 'on' : ''} onClick={() => setMode('video')}>
              <svg {...ico}><rect x="2" y="6" width="14" height="12" rx="2" /><path d="M16 10l6-3v10l-6-3z" /></svg>화상
            </button>
            <button disabled={!modes.includes('inperson')} className={mode === 'inperson' ? 'on' : ''} onClick={() => setMode('inperson')}>
              <svg {...ico}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>대면
            </button>
          </div>
        </div>
        {monthGrid(month)}
        <hr className="ai-s2-sep" />
        {!sameTz && <p className="ai-s2-legend">작은 글씨 = <b>{t.country} {t.city} 시간</b></p>}
        {slots.length === 0 ? <p className="ai-s2-legend">이 날은 가능한 시간이 없어요</p> : (
          <div className="ai-s2-times">
            {slots.map((d) => (
              <button key={d.getTime()} className={pick === d.getTime() ? 'on' : ''} onClick={() => setPick(d.getTime())}>
                <b>{fmt24(d)}</b>{!sameTz && <small>{fmt24(d, tz)}</small>}
              </button>
            ))}
          </div>
        )}
        <div className="ai-s2-foot">
        <button className="ai-s2-prof" onClick={() => onOpenTeacher?.(t)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></svg>프로필
        </button>
        <button className="ai-s2-book" onClick={() => { const d = picked || slots[0]; if (d) onRequest(t, d.toISOString(), mode); else book(t, null, mode) }}>
          <b>{modeName} 예약 요청하기</b>
        </button>
        </div>
      </div>
    </div>
  )
}

// NFT 카드: 종류 이름과 선 아이콘
const NFT_LABEL = { audio: '음원', score: '악보', class: '이용권', concert: '입장권' }
function NftIcon({ kind }) {
  const p = { width: 44, height: 44, viewBox: '0 0 24 24', fill: 'none', stroke: '#fff', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }
  if (kind === 'class') return <svg {...p}><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" /><path d="M22 9v5" /></svg>
  if (kind === 'score') return <svg {...p}><path d="M3 6h18M3 10h18M3 14h18M3 18h18" opacity=".55" /><circle cx="9" cy="16" r="2" /><path d="M11 16V6l5 1.5" /></svg>
  if (kind === 'concert') return <svg {...p}><path d="M3 8a2 2 0 0 0 0 4v4h18v-4a2 2 0 0 0 0-4V4H3z" transform="translate(0 2)" /><path d="M14 6v12" strokeDasharray="1.5 2" /></svg>
  return <svg {...p}><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>
}

// 추천 선생님: 옆으로 넘기는 카드
function PickCarousel({ picks, onOpenTeacher, book }) {
  const [idx, setIdx] = useState(0)
  const list = picks.map((p) => ({ p, t: TEACHERS.find((x) => x.id === p.id) })).filter((x) => x.t)
  if (!list.length) return null
  return (
    <div className="ai-carousel-wrap">
      <div className="ai-carousel" onScroll={(e) => { const el = e.currentTarget; const w = el.firstChild?.offsetWidth || 1; setIdx(Math.round(el.scrollLeft / (w + 10))) }}>
        {list.map(({ p, t }) => (
          <div key={p.id} className="ai-rec">
            <button className="ai-rec-head" onClick={() => onOpenTeacher(t)}>
              <span className="ai-av big">{t.photo ? <img className="av-img" src={t.photo} alt="" /> : t.name[0]}</span>
              <div><b>{t.name} 선생님</b><em>{t.city} · 프로필 보기</em></div>
              <span className="chev">›</span>
            </button>
            <div className="ai-rec-tags">
              <span className="tag">{t.country}</span>
              <span className="tag inst">{instrumentsOf(t)[0]}</span>
            </div>
            <div className="ai-why">
              <small>이 선생님을 추천한 이유</small>
              <ul>{whyOf(t).map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
            <div className="ai-rec-foot">
              <span className="price">${t.price}<small> / 1시간</small></span>
              <button className="primary" onClick={() => book(t, p.slot, p.mode)}>예약하기</button>
            </div>
          </div>
        ))}
      </div>
      {list.length > 1 && <div className="ai-dots">{list.map((_, i) => <i key={i} className={i === idx ? 'on' : ''} />)}</div>}
    </div>
  )
}

const HELLO_TAIL = '배우고 싶은 음악을 편하게 말해 주세요. 시간·예산·레슨 방식에 맞는 선생님을 찾아 드려요. “매주”라고 하시면 자동 예약 규칙도 만들어 드려요.'
const HELLO = { from: 'ai', text: `안녕하세요, 레미파솔 AI 도우미예요. ${HELLO_TAIL}` }
const HELLO_TAIL_T = '예약 요청 수락, 출석 체크, 레슨비 정산처럼 레슨을 하면서 궁금한 점을 편하게 물어보세요.'
function makeHello(role) {
  const h = new Date().getHours()
  const hi = h < 5 ? '늦은 밤이에요!' : h < 11 ? '좋은 아침이에요!' : h < 17 ? '안녕하세요!' : '좋은 저녁이에요!'
  return { from: 'ai', hello: true, at: Date.now(), text: `${hi} 레미파솔 AI 도우미예요. ${role === 'teacher' ? HELLO_TAIL_T : HELLO_TAIL}` }
}
// **굵게** 표시
function inline(text) {
  return String(text).split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p))
}
// AI 답을 문단·목록으로 나눠 보기 좋게: 빈 줄 = 문단, '- ' = 목록 한 줄
export function rich(text) {
  text = String(text).replace(/<br\s*\/?>/gi, '\n')
  const blocks = String(text).replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
  if (blocks.length <= 1 && !/^\s*[-•]\s/m.test(text)) return inline(text)
  return blocks.map((blk, i) => {
    const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean)
    const items = lines.filter((l) => /^([-•]|\d+\.)\s/.test(l))
    if (items.length && items.length === lines.length) {
      return <ul key={i} className="ai-ul">{lines.map((l, k) => <li key={k}>{inline(l.replace(/^([-•]|\d+\.)\s/, ''))}</li>)}</ul>
    }
    if (items.length) {
      return (
        <Fragment key={i}>
          {lines.map((l, k) => (/^([-•]|\d+\.)\s/.test(l)
            ? <ul key={k} className="ai-ul"><li>{inline(l.replace(/^([-•]|\d+\.)\s/, ''))}</li></ul>
            : <span key={k} className="ai-p">{inline(l)}</span>))}
        </Fragment>
      )
    }
    return <span key={i} className="ai-p">{inline(lines.join('\n'))}</span>
  })
}
// 시간 구분선: 10분 넘게 지났거나 날이 바뀌면 "오늘 오전 7:02"
function stampOf(at, prev) {
  if (!at) return null
  if (prev && at - prev < 10 * 60 * 1000 && new Date(at).toDateString() === new Date(prev).toDateString()) return null
  const d = new Date(at), now = new Date()
  const y = new Date(now); y.setDate(now.getDate() - 1)
  const day = d.toDateString() === now.toDateString() ? '오늘' : d.toDateString() === y.toDateString() ? '어제' : `${d.getMonth() + 1}월 ${d.getDate()}일`
  return `${day} ${d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })}`
}

const EXAMPLES = ['나에게 맞는 선생님 찾아줘', '선생님들이 올린 NFT 보여줘', '이번 주 레슨 예약하고 싶어요']
const EXAMPLES_T = ['예약 요청은 어떻게 수락해요?', '출석 체크는 언제 해요?', '레슨비는 언제 받아요?']

export default function AgentTab({ role, autoAsk, onAutoAsked, onAsk, onOpenTeacher, onBook, onPay, walletConnected, onConnectWallet, busy }) {
  // AI 대화는 지갑 주소마다 따로 저장해요 (수강생·선생님 계정을 바꾸면 각자 자기 대화만 보여요)
  const { publicKey } = useWallet()
  const chatKey = publicKey ? `${CHAT_KEY}:${publicKey.toBase58()}` : CHAT_KEY
  const [msgs, setMsgs] = useState(() => (loadJSON(chatKey, null) || [makeHello(role)]).filter((m) => !m.live))
  const keyRef = useRef(chatKey)
  useEffect(() => {
    if (keyRef.current === chatKey) return
    keyRef.current = chatKey
    setMsgs((loadJSON(chatKey, null) || [makeHello(role)]).filter((m) => !m.live))
  }, [chatKey])
  const [rules, setRules] = useState(() => loadJSON(RULES_KEY, []))
  const [text, setText] = useState('')
  // 말로 입력하기 (브라우저 음성 인식)
  const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
  const canListen = !!SR
  const [listening, setListening] = useState(false)
  function listen() {
    if (!SR || listening) return
    const r = new SR(); r.lang = 'ko-KR'; r.interimResults = true; r.maxAlternatives = 1
    let finalText = ''
    r.onresult = (e) => { const t = [...e.results].map((x) => x[0].transcript).join(''); setText(t); if (e.results[e.results.length - 1].isFinal) finalText = t }
    r.onend = () => { setListening(false); if (finalText.trim()) ask(finalText.trim()) }
    r.onerror = () => setListening(false)
    setListening(true); r.start()
  }
  // 위로 많이 올려 봤으면 '최신 메시지로' 버튼
  const [farFromEnd, setFar] = useState(false)
  useEffect(() => {
    const on = () => setFar(document.documentElement.scrollHeight - window.scrollY - window.innerHeight > 500)
    window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [])
  const [thinking, setThinking] = useState(false)
  const endRef = useRef(null)

  const showEx = !msgs.some((m) => m.from === 'me')
  // 휴대폰에서 키보드가 열려 있으면 대화창(.ai-tab)이 화면에 붙어서 그 안에서 스크롤돼요
  const tabRef = useRef(null)
  const scrollRef = useRef(null)
  const kbLayer = () => (document.documentElement.classList.contains('ai-kb') ? scrollRef.current : null)
  const toEnd = (smooth = true) => requestAnimationFrame(() => {
    const layer = kbLayer()
    if (layer) layer.scrollTo({ top: layer.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
    else endRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' })
  })
  useEffect(() => { msgs.forEach((m) => { if (!m.at) m.at = Date.now() }); if (keyRef.current === chatKey) saveJSON(chatKey, msgs.slice(-40)) }, [msgs])
  const msgsRef = useRef(null)
  useEffect(() => {
    // AI 답이 길면 답의 시작 부분이 보이게, 아니면 맨 아래로
    const items = msgsRef.current?.querySelectorAll(':scope > .ai-msg')
    const last = items?.[items.length - 1]
    const live = msgs.some((m) => m.live)
    if (last && last.classList.contains('ai') && (!thinking || live)) requestAnimationFrame(() => {
      const layer = kbLayer()
      if (layer) layer.scrollTo({ top: layer.scrollTop + last.getBoundingClientRect().top - layer.getBoundingClientRect().top - 8, behavior: live ? 'auto' : 'smooth' })
      else last.scrollIntoView({ behavior: live ? 'auto' : 'smooth', block: 'start' })
    })
    else toEnd()
    // 대화가 짧아지면(새 대화) 버튼도 다시 계산
    setTimeout(() => setFar(document.documentElement.scrollHeight - window.scrollY - window.innerHeight > 500), 700)
  }, [msgs, thinking])
  useEffect(() => { toEnd(false) }, [])

  // 휴대폰 키보드: 입력칸은 키보드 바로 위에 붙고, 아래 탭바는 키보드 뒤에 그대로 있어요.
  // 입력칸을 누르는 순간 대화창을 '키보드가 올라온 뒤의 크기'로 미리 맞춰 둬요.
  // (나중에 맞추면 아이폰이 화면을 통째로 밀어 올려서 화면이 한 번 덜컹거려요)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv || !window.matchMedia?.('(hover: none) and (pointer: coarse)').matches) return
    const root = document.documentElement
    const KEY = 'rw:kb-height'
    let raf = 0, on = false, openedAt = 0, timers = []
    // 지난번 키보드가 열렸을 때 보이던 화면 높이 (처음이면 화면의 절반으로 어림해요)
    const guess = () => {
      const saved = loadJSON(KEY, null)
      const ok = saved && saved.w === window.innerWidth && saved.h > 150 && saved.h < window.innerHeight - 120
      return ok ? saved.h : Math.round(window.innerHeight * 0.5)
    }
    const setVars = () => {
      const kbOpen = window.innerHeight - vv.height > 120
      let h
      if (kbOpen) {
        h = vv.height
        const saved = loadJSON(KEY, null)
        if (!saved || saved.w !== window.innerWidth || Math.abs(saved.h - h) > 2) saveJSON(KEY, { w: window.innerWidth, h: Math.round(h) })
      } else if (Date.now() - openedAt < 900) h = guess() // 키보드가 올라오는 중
      else h = vv.height - (document.querySelector('.tabbar')?.offsetHeight || 0) // 키보드 없이 입력하는 경우: 탭바 위에
      root.style.setProperty('--vvt', vv.offsetTop + 'px')
      root.style.setProperty('--vvh', h + 'px')
    }
    const sync = () => {
      raf = 0
      const layer = scrollRef.current
      const typing = !!document.activeElement?.closest?.('.ai-input')
      if (typing && !on) {
        const gap = Math.max(0, root.scrollHeight - window.scrollY - window.innerHeight)
        const hdr = document.querySelector('.phone > .top')
        root.style.setProperty('--hdr', (hdr?.offsetHeight || 0) + 'px')
        openedAt = Date.now()
        setVars()
        root.classList.add('ai-kb')
        on = true
        // 보고 있던 자리를 그대로 (맨 아래를 보고 있었으면 맨 아래)
        if (layer) layer.scrollTop = gap < 260 ? layer.scrollHeight : Math.max(0, layer.scrollHeight - layer.clientHeight - gap)
        timers.forEach(clearTimeout)
        timers = [120, 350, 600, 950].map((ms) => setTimeout(later, ms))
        return
      }
      if (!typing && on) {
        const gap = layer ? layer.scrollHeight - layer.scrollTop - layer.clientHeight : 0
        root.classList.remove('ai-kb')
        on = false
        timers.forEach(clearTimeout); timers = []
        window.scrollTo(0, Math.max(0, root.scrollHeight - window.innerHeight - gap))
        return
      }
      if (!on) return
      // 키보드 높이가 바뀌어도, 맨 아래를 보고 있었으면 계속 맨 아래가 보이게
      const atEnd = layer ? layer.scrollHeight - layer.scrollTop - layer.clientHeight < 40 : false
      setVars()
      if (layer && atEnd) layer.scrollTop = layer.scrollHeight
    }
    const later = () => { if (!raf) raf = requestAnimationFrame(sync) }
    // 입력칸에 커서가 들어오면 기다리지 않고 바로 맞춰요
    const focusNow = () => { if (raf) { cancelAnimationFrame(raf); raf = 0 } sync() }
    // 키보드가 열려 있을 때 화면 전체가 손가락을 따라 밀리지 않게 (대화 목록만 스크롤)
    const tabEl = tabRef.current
    const noPan = (e) => {
      if (!on) return
      const sc = scrollRef.current
      if (!sc || !sc.contains(e.target) || sc.scrollHeight <= sc.clientHeight + 1) e.preventDefault()
    }
    vv.addEventListener('resize', later); vv.addEventListener('scroll', later)
    document.addEventListener('focusin', focusNow); document.addEventListener('focusout', later)
    tabEl?.addEventListener('touchmove', noPan, { passive: false })
    later()
    return () => {
      cancelAnimationFrame(raf); timers.forEach(clearTimeout)
      vv.removeEventListener('resize', later); vv.removeEventListener('scroll', later)
      document.removeEventListener('focusin', focusNow); document.removeEventListener('focusout', later)
      tabEl?.removeEventListener('touchmove', noPan)
      root.classList.remove('ai-kb')
    }
  }, [])
  // 키보드가 열려 있을 때 대화 부분을 톡 누르면 키보드가 내려가요 (버튼을 누르면 그 기능을 한 뒤 내려가요)
  const tapRef = useRef(null)
  function kbTouchStart(e) { const t = e.touches[0]; tapRef.current = t ? { x: t.clientX, y: t.clientY } : null }
  function kbTouchEnd(e) {
    const s = tapRef.current; tapRef.current = null
    if (!s || !kbLayer() || e.target.closest?.('.ai-dock')) return
    const t = e.changedTouches[0]
    if (!t || Math.abs(t.clientX - s.x) > 8 || Math.abs(t.clientY - s.y) > 8) return
    if (e.target.closest?.('button, a, input, select, textarea, label')) setTimeout(() => document.activeElement?.blur?.(), 0)
    else document.activeElement?.blur?.()
  }
  useEffect(() => { saveJSON(RULES_KEY, rules) }, [rules])

  // 다른 화면의 AI 버튼에서 넘어온 질문은 바로 보내요
  const askedRef = useRef(null)
  useEffect(() => {
    if (!autoAsk?.text || askedRef.current === autoAsk.id) return
    askedRef.current = autoAsk.id
    onAutoAsked?.()
    ask(autoAsk.text)
  }, [autoAsk]) // eslint-disable-line react-hooks/exhaustive-deps

  async function ask(q) {
    const said = (q ?? text).trim()
    if (!said || thinking) return
    setText('')
    // 휴대폰에서는 보내는 순간 키보드를 내려요 (ChatGPT처럼). 컴퓨터에서는 커서를 그대로 둬요.
    if (window.matchMedia?.('(hover: none) and (pointer: coarse)').matches) document.activeElement?.closest?.('.ai-input') && document.activeElement.blur()
    setMsgs((m) => [...m, { from: 'me', text: said }])
    setThinking(true)
    // 내 메시지가 화면에 먼저 그려지게 한 박자 쉬고 나서 무거운 준비(빈 시간 목록 만들기)를 해요
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
    const cardNote = (m) => {
      const name = (id) => TEACHERS.find((t) => t.id === id)?.name || id
      if (m.pay) return ` [화면에 결제 승인 카드를 띄웠음: ${name(m.pay.teacherId)} ${(m.pay.starts?.length ? m.pay.starts : [m.pay.start]).map((iso) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${fmt24(d)}` }).join(', ')}. 실제 결제 여부는 '학생이 이미 결제한 예약' 목록으로 확인]`
      if (m.schedule) return ` [화면에 ${name(m.schedule.teacherId)} 일정 달력 카드를 띄웠음]`
      if (m.nfts?.length) return ' [화면에 NFT 카드를 띄웠음]'
      if (m.picks?.length) return ` [화면에 선생님 카드를 띄웠음: ${m.picks.map((p) => name(p.id)).join(', ')}]`
      return ''
    }
    const history = msgs.filter((m) => m.text && !m.hello && m.text !== HELLO.text).slice(-8).map((m) => ({ from: m.from, text: m.text + (m.from === 'ai' ? cardNote(m) : '') }))
    let f, said2, show, action, by, trusted = false
    const live = { from: 'ai', live: true, text: '' }
    const streamed = await chatStream({ text: said, history, context: buildContext(walletConnected, rules, { role }) }, (t) => {
      live.text = t
      setMsgs((m) => [...m.filter((x) => !x.live), { ...live }])
    })
    setMsgs((m) => m.filter((x) => !x.live))
    if (streamed && (streamed.text || streamed.actions.length)) {
      ({ f, show, action, trusted } = fromActions(streamed.actions)); said2 = streamed.text; by = 'claude'
    } else {
      ({ filters: f, reply: said2, show, action, by } = await understand(said, history))
    }
    if (!trusted && f.auto && !/매주|자동|정기|매번|꾸준히|규칙/.test(said)) { delete f.auto; delete f.budget } // 앞 대화에서 잘못 이어진 자동 예약은 빼요
    if (action === 'book' && !f.auto) {
      if (f.startIsos?.length > 1) {
        const t = TEACHERS.find((x) => x.id === f.teacherId)
        const open = t ? slotDays(60).flatMap((day) => slotsFor(t, day)).map((d) => d.getTime()) : []
        const starts = [...new Set(f.startIsos.map((iso) => new Date(iso).getTime()))].filter((ms) => open.includes(ms)).sort((a, b) => a - b).slice(0, 8).map((ms) => new Date(ms).toISOString())
        if (t && starts.length > 1) {
          const pay = { id: `pay${Date.now()}`, teacherId: t.id, start: starts[0], starts, mode: f.mode && modesOf(t).includes(f.mode) ? f.mode : modesOf(t)[0] }
          const miss = f.startIsos.length - starts.length
          setMsgs((m) => [...m, { from: 'ai', by, text: (said2 || `${starts.length}회 레슨을 한 번에 결제할게요. 지갑에서 한 번만 승인하면 돼요.`) + (miss > 0 ? `\n(말씀하신 날짜 중 ${miss}개는 빈 시간이 아니라서 뺐어요.)` : ''), pay }])
          if (walletConnected) setTimeout(() => payNow(pay), 400)
          setThinking(false)
          return
        }
        if (starts.length === 1) f.startIso = starts[0]
      }
      if (f.startIso) {
        const t = TEACHERS.find((x) => x.id === f.teacherId)
        const st = new Date(f.startIso)
        const ok = t && slotDays(60).some((day) => slotsFor(t, day).some((d) => d.getTime() === st.getTime()))
        if (ok) {
          const pay = { id: `pay${Date.now()}`, teacherId: t.id, start: st.toISOString(), mode: f.mode && modesOf(t).includes(f.mode) ? f.mode : modesOf(t)[0] }
          setMsgs((m) => [...m, { from: 'ai', by, text: said2 || '지갑에 결제 승인 창을 띄울게요. 금액과 시간을 확인하고 승인해 주세요.', pay }])
          if (walletConnected) setTimeout(() => payNow(pay), 400)
          setThinking(false)
          return
        }
        f = { teacherId: f.teacherId, date: ymd(st), hour: st.getHours(), mode: f.mode }
      }
      const top = recommend(f).find((p) => p.slot)
      const alt = !top && recommend({ ...f, date: undefined, days: undefined, hour: undefined, hours: undefined }).find((p) => p.slot)
      if (!top && alt) {
        const pay = { id: `pay${Date.now()}`, teacherId: alt.t.id, start: alt.slot.toISOString(), mode: f.mode && modesOf(alt.t).includes(f.mode) ? f.mode : modesOf(alt.t)[0] }
        const s0 = alt.slot
        setMsgs((m) => [...m, { from: 'ai', by, text: `말씀하신 날짜·시간에는 ${alt.t.name} 선생님이 비어 있지 않아요. 가장 가까운 ${s0.getMonth() + 1}월 ${s0.getDate()}일 (${DOW[s0.getDay()]}) ${fmtTime(s0)}은 어떠세요? 아래에서 승인을 누르면 지갑에 결제 창이 떠요.`, pay }])
      } else if (!top) {
        setMsgs((m) => [...m, { from: 'ai', by, text: '말씀하신 조건으로 예약할 수 있는 시간을 찾지 못했어요. 날짜나 시간을 바꿔서 다시 말해 주세요.' }])
      } else {
        const pay = { id: `pay${Date.now()}`, teacherId: top.t.id, start: top.slot.toISOString(), mode: f.mode && modesOf(top.t).includes(f.mode) ? f.mode : modesOf(top.t)[0] }
        setMsgs((m) => [...m, { from: 'ai', by, text: said2 || '지갑에 결제 승인 창을 띄울게요. 금액과 시간을 확인하고 승인해 주세요.', pay }])
        if (walletConnected) setTimeout(() => payNow(pay), 400)
      }
      setThinking(false)
      return
    }
    if (show === 'schedule') {
      const t = f.teacherId ? TEACHERS.find((x) => x.id === f.teacherId) : recommend(f)[0]?.t
      if (t) {
        setMsgs((m) => [...m, { from: 'ai', by, text: said2 || `${t.name} 선생님이 레슨 가능한 시간이에요. 원하는 시간을 누르면 바로 예약할 수 있어요.`, schedule: { teacherId: t.id, f: { days: f.days, hour: f.hour, hours: f.hours, date: f.date } } }])
        setThinking(false)
        return
      }
    }
    if (show === 'nft') {
      const ts = TEACHERS.filter((t) => !t.mine && (!f.teacherId || t.id === f.teacherId) && (!f.teacherIds?.length || f.teacherIds.includes(t.id)) && (!f.country || t.country === f.country) && (!f.instruments?.length || f.instruments.some((x) => (t.instruments || [t.instrument]).includes(x))))
      const items = ts.flatMap((t) => shopStore.items(t.id).map((x) => ({ id: x.id, teacherId: t.id })))
      const lead = said2 || 'NFT는 선생님 프로필의 NFT 탭에서 USDC로 살 수 있어요.'
      setMsgs((m) => [...m, { from: 'ai', by, text: items.length ? lead : '아직 이 조건으로 올라온 NFT가 없어요. 다른 나라나 선생님으로 찾아볼까요?', nfts: items }])
      setThinking(false)
      return
    }
    const known = f.country || f.instruments?.length || f.teacherId || f.teacherIds?.length || f.maxPrice || f.mode || f.days || f.date || f.hour != null || f.hours
    let reply
    if (!known) {
      reply = { from: 'ai', text: said2 || '어떤 음악을 배우고 싶으세요? 나라(인도, 스페인…)나 악기(시타르, 가야금…), 원하는 요일·시간·예산을 같이 말해 주시면 더 잘 찾아 드려요.', by }
    } else {
      const picks = recommend(f)
      if (f.auto) {
        const top = picks.find((p) => p.slot)
        if (!top) reply = { from: 'ai', text: '그 조건으로 매주 비는 시간을 찾지 못했어요. 요일이나 시간대를 바꿔서 다시 말해 주세요.', by }
        else {
          const per = top.t.price
          const n = remainingThisMonth(top.slot)
          const budget = f.budget || per * 4
          const fit = Math.max(0, Math.min(n, Math.floor(budget / per)))
          reply = {
            from: 'ai', by,
            text: `${top.t.name} 선생님과 매주 ${DOW[top.slot.getDay()]}요일 ${hourText(top.slot.getHours(), top.slot.getMinutes())} 자동 예약 규칙을 만들 수 있어요.`,
            rule: { teacherId: top.t.id, day: top.slot.getDay(), hour: top.slot.getHours(), minute: top.slot.getMinutes(), mode: f.mode || modesOf(top.t)[0], budget, per, fit, n },
          }
        }
      } else if (!picks.length) {
        reply = { from: 'ai', text: (said2 ? said2 + '\n\n' : '') + '조건에 맞는 선생님이 아직 없어요. 예산이나 나라를 조금 넓혀서 다시 말해 주세요.', by }
      } else {
        const anySlot = picks.some((p) => p.slot)
        reply = {
          from: 'ai', by,
          text: said2 ? said2 + (anySlot ? '' : '\n\n말씀하신 시간에는 비어 있지 않아요. 다른 시간을 골라 보세요.') : (anySlot ? (picks.length > 1 ? `조건에 맞는 선생님 ${picks.length}명이에요. 옆으로 넘겨서 비교해 보세요.` : '조건에 맞는 선생님이에요.') : '말씀하신 시간에는 비어 있지 않아요. 프로필에서 다른 시간을 골라 보세요.'),
          picks: picks.map((p) => ({ id: p.t.id, slot: p.slot?.toISOString() || null, reasons: p.reasons, mode: f.mode || null })),
        }
      }
    }
    setMsgs((m) => [...m, reply])
    setThinking(false)
  }

  function saveRule(r) {
    const rule = { id: `r${Date.now()}`, ...r, createdAt: Date.now() }
    setRules((x) => [...x, rule])
    setMsgs((m) => [...m, { from: 'ai', text: `자동 예약 규칙을 저장했어요. 매주 레슨이 다가오면 위쪽 “내 자동 예약”에 승인 카드가 올라와요. 결제는 매번 지갑에서 직접 승인하고, 한 달 한도 $${r.budget}를 넘는 예약은 만들지 않아요.` }])
  }

  const [payErr, setPayErr] = useState({})
  async function payNow(pay) {
    const t = TEACHERS.find((x) => x.id === pay.teacherId)
    if (!t) return
    if (!walletConnected) { onConnectWallet?.(); return }
    setPayErr((e) => ({ ...e, [pay.id]: null }))
    const list = (pay.starts?.length ? pay.starts : [pay.start]).map((iso) => {
      const start = new Date(iso)
      return {
        id: `${t.id}-${start.getTime()}`, teacher: t, start: start.toISOString(),
        teacherLocal: fmtTime(start, tzOf(t.country, t.city)), amount: t.price, mode: pay.mode, minutes: 60,
        note: 'AI 도우미로 예약했어요', kind: 'request', status: 'pending',
      }
    })
    const r = await onPay?.(list.length > 1 ? list : list[0])
    if (r && !r.ok) setPayErr((e) => ({ ...e, [pay.id]: r.error }))
  }

  // 일정 카드에서 고른 시간 → 대화창에 결제 확인 카드
  function requestPay(t, slotIso, mode) {
    const pay = { id: `pay${Date.now()}`, teacherId: t.id, start: slotIso, mode: mode && modesOf(t).includes(mode) ? mode : modesOf(t)[0] }
    setMsgs((m) => [...m, { from: 'ai', by: 'app', text: '이 시간으로 예약할게요. 내용을 확인하고 지갑에서 승인해 주세요.', pay }])
  }

  function book(t, slotIso, mode) {
    onBook(t, slotIso || mode ? { pick: slotIso || undefined, mode: mode || undefined } : null)
  }

  return (
    <div className={`ai-tab${showEx ? '' : ' compact'}`} ref={tabRef} onTouchStart={kbTouchStart} onTouchEnd={kbTouchEnd}>
      <div className="ai-scroll" ref={scrollRef}>
      <div className="ai-intro">
        <b>AI 도우미</b>
        <span>{role === 'teacher' ? '예약 요청, 출석, 레슨비 정산을 물어보세요' : '선생님 찾기, NFT 찾기, 레슨 일정을 예약해보세요'}</span>
        {!showEx && <button className="ai-new" onClick={() => setMsgs([makeHello(role)])}>새 대화</button>}
      </div>

      {rules.length > 0 && (
        <section className="ai-rules">
          <h4>내 자동 예약</h4>
          {rules.map((r) => {
            const t = TEACHERS.find((x) => x.id === r.teacherId)
            if (!t) return null
            const next = nextFor(r)
            return (
              <div key={r.id} className="ai-rule">
                <div>
                  <b>{t.name} 선생님 · {instrumentsOf(t)[0]}</b>
                  <span>매주 {DOW[r.day]}요일 {hourText(r.hour, r.minute)} · 한 달 최대 ${r.budget}</span>
                  <span className="next">{next ? `다음 레슨 ${myTime(next)}` : '2주 안에 빈 시간이 없어요'}</span>
                </div>
                <div className="ai-rule-btns">
                  {next && <button className="primary" onClick={() => book(t, next.toISOString(), r.mode)}>다음 레슨 승인</button>}
                  <button className="ghost" onClick={() => setRules((x) => x.filter((y) => y.id !== r.id))}>끄기</button>
                </div>
              </div>
            )
          })}
        </section>
      )}

      <div className="ai-msgs" ref={msgsRef}>
        {msgs.map((m, i) => (
          <Fragment key={i}>
          {stampOf(m.at || Date.now(), msgs[i - 1]?.at) && <p className="ai-stamp">{stampOf(m.at || Date.now(), msgs[i - 1]?.at)}</p>}
          <div className={`ai-msg ${m.from}`}>
            {m.text && <div className="ai-bubble">{rich(m.text)}</div>}
            {m.picks && <PickCarousel picks={m.picks} onOpenTeacher={onOpenTeacher} book={book} />}
            {m.pay && (() => {
              const t = TEACHERS.find((x) => x.id === m.pay.teacherId)
              if (!t) return null
              const st = new Date(m.pay.start)
              return (
                <div className="ai-pick ai-paycard">
                  <b>결제 승인 대기</b>
                  <ul>
                    <li>{t.name} 선생님 · {t.instrument}</li>
                    {m.pay.starts?.length > 1
                      ? <>
                          <li>{m.pay.starts.length}회 · 매회 {fmt24(st)} · 1시간 · {m.pay.mode === 'inperson' ? '대면' : '화상'}</li>
                          <li>{m.pay.starts.map((iso) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]})` }).join(', ')}</li>
                          <li>${t.price * m.pay.starts.length} USDC · 레슨비 (${t.price} × {m.pay.starts.length}회)</li>
                        </>
                      : <>
                          <li>{st.getMonth() + 1}월 {st.getDate()}일 ({DOW[st.getDay()]}) {fmt24(st)} · 1시간 · {m.pay.mode === 'inperson' ? '대면' : '화상'}</li>
                          <li>${t.price} USDC · 레슨비</li>
                        </>}
                    <li>24시간 전까지 취소하면 전액 환불</li>
                  </ul>
                  {payErr[m.pay.id] && <p className="ai-pay-err">{payErr[m.pay.id]}</p>}
                  <div className="ai-pick-btns">
                    <button className="ghost" onClick={() => (onAsk ? onAsk(t) : onOpenTeacher(t))}>문의하기</button>
                    <button className="primary" disabled={busy} onClick={() => payNow(m.pay)}>{busy ? '승인 기다리는 중…' : walletConnected ? (m.pay.starts?.length > 1 ? `${m.pay.starts.length}회 한 번에 승인` : '지갑에서 결제 승인') : '지갑 연결하기'}</button>
                  </div>
                </div>
              )
            })()}
            {m.schedule && <ScheduleCard key={i} s={m.schedule} book={book} onOpenTeacher={onOpenTeacher} onRequest={requestPay} />}
            {m.nfts?.length > 0 && (
              <div className="ai-nfts">
                {m.nfts.map((n) => {
                  const t = TEACHERS.find((x) => x.id === n.teacherId)
                  const x = t && shopStore.items(t.id).find((y) => y.id === n.id)
                  if (!x) return null
                  const k = kindOf(x.kind, x.kindLabel)
                  return (
                    <button key={n.id} className={`ai-nft2 k-${x.kind}`} onClick={() => onOpenTeacher(t, 'NFT')}>
                      <div className="ai-nft2-art">
                        <span className="chip">{NFT_LABEL[x.kind] || k.t}</span>
                        <NftIcon kind={x.kind} />
                        <span className="no">No. {Math.min(x.sold + 1, x.supply)} / {x.supply}</span>
                      </div>
                      <b className="ttl">{x.title}</b>
                      <span className="pr">${x.price}<small> USDC</small></span>
                    </button>
                  )
                })}
              </div>
            )}
            {m.rule && (() => {
              const t = TEACHERS.find((x) => x.id === m.rule.teacherId)
              const saved = rules.some((r) => r.teacherId === m.rule.teacherId && r.day === m.rule.day && r.hour === m.rule.hour)
              return t && (
                <div className="ai-pick ai-rulecard">
                  <b>자동 예약 규칙</b>
                  <ul>
                    <li>{t.name} 선생님 · 매주 {DOW[m.rule.day]}요일 {hourText(m.rule.hour, m.rule.minute)}</li>
                    <li>1회 ${m.rule.per} · 한 달 최대 ${m.rule.budget}</li>
                    <li>이번 달 남은 {DOW[m.rule.day]}요일 {m.rule.n}번 중 {m.rule.fit}번이 예산 안이에요</li>
                    <li>결제는 매번 지갑에서 내가 승인해요</li>
                  </ul>
                  <div className="ai-pick-btns">
                    <button className="ghost" onClick={() => onOpenTeacher(t)}>프로필</button>
                    <button className="primary" disabled={saved} onClick={() => saveRule(m.rule)}>{saved ? '저장됨' : '규칙 저장'}</button>
                  </div>
                </div>
              )
            })()}
          </div>
          </Fragment>
        ))}
        {thinking && !msgs.some((m) => m.live) && <div className="ai-msg ai"><p className="ai-bubble typing" aria-label="생각하는 중"><i /><i /><i /></p></div>}
        <div ref={endRef} className="ai-end" />
      </div>
      </div>

      <div className="ai-dock">
      {showEx && <div className="ai-examples">
        {(role === 'teacher' ? EXAMPLES_T : EXAMPLES).map((x) => <button key={x} onClick={() => ask(x)}>{x}</button>)}
      </div>}
      {farFromEnd && <button className="ai-tolatest" onClick={() => toEnd()} aria-label="최신 메시지로 이동">⌄</button>}
      <form className="ai-input" onSubmit={(e) => { e.preventDefault(); ask() }}>
        <input value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="send" placeholder={listening ? '듣고 있어요… 말씀해 주세요' : '예: 주말 아침 스페인 기타, 대면으로'} aria-label="AI 도우미에게 말하기" />
        {canListen && <button type="button" className={`ai-mic${listening ? ' on' : ''}`} onClick={listen} aria-label="말로 입력하기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg></button>}
        <button type="submit" disabled={!text.trim() || thinking} onTouchEnd={(e) => { e.preventDefault(); ask() }} aria-label="보내기">↑</button>
      </form>
      </div>
    </div>
  )
}
