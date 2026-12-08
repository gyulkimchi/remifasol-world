import { Fragment, useState } from 'react'
import PlaceSheet from './PlaceSheet.jsx'
import { INSTRUMENTS_BY_COUNTRY } from './InstrumentSheet.jsx'

// 수강생 '내 정보 설정' (레미파솔 앱 구조) — 이 기기에 저장, 선생님께 보여줄 레슨 정보
const KEY = 'rw-my-student'
export function getMyStudent() { try { return JSON.parse(localStorage.getItem(KEY)) || null } catch { return null } }
function saveMyStudent(p) { try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* 무시 */ } }

const LEVELS = [
  { v: 'new', t: '처음', s: '아직 배운 적 없어요', bars: 1 },
  { v: 'basic', t: '기초', s: '1~3년 배웠어요', bars: 2 },
  { v: 'mid', t: '중급', s: '3년 넘게 배웠어요', bars: 3 },
  { v: 'high', t: '고급', s: '전공·입시 수준이에요', bars: 4 },
]
const MODES = [
  { v: 'video', t: '화상', s: '집에서 화상으로 배우고 싶어요' },
  { v: 'inperson', t: '대면', s: '직접 만나서 배우고 싶어요 (여행·현지)' },
  { v: 'both', t: '둘 다 괜찮아요', s: '선생님 편한 쪽으로' },
]
const GOALS = ['취미로 꾸준히', '테크닉 다듬기', '한 곡 완성하기', '전통 음악 이해', '공연·녹음 준비', '여행 전 맛보기']
const SLOTS = [['오전', 'am'], ['오후', 'pm'], ['저녁', 'eve']]
const DAYS = '월화수목금토일'.split('')

// 선생님께 보여줄 한 줄 요약
export function studentSummary(p) {
  if (!p) return null
  const parts = []
  if (p.instruments?.length) parts.push(p.instruments.join('·'))
  const lv = LEVELS.find((x) => x.v === p.level); if (lv) parts.push(lv.t)
  const md = MODES.find((x) => x.v === p.mode); if (md) parts.push(md.v === 'both' ? '화상·대면' : md.t)
  const [c, ct] = (p.place || '').split('|'); if (c) parts.push(ct && ct !== '전체' ? `${c} ${ct}` : c)
  const times = (p.times || []).map((id) => { const [d, k] = id.split('-'); return `${DAYS[d]} ${SLOTS.find((x) => x[1] === k)?.[0] || ''}` })
  return { name: p.name, line: parts.join(' · '), goals: p.goals || [], times, note: p.note || '' }
}

export default function StudentProfile({ address, onClose, readOnly = false, data = null }) {
  const [p, setP] = useState(() => data || getMyStudent() || { name: `수강생${address.slice(-4)}`, instruments: [], level: '', mode: '', place: '', goals: [], times: [], note: '' })
  const [sheet, setSheet] = useState(null)
  const [editingName, setEditingName] = useState(false)
  const set = (k, v) => { if (readOnly) return; setP((prev) => { const n = { ...prev, [k]: v }; saveMyStudent(n); return n }) }
  const open = (k) => { if (!readOnly) setSheet(k) }
  const level = LEVELS.find((x) => x.v === p.level)
  const mode = MODES.find((x) => x.v === p.mode)
  const [pc, pct] = (p.place || '').split('|')

  return (
    <div className={`edit student-profile ${readOnly ? 'ro' : ''}`}>
      <div className="acc-bar">
        <button className="room-back" aria-label="뒤로" onClick={onClose}>‹</button>
        <h2>{readOnly ? '수강생 프로필' : '내 정보 설정'}</h2>
        <span />
      </div>

      <section className="sp-me">
        <div className="my-avatar">{p.name[0]}</div>
        <div>
          {editingName
            ? <input autoFocus className="sp-name-input" defaultValue={p.name} onBlur={(e) => { set('name', e.target.value.trim() || p.name); setEditingName(false) }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            : <strong>{p.name}</strong>}
          <span>수강생 · {address.slice(0, 4)}…{address.slice(-4)}</span>
        </div>
        {!readOnly && <button className="sp-edit" onClick={() => setEditingName(true)}>편집</button>}
      </section>

      <div className="sp-head"><h4>레슨 정보</h4>{!readOnly && <span>👁 선생님께 보여요</span>}</div>

      <div className="sp-tiles">
        <button className="sp-tile t1" onClick={() => open('inst')}>
          <span>배우고 싶은 악기{readOnly ? '' : ' ›'}</span>
          <b>{p.instruments[0] || (readOnly ? '—' : '고르기')}</b>
          {p.instruments.length > 1 && <em>+ {p.instruments.slice(1).join(', ')}</em>}
          <i className="sp-ic">♪</i>
        </button>
        <button className="sp-tile t2" onClick={() => open('level')}>
          <span>지금 실력{readOnly ? '' : ' ›'}</span>
          <b>{level ? level.t : (readOnly ? '—' : '고르기')}</b>
          <div className="sp-bars">{[1, 2, 3, 4].map((n) => <i key={n} className={level && n <= level.bars ? 'on' : ''} style={{ height: 6 + n * 5 }} />)}</div>
          <em>{level ? level.s : '실력을 알려 주세요'}</em>
        </button>
        <button className="sp-tile t3" onClick={() => open('mode')}>
          <span>레슨 방식{readOnly ? '' : ' ›'}</span>
          <b>{mode ? mode.t : (readOnly ? '—' : '고르기')}</b>
          <em>{mode ? mode.s : '화상·대면을 골라 주세요'}</em>
          <i className="sp-ic">👤</i>
        </button>
        <button className="sp-tile t4" onClick={() => open('place')}>
          <span>사는 곳{readOnly ? '' : ' ›'}</span>
          <b>{pc ? `${pc} ${pct === '전체' ? '' : pct}` : (readOnly ? '—' : '고르기')}</b>
          <em>{pc ? '대면 레슨·시간대에 써요' : '나라·도시를 골라 주세요'}</em>
          <i className="sp-ic">📍</i>
        </button>
      </div>

      <button className="sp-card" onClick={() => open('goal')}>
        <span className="sp-card-h">레슨 목표 {!readOnly && <em>›</em>}</span>
        <div className="sp-goals">{p.goals.length ? p.goals.map((g) => <i key={g}>{g}</i>) : <small>목표를 골라 주세요</small>}</div>
      </button>

      <section className="sp-card">
        <span className="sp-card-h">가능한 시간 {!readOnly && <em className="sp-hint">칸을 눌러 고르세요</em>}</span>
        <div className="sp-grid">
          <span />{DAYS.map((d) => <span key={d} className="sp-day">{d}</span>)}
          {SLOTS.map(([label, key]) => (
            <Fragment key={key}>
              <span className="sp-slot">{label}</span>
              {DAYS.map((d, i) => {
                const id = `${i}-${key}`
                const on = p.times.includes(id)
                return <button key={id} className={on ? 'on' : ''} aria-label={`${d} ${label}`} onClick={() => !readOnly && setP((prev) => { const t = prev.times.includes(id) ? prev.times.filter((x) => x !== id) : [...prev.times, id]; const n = { ...prev, times: t }; saveMyStudent(n); return n })} />
              })}
            </Fragment>
          ))}
        </div>
      </section>

      <section className="sp-card">
        <span className="sp-card-h">선생님께 한마디</span>
        <textarea className="sp-note" rows={2} readOnly={readOnly} value={p.note} onChange={(e) => set('note', e.target.value)} placeholder={readOnly ? '적은 내용이 없어요' : '❝ 배우고 싶은 곡이나 바라는 점을 적어 보세요'} />
      </section>
      {!readOnly && <p className="sp-foot">타일을 누르면 바로 수정돼요. 지갑 주소 말고 다른 개인정보는 선생님께 보이지 않아요.</p>}

      {sheet === 'level' && <OptionSheet title="지금 실력" items={LEVELS} value={p.level} onPick={(v) => { set('level', v); setSheet(null) }} onClose={() => setSheet(null)} />}
      {sheet === 'mode' && <OptionSheet title="레슨 방식" items={MODES} value={p.mode} onPick={(v) => { set('mode', v); setSheet(null) }} onClose={() => setSheet(null)} />}
      {sheet === 'goal' && <GoalSheet value={p.goals} onDone={(v) => { set('goals', v); setSheet(null) }} onClose={() => setSheet(null)} />}
      {sheet === 'place' && <PlaceSheet title="사는 곳" value={p.place} onSelect={(v) => { set('place', v); setSheet(null) }} onClose={() => setSheet(null)} />}
      {sheet === 'inst' && <LearnPicker value={p.instruments} onDone={(v) => { set('instruments', v); setSheet(null) }} onClose={() => setSheet(null)} />}
    </div>
  )
}

function OptionSheet({ title, items, value, onPick, onClose }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet opt-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="place-head"><button onClick={onClose}>닫기</button><h2>{title}</h2><span /></div>
        <div className="opt-list">
          {items.map((x) => (
            <button key={x.v} onClick={() => onPick(x.v)}>
              <div><b>{x.t}</b><small>{x.s}</small></div>{value === x.v && <span>✓</span>}
            </button>
          ))}
        </div>
        <button className="opt-clear" onClick={() => onPick('')}>선택 지우기</button>
      </section>
    </div>
  )
}

function GoalSheet({ value, onDone, onClose }) {
  const [v, setV] = useState(value)
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet opt-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="place-head"><button onClick={onClose}>닫기</button><h2>레슨 목표</h2><span /></div>
        <div className="inst-grid" style={{ padding: '6px 2px 14px' }}>
          {GOALS.map((g) => <button key={g} className={v.includes(g) ? 'on' : ''} onClick={() => setV((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]))}>{g}</button>)}
        </div>
        <button className="edit-save" onClick={() => onDone(v)}>{v.length ? `${v.length}개 선택 완료` : '목표 없이 저장'}</button>
      </section>
    </div>
  )
}

// 배우고 싶은 악기: 나라별 전통 악기에서 여러 개
function LearnPicker({ value, onDone, onClose }) {
  const [picked, setPicked] = useState(value || [])
  const toggle = (x) => setPicked((prev) => (prev.includes(x) ? prev.filter((y) => y !== x) : [...prev, x]))
  return (
    <div className="edit teach-picker">
      <div className="acc-bar">
        <button className="room-back" aria-label="닫기" onClick={onClose}>‹</button>
        <h2>배우고 싶은 악기</h2>
        <button className="tp-reset" disabled={!picked.length} onClick={() => setPicked([])}>초기화</button>
      </div>
      {Object.entries(INSTRUMENTS_BY_COUNTRY).map(([c, groups]) => (
        <section key={c} className="inst-group">
          <h4>{c}</h4>
          <div className="inst-grid">
            {Object.values(groups).flat().map((x) => <button key={x} type="button" className={picked.includes(x) ? 'on' : ''} onClick={() => toggle(x)}>{x}</button>)}
          </div>
        </section>
      ))}
      <button className="edit-save tp-done" onClick={() => onDone(picked)}>{picked.length ? `${picked.length}개 선택 완료` : '선택 없이 저장'}</button>
    </div>
  )
}
