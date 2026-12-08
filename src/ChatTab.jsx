import { useEffect, useRef, useState } from 'react'
import { TEACHERS, tzOf, modesOf } from './teachers.js'
import { DEMO, HOURS, fmtTime, nextDays } from './BookingSheet.jsx'
import { buildDecline, buildRefund, explorerTx, fetchBooking, friendlyError } from './escrow.js'
import { ESCROW_READY } from './config.js'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { PublicKey } from '@solana/web3.js'
import StudentProfile, { getMyStudent } from './StudentProfile.jsx'
import { useSnsName } from './sns.js'
import ReceiptArt from './ReceiptArt.jsx'
import ReviewSheet from './ReviewSheet.jsx'
import { demoStudentWallet, shortAddress } from './wallet.js'
import { reviewStore } from './reviews.js'
import { soon } from './soon.js'

// 예약 요청 응답 기한: 요청 후 48시간, 또는 레슨 시작 전 — 둘 중 먼저 오는 때 (하루 뒤 레슨이면 레슨 시작 전까지)
const REPLY_LIMIT = 48 * 3600 * 1000
const DAY = 24 * 3600 * 1000
const replyDeadline = (m) => Math.min((m.at || 0) + REPLY_LIMIT, new Date(m.start).getTime())
export const requestExpired = (m) => (m.status || 'waiting') === 'waiting' && Date.now() > replyDeadline(m)
const lessonPassed = (m) => Date.now() > new Date(m.start).getTime() + 15 * 60 * 1000

// 채팅 (레미파솔 앱 구조) — 해커톤 데모: 대화는 이 기기에만 저장되고, 선생님 답장은 예시 문장이에요
const KEY = 'rw-chats'
const STUDENT_REPLIES = [
  '네 좋아요! 그 시간에 들어갈게요.',
  '감사합니다. 예약금 맡기고 확정할게요!',
  '혹시 준비물이 있을까요?',
]
const REPLIES = [
  '안녕하세요! 메시지 확인했어요. 원하시는 요일과 시간대를 알려 주시면 맞춰 볼게요.',
  '처음이어도 괜찮아요. 첫 레슨에서 지금 수준을 같이 보고 진도를 정해요.',
  '좋아요! 예약하실 때 예약금은 레슨이 끝날 때까지 안전하게 보관돼요.',
  '화상 레슨 링크는 예약 후 마이페이지의 내 레슨에서 열 수 있어요. 그때 봬요!',
]

export function loadChats() {
  try { return JSON.parse(localStorage.getItem(KEY)) || seed() } catch { return seed() }
}
// 처음 들어온 사람은 빈 채팅에서 시작해요 (예시 대화 없음)
function seed() {
  return {}
}
function saveChats(c) { try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* 무시 */ } }

// 다른 화면(예약 완료 등)에서 채팅에 카드를 올릴 때 써요
export function addChatMessage(id, msg) {
  const c = loadChats()
  c[id] = [...(c[id] || []), { at: Date.now(), ...msg }]
  saveChats(c)
  window.dispatchEvent(new Event('rw-chat'))
}
// 수강생 예약 요청(예약금 이미 보관)의 상태: waiting / accepted / declined
export function getBookingStatus(bookingId) {
  for (const msgs of Object.values(loadChats())) {
    const m = msgs.find((x) => x.type === 'pending' && x.bookingId === bookingId)
    if (m) return m.status || 'waiting'
  }
  return null
}

// '내 레슨'의 예약 요청 카드에서 쓰는 도우미: 채팅 속 예약 요청 카드를 찾아요
export function findPendingRequest(bookingId) {
  const all = loadChats()
  for (const [roomId, msgs] of Object.entries(all)) {
    const idx = msgs.findIndex((x) => x.type === 'pending' && x.bookingId === bookingId)
    if (idx >= 0) return { roomId, idx, msg: msgs[idx] }
  }
  return null
}
// 예약 요청 수락·거절을 채팅에도 똑같이 남겨요 (채팅 카드에서 누른 것과 같은 결과)
export function setRequestStatus(bookingId, accept, declineSig = '') {
  const hit = findPendingRequest(bookingId)
  if (!hit || (hit.msg.status && hit.msg.status !== 'waiting')) return false
  const all = loadChats()
  const list = [...(all[hit.roomId] || [])]
  const m = { ...list[hit.idx], status: accept ? 'accepted' : 'declined' }
  list[hit.idx] = m
  if (accept) list.push({ type: 'confirmed', from: 'sys', start: m.start, mode: m.mode, amount: m.amount, sig: m.sig, at: Date.now() })
  else {
    list.push({ from: 't', text: '죄송해요, 그 시간은 어려워요. 예약금은 바로 돌려드렸어요. 다른 시간으로 다시 예약해 주세요.', at: Date.now() })
    if (declineSig) list.push({ from: 'sys', text: '예약금 환불이 블록체인에 기록됐어요', sig: declineSig, at: Date.now() })
  }
  saveChats({ ...all, [hit.roomId]: list })
  window.dispatchEvent(new Event('rw-chat'))
  return true
}

function preview(m) {
  if (!m) return '대화를 시작해 보세요'
  if (m.type === 'request') return '📩 예약 요청이 왔어요'
  if (m.type === 'pending') return m.status === 'accepted' ? '✅ 예약이 확정됐어요' : m.status === 'declined' ? '예약 요청이 거절됐어요' : m.status === 'cancelled' ? '예약을 취소했어요' : m.status === 'expired' ? '⌛ 응답이 없어 예약금을 돌려받았어요' : requestExpired(m) ? '⌛ 응답 기한이 지났어요' : '⏳ 예약 요청 · 수락 대기'
  if (m.type === 'confirmed') return '✅ 예약이 확정됐어요'
  if (m.type === 'completed') return '🎫 레슨 완료 · 영수증 NFT 발행'
  return m.text
}
function when(iso, tz) {
  const d = new Date(iso)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]}) ${fmtTime(d, tz)}`
}
// 오늘 / 내일 / 12월 8일 (화) + 오후 4:14
function relWhen(d) {
  const day = new Date(d); day.setHours(0, 0, 0, 0)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const diff = Math.round((day - today) / 86400000)
  const head = diff === 0 ? '오늘' : diff === 1 ? '내일' : diff === 2 ? '모레' : `${d.getMonth() + 1}/${d.getDate()} (${'일월화수목금토'[d.getDay()]})`
  return `${head} ${fmtTime(d)}`
}
// 한꺼번에 예약한 카드(같은 batch)가 2개 이상 이어지면 옆으로 넘기는 카드로 묶어요
function groupBatches(msgs, els) {
  const out = []
  for (let i = 0; i < els.length; i++) {
    // 같은 batch 표시가 있거나, 표시가 없어도 1분 안에 연달아 들어온 예약이면 한 묶음
    const same = (x, y) => x?.type === 'pending' && y?.type === 'pending' && x.from === y.from
      && (x.batch || y.batch ? x.batch === y.batch : Math.abs((y.at || 0) - (x.at || 0)) <= 60000)
    let j = i
    while (j + 1 < els.length && same(msgs[j], msgs[j + 1])) j++
    if (j > i) { out.push(<BatchCarousel key={`batch${i}`} items={els.slice(i, j + 1)} mine={msgs[i].from} />); i = j }
    else out.push(els[i])
  }
  return out
}
function BatchCarousel({ items }) {
  const [idx, setIdx] = useState(0)
  return (
    <div className="cc-batch">
      <div className="cc-batch-head"><span>{idx + 1} / {items.length}</span></div>
      <div className="cc-carousel" onScroll={(e) => { const el = e.currentTarget; const w = el.firstChild?.offsetWidth || 1; setIdx(Math.min(items.length - 1, Math.round(el.scrollLeft / (w + 10)))) }}>
        {items}
      </div>
      <div className="cc-dots">{items.map((_, k) => <i key={k} className={k === idx ? 'on' : ''} />)}</div>
    </div>
  )
}
function hhmm(at) { const d = new Date(at); const h = d.getHours(); return `${h < 12 ? '오전' : '오후'} ${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')}` }
function ago(at) { const m = Math.floor((Date.now() - at) / 60000); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전` }

export default function ChatTab({ role = 'student', openId, setOpenId, onOpenTeacher, onBookFromChat }) {
  const [chats, setChats] = useState(loadChats)
  const isTeacher = role === 'teacher'
  const { connection } = useConnection()
  const { publicKey, sendTransaction } = useWallet()
  const responding = useRef(false)
  useEffect(() => {
    const reload = () => setChats(loadChats())
    window.addEventListener('rw-chat', reload)
    window.addEventListener('focus', reload) // 다른 탭·창에서 바뀐 내용도 다시 읽어요
    window.addEventListener('storage', reload)
    return () => { window.removeEventListener('rw-chat', reload); window.removeEventListener('focus', reload); window.removeEventListener('storage', reload) }
  }, [])
  // 수강생 ↔ 선생님으로 바꿔 연결하면 최신 채팅을 다시 읽어요 (수락 여부가 서로 보이게)
  useEffect(() => { setChats(loadChats()) }, [role])

  useEffect(() => {
    if (openId && !chats[openId]) { const c = { ...chats, [openId]: [] }; setChats(c); saveChats(c) }
  }, [openId])

  function push(id, msg) {
    const cur = loadChats()
    const c = { ...cur, [id]: [...(cur[id] || []), { at: Date.now(), ...msg }] }
    saveChats(c); setChats(c)
  }
  async function respond(id, idx, accept) {
    // 같은 카드를 두 번 누르면 팬텀 창이 두 번 떠요 → 처리 중엔 막기
    if (responding.current) return
    // 블록체인 예약을 거절하면: 선생님 지갑으로 서명해서 수강생에게 예약금을 바로 돌려줘요
    const target = (loadChats()[id] || [])[idx]
    if (target?.status && target.status !== 'waiting') return // 이미 처리된 카드
    if (target && (requestExpired(target) || lessonPassed(target))) return // 응답 기한이 지난 요청
    // 수락·거절은 그 예약의 선생님 지갑으로만 할 수 있어요 (수강생 지갑으로 선생님 화면에 들어온 경우 막기)
    if (ESCROW_READY && target?.bookingId && publicKey) {
      try {
        const chk = await fetchBooking(connection, new PublicKey(target.bookingId))
        if (chk && !chk.teacher.equals(publicKey)) {
          push(id, { from: 'sys', text: '지금 연결된 지갑은 이 예약의 선생님 지갑이 아니에요. Phantom에서 선생님 계정으로 바꾼 뒤 새로고침해 주세요.' })
          return
        }
      } catch { /* 확인을 못 하면 아래에서 그대로 진행 */ }
    }
    let declineSig = ''
    if (!accept && ESCROW_READY && target?.bookingId && publicKey) {
      responding.current = true; window.__rwChatBusy = true
      try {
        const bookingKey = new PublicKey(target.bookingId)
        const b = await fetchBooking(connection, bookingKey)
        if (b) {
          const tx = await buildDecline({ booking: bookingKey, teacher: publicKey, student: b.student })
          const sig = await sendTransaction(tx, connection)
          await connection.confirmTransaction(sig, 'confirmed')
          declineSig = sig
        }
      } catch (e) {
        responding.current = false; window.__rwChatBusy = false
        const msg = String(e?.message || e)
        push(id, { from: 'sys', text: /reject/i.test(msg) ? '거절을 취소했어요. 예약 요청은 그대로 남아 있어요.' : `거절하지 못했어요: ${friendlyError(e)}` })
        return
      }
      responding.current = false; window.__rwChatBusy = false
    }
    // 상태 업데이트 함수 안에서 목록을 늘리면 개발 모드에서 두 번 실행돼 카드가 중복돼요 → 밖에서 계산
    const cur = loadChats()
    const list = [...(cur[id] || [])]
    const m = { ...list[idx], status: accept ? 'accepted' : 'declined' }
    list[idx] = m
    if (accept) list.push({ type: 'confirmed', from: 'sys', start: m.start, mode: m.mode, amount: m.amount, sig: m.sig, at: Date.now() })
    else {
      list.push({ from: 't', text: '죄송해요, 그 시간은 어려워요. 예약금은 바로 돌려드렸어요. 다른 시간으로 다시 예약해 주세요.', at: Date.now() })
      if (declineSig) list.push({ from: 'sys', text: '예약금 환불이 블록체인에 기록됐어요', sig: declineSig, at: Date.now() })
    }
    const c = { ...cur, [id]: list }
    saveChats(c); setChats(c)
  }
  // 수강생: 선생님이 아직 수락 안 한 예약을 취소 (레슨 24시간 전까지) → 예약금 바로 돌려받기
  async function cancelRequest(id, idx, newStatus = 'cancelled') {
    if (responding.current) return
    const target = (loadChats()[id] || [])[idx]
    if (!target || (target.status && target.status !== 'waiting')) return
    responding.current = true; window.__rwChatBusy = true
    let refundSig = ''
    try {
      if (ESCROW_READY && target.bookingId && publicKey) {
        const bookingKey = new PublicKey(target.bookingId)
        if (await fetchBooking(connection, bookingKey)) {
          const tx = await buildRefund({ booking: bookingKey, student: publicKey })
          const sig = await sendTransaction(tx, connection)
          await connection.confirmTransaction(sig, 'confirmed')
          refundSig = sig
        }
      }
      const cur = loadChats()
      const list = [...(cur[id] || [])]
      list[idx] = { ...list[idx], status: newStatus }
      if (refundSig) list.push({ from: 'sys', text: '예약금 환불이 블록체인에 기록됐어요', sig: refundSig, at: Date.now() })
      const c = { ...cur, [id]: list }
      saveChats(c); setChats(c)
    } catch (e) {
      push(id, { from: 'sys', text: `취소하지 못했어요: ${friendlyError(e)}` })
    }
    responding.current = false; window.__rwChatBusy = false
  }

  function send(id, text) {
    const mine = { from: isTeacher ? 't' : 'me', text, at: Date.now() }
    setChats((prev) => { const c = { ...prev, [id]: [...(prev[id] || []), mine] }; saveChats(c); return c })
    setTimeout(() => {
      setChats((prev) => {
        const other = isTeacher ? 'me' : 't'
        const pool = isTeacher ? STUDENT_REPLIES : REPLIES
        const n = (prev[id] || []).filter((m) => m.from === other && !m.type).length
        const c = { ...prev, [id]: [...(prev[id] || []), { from: other, text: pool[n % pool.length], at: Date.now() }] }
        saveChats(c); return c
      })
    }, 1200)
  }

  const rooms = Object.entries(chats)
    .map(([id, msgs]) => ({ id, msgs, t: TEACHERS.find((x) => x.id === id), last: msgs[msgs.length - 1] }))
    .filter((r) => r.t)
    .sort((a, b) => (b.last?.at || 0) - (a.last?.at || 0))

  if (openId) {
    const t = TEACHERS.find((x) => x.id === openId)
    return <Room t={t} isTeacher={isTeacher} msgs={chats[openId] || []} onBack={() => setOpenId(null)} onSend={(x) => send(openId, x)} onRequest={(r) => push(openId, { type: 'request', from: 't', ...r })} onBook={(preset) => onBookFromChat(t, preset)} onRespond={(idx, ok) => respond(openId, idx, ok)} onCancel={(idx, st) => cancelRequest(openId, idx, st)} onOpenTeacher={() => onOpenTeacher(t)} />
  }

  return (
    <div className="chat-list">
      <h4 className="my-label">대화</h4>
      {rooms.length === 0 && <p className="empty">선생님 프로필에서 '상담하기'를 누르면 대화가 시작돼요</p>}
      {rooms.map((r) => (
        <button key={r.id} className="chat-row" onClick={() => setOpenId(r.id)}>
          <div className="my-avatar">{r.t.photo ? <img className="av-img" src={r.t.photo} alt="" /> : r.t.name[0]}</div>
          <div className="chat-row-text">
            <strong>{isTeacher ? `수강생 ${shortAddress(demoStudentWallet())} · ${r.t.instrument}` : `${r.t.name} 선생님`}</strong>
            <span>{preview(r.last)}</span>
          </div>
          <em>{r.last ? ago(r.last.at) : ''}</em>
          <span className="chev">›</span>
        </button>
      ))}
    </div>
  )
}

function Room({ t, isTeacher, msgs, onBack, onSend, onRequest, onBook, onRespond, onCancel, onOpenTeacher }) {
  const [text, setText] = useState('')
  const [reqOpen, setReqOpen] = useState(false)
  const [stuOpen, setStuOpen] = useState(false)
  const [reviewFor, setReviewFor] = useState(null)
  const [, bump] = useState(0)
  const stuSns = useSnsName(isTeacher ? demoStudentWallet() : null)
  const end = useRef(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs.length])
  const tz = tzOf(t.country, t.city)
  const mineFrom = isTeacher ? 't' : 'me'

  function submit(e) {
    e.preventDefault()
    const v = text.trim()
    if (!v) return
    onSend(v); setText('')
  }

  return (
    <div className="room">
      <div className="room-head">
        <button className="room-back" aria-label="뒤로" onClick={onBack}>‹</button>
        <button className="room-who" onClick={isTeacher ? () => setStuOpen(true) : onOpenTeacher}><span className="room-av">{isTeacher ? '수' : t.photo ? <img className="av-img" src={t.photo} alt="" /> : t.name[0]}</span>{isTeacher ? `수강생 ${stuSns || shortAddress(demoStudentWallet())}` : `${t.name} 선생님`} ›</button>
        <button className="room-more" aria-label="더보기" onClick={() => soon('더보기 메뉴는 준비 중이에요')}>⋯</button>
      </div>
      <div className="room-bar">
        <span>✓ 첫 레슨 전에는 앱 안에서 대화해 주세요</span>
        {isTeacher
          ? <button onClick={() => setReqOpen(true)}>📩 예약 요청</button>
          : <button onClick={() => onBook(null)}>📅 예약하기</button>}
      </div>
      <div className="room-msgs">
        {groupBatches(msgs, msgs.map((m, i) => {
          if (m.type === 'request') return (
            <div key={i} className={`bubble-wrap ${m.from === mineFrom ? 'me' : 'them'}`}>
              <div className="chat-card">
                <span className="cc-label">📩 예약 요청</span>
                <b>{when(m.start)}</b>
                <em>선생님 현지 {when(m.start, tz)} · {m.mode === 'inperson' ? '대면' : '화상'} · ${t.price}</em>
                {isTeacher
                  ? <p>수강생이 예약금을 맡기면 확정돼요</p>
                  : <button onClick={() => onBook({ start: m.start, mode: m.mode })}>이 시간으로 예약하기</button>}
              </div>
              <time>{hhmm(m.at)}</time>
            </div>
          )
          if (m.type === 'pending') {
            const st = m.status || 'waiting'
            const passed = st === 'waiting' && lessonPassed(m)
            const expired = st === 'waiting' && !passed && requestExpired(m)
            const canEarlyRefund = Date.now() <= new Date(m.start).getTime() - DAY // 레슨 24시간 전이면 바로 돌려받기 가능
            const replyBy = new Date(replyDeadline(m))
            return (
              <div key={i} className={`bubble-wrap ${m.from === mineFrom ? 'me' : 'them'}`}>
                <div className={`chat-card pending ${st}`}>
                  <span className="cc-label">{st === 'accepted' ? '✅ 수락됨' : st === 'declined' ? '거절됨' : st === 'cancelled' ? '취소됨' : st === 'expired' ? '⌛ 응답 없음 · 만료' : expired ? '⌛ 응답 기한 지남' : '⏳ 예약 요청 · 수락 대기'}</span>
                  <b>{when(m.start)}</b>
                  <div className="cc-lines">
                    <span>
                      {m.mode === 'inperson'
                        ? <svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
                        : <svg viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="2" /><path d="M16 10l6-3v10l-6-3z" /></svg>}
                      <i>{m.mode === 'inperson' ? '대면' : '화상'}{isTeacher ? '' : ` · ${t.name} 선생님`}</i>
                    </span>
                    <span>
                      <svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                      <i>예약금 <b>${Number(m.amount) % 1 ? Number(m.amount).toFixed(2) : Number(m.amount)}</b> {['declined', 'cancelled', 'expired'].includes(st) ? '돌려받음' : '안전하게 보관 중'}</i>
                    </span>
                    {st === 'waiting' && !expired && !passed && <>
                      <span className="due">
                        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                        <i><em>{relWhen(replyBy)}</em>까지 {isTeacher ? '응답해 주세요' : '수락하면 확정돼요'}</i>
                      </span>
                      {!isTeacher && <span>
                        <svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></svg>
                        <i>응답이 없으면 전액 돌려드려요</i>
                      </span>}
                    </>}
                  </div>
                  {m.note && <p className="cc-note">“{m.note}”</p>}
                  {expired
                    ? (isTeacher
                      ? <p>응답 기한까지 답하지 않아 요청이 만료됐어요</p>
                      : canEarlyRefund
                        ? <><p>선생님이 응답 기한까지 답하지 않았어요</p><div className="cc-btns"><button onClick={() => onCancel(i, 'expired')}>예약금 돌려받기</button></div></>
                        : <p>선생님이 응답 기한까지 답하지 않았어요 · 레슨 시작 15분 뒤 마이페이지 "내 레슨"에서 예약금을 돌려받을 수 있어요</p>)
                    : passed
                    ? <p>{isTeacher ? '응답 없이 레슨 시간이 지났어요 · 수강생이 예약금을 돌려받아요' : '선생님이 응답하지 않았어요 · 마이페이지 "내 레슨"에서 예약금을 돌려받을 수 있어요'}</p>
                    : st === 'waiting' && (isTeacher
                    ? <><div className="cc-btns"><button className="no" onClick={() => onRespond(i, false)}>거절</button><button onClick={() => onRespond(i, true)}>수락</button></div></>
                    : <>
                        {canEarlyRefund && <div className="cc-btns"><button className="no" onClick={() => onCancel(i, 'cancelled')}>예약 취소 · 예약금 돌려받기</button></div>}
                      </>)}
                  {st === 'expired' && <p>{isTeacher ? '응답이 없어 수강생이 예약금을 돌려받았어요' : '예약금을 돌려받았어요'}</p>}
                  {st === 'cancelled' && <p>{isTeacher ? '수강생이 예약을 취소했어요' : '예약을 취소하고 예약금을 돌려받았어요'}</p>}
                  {st === 'declined' && <p>{isTeacher ? '거절해서 수강생에게 예약금을 바로 돌려줬어요' : '예약금 전액이 내 지갑으로 바로 돌아왔어요'}</p>}
                </div>
                <time>{hhmm(m.at)}</time>
              </div>
            )
          }
          if (m.type === 'completed') {
            const rv = reviewStore.forReceipt(m.receipt.id)
            return (
              <div key={i} className="confirm-card done-chat">
                <span className="cc-label">🎫 레슨 완료 · 영수증 NFT 발행됨</span>
                <div className="dc-row">
                  <ReceiptArt r={m.receipt} teacher={t} size={72} />
                  <div>
                    <b>{t.instrument} · {m.receipt.n || 1}번째 레슨</b>
                    <em>선생님에게 ${(Number(m.receipt.amount) * 0.9).toFixed(2)} 정산 완료</em>
                  </div>
                </div>
                {rv
                  ? <p className="dc-review">{'★'.repeat(rv.stars)} “{rv.text}”</p>
                  : isTeacher
                    ? <p className="dc-wait">수강생의 후기를 기다리는 중이에요</p>
                    : <button className="dc-btn" onClick={() => setReviewFor(m.receipt)}>⭐ 후기 남기기</button>}
              </div>
            )
          }
          if (m.type === 'confirmed') return (
            <div key={i} className="confirm-card">
              <span className="cc-label"><svg className="cc-ok" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.3l2.7 2.7L16 9.7" /></svg>예약 확정</span>
              <b>{when(m.start)}</b>
              <em className="cc-main">{t.instrument} {m.mode === 'inperson' ? '대면' : '화상'} 레슨이 확정됐어요</em>
              <em>예약금 ${Number(m.amount) % 1 ? Number(m.amount).toFixed(2) : Number(m.amount)}는 안전하게 보관 중이에요</em>
              {m.sig && <a href={explorerTx(m.sig)} target="_blank" rel="noreferrer">블록체인에서 확인</a>}
            </div>
          )
          // 앱이 보내는 안내(오류·취소 등)는 가운데 작은 글씨로
          if (m.from === 'sys') return <p key={i} className="chat-sys">{m.text}{m.sig && <> · <a href={explorerTx(m.sig)} target="_blank" rel="noreferrer">블록체인에서 확인</a></>}</p>
          return (
            <div key={i} className={`bubble-wrap ${m.from === mineFrom ? 'me' : 'them'}`}>
              <div className="bubble">{m.text}</div>
              <time>{hhmm(m.at)}</time>
            </div>
          )
        }))}
        <div ref={end} />
      </div>
      <form className="room-input" onSubmit={submit}>
        <span className="room-img" aria-hidden="true">🖼</span>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="메시지 보내기" />
        <button type="submit" className={text.trim() ? 'on' : ''} aria-label="보내기">↑</button>
      </form>
      {stuOpen && <StudentProfile readOnly address={demoStudentWallet()} data={[...msgs].reverse().find((m) => m.studentProfile)?.studentProfile || getMyStudent()} onClose={() => setStuOpen(false)} />}
      {reviewFor && <ReviewSheet receipt={reviewFor} teacher={t} name={getMyStudent()?.name || '수강생 Pm51'} onClose={() => setReviewFor(null)} onDone={() => { setReviewFor(null); bump((x) => x + 1) }} />}
      {reqOpen && <RequestSheet t={t} onClose={() => setReqOpen(false)} onSend={(r) => { onRequest(r); setReqOpen(false) }} />}
    </div>
  )
}

// 선생님: 날짜·시간을 골라 수강생에게 예약 요청 보내기
function RequestSheet({ t, onClose, onSend }) {
  const days = nextDays(5)
  const [dayIdx, setDayIdx] = useState(0)
  const [hour, setHour] = useState(20)
  const modes = modesOf(t)
  const [mode, setMode] = useState(modes[0])
  let start
  if (hour === DEMO) { start = new Date(Date.now() + 5 * 60 * 1000); start.setSeconds(0, 0) } else { start = new Date(days[dayIdx]); start.setHours(hour, 0, 0, 0) }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" onClick={(e) => e.stopPropagation()} aria-label="예약 요청">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2>예약 요청</h2>
          <button className="icon-btn" aria-label="닫기" onClick={onClose}>✕</button>
        </div>
        <p className="hint">수강생과 이야기한 시간을 골라 보내요. 수강생이 예약금을 맡기면 확정돼요.</p>
        {modes.length > 1 && (
          <>
            <h4>레슨 방식</h4>
            <div className="mode-pick">
              <button className={mode === 'video' ? 'on' : ''} onClick={() => setMode('video')}>🎥 화상<small>온라인</small></button>
              <button className={mode === 'inperson' ? 'on' : ''} onClick={() => setMode('inperson')}>📍 대면<small>{t.place || '레슨 장소'}</small></button>
            </div>
          </>
        )}
        <h4>날짜</h4>
        <div className="day-grid">
          {days.map((d, i) => (
            <button key={i} className={i === dayIdx && hour !== DEMO ? 'on' : ''} onClick={() => setDayIdx(i)}>
              {'일월화수목금토'[d.getDay()]}<br /><b>{d.getDate()}</b>
            </button>
          ))}
        </div>
        <h4>시간 <span>수강생(한국) 시간 기준</span></h4>
        <div className="time-grid">
          {HOURS.map((h) => <button key={h} className={h === hour ? 'on' : ''} onClick={() => setHour(h)}>오후 {h - 12}:00</button>)}
          <button className={hour === DEMO ? 'on' : ''} onClick={() => setHour(DEMO)}>5분 뒤<br /><small>시연용</small></button>
        </div>
        <button className="primary" onClick={() => onSend({ start: start.toISOString(), mode })}>이 시간으로 예약 요청 보내기</button>
      </section>
    </div>
  )
}
