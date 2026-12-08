import { useMemo, useState } from 'react'
import { modesOf, tzOf } from './teachers.js'
import { slotDays, slotsFor } from './availability.js'
import { ESCROW_READY } from './config.js'

export const HOURS = [20, 21, 22] // 내 시간 기준 저녁 8, 9, 10시
export const DEMO = 'demo' // 데모용: 지금부터 5분 뒤 시작 (출석 시간 안에 바로 시험할 수 있게)

export function nextDays(n) {
  const days = []
  const base = new Date()
  for (let i = 1; i <= n; i++) {
    const d = new Date(base)
    d.setDate(base.getDate() + i)
    d.setHours(0, 0, 0, 0)
    days.push(d)
  }
  return days
}

// 24시간 표기: 17:30
export function fmt24(date, timeZone) {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }).format(date)
}
export function fmtTime(date, timeZone) {
  return new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit', timeZone }).format(date)
}

export default function BookingSheet({ teacher, preset, taken = [], walletConnected, busy, onClose, onBook, onConnectWallet }) {
  const [fixed, setFixed] = useState(preset?.start ? new Date(preset.start) : null)
  const days = useMemo(() => slotDays(60), [])
  const slotsByDay = useMemo(() => days.map((d) => slotsFor(teacher, d, taken)), [teacher, days, taken])
  const firstDay = Math.max(0, slotsByDay.findIndex((x) => x.length > 0))
  // AI 도우미가 골라 준 시간(pick)은 미리 선택만 해 두고, 예약 요청은 그대로 선생님 수락을 거쳐요
  const pickTime = preset?.pick ? new Date(preset.pick).getTime() : null
  const pickDay = pickTime ? slotsByDay.findIndex((arr) => arr.some((d) => d.getTime() === pickTime)) : -1
  const [dayIdx, setDayIdx] = useState(pickDay >= 0 ? pickDay : firstDay)
  const monthKey = (d) => d.getFullYear() * 12 + d.getMonth()
  const [calMonth, setCalMonth] = useState(() => monthKey(days[pickDay >= 0 ? pickDay : firstDay] || days[0]))
  const [slot, setSlot] = useState(pickDay >= 0 ? slotsByDay[pickDay].find((d) => d.getTime() === pickTime) : null) // Date | DEMO
  const [note, setNote] = useState('')
  const modes = modesOf(teacher)
  const [mode, setMode] = useState(preset?.mode && modes.includes(preset.mode) ? preset.mode : modes[0])
  const isRequest = !fixed

  let start = null
  if (fixed) start = fixed
  else if (slot === DEMO) { start = new Date(Date.now() + 5 * 60 * 1000); start.setSeconds(0, 0) }
  else if (slot) start = slot
  const teacherTz = tzOf(teacher.country, teacher.city)
  const teacherLocal = start ? fmtTime(start, teacherTz) : ''

  function submit() {
    if (!start) return
    onBook({
      id: `${teacher.id}-${start.getTime()}`,
      teacher,
      start: start.toISOString(),
      teacherLocal,
      amount: teacher.price,
      mode,
      // 레슨 길이(분, 1회 1시간): 레슨이 끝나야 '레슨 완료'를 누를 수 있어요. 시연용(5분 뒤)은 시연을 위해 1분
      minutes: slot === DEMO && !fixed ? 1 : 60,
      note: note.trim(),
      kind: isRequest ? 'request' : 'confirmed',
      status: isRequest ? 'pending' : 'confirmed',
    })
  }

  const daySlots = slotsByDay[dayIdx] || []

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet book-sheet" onClick={(e) => e.stopPropagation()} aria-label="레슨 예약">
        <div className="place-head">
          <button onClick={onClose}>닫기</button>
          <h2>{isRequest ? '레슨 예약 요청' : '레슨 예약'}</h2>
          <span />
        </div>

        <div className="teacher-row">
          <div className="avatar small">{teacher.photo ? <img className="av-img" src={teacher.photo} alt="" /> : teacher.name[0]}</div>
          <div>
            <strong>{teacher.name} 선생님 · {teacher.instrument}</strong>
          </div>
        </div>

        <h4>레슨 방식</h4>
        <div className="mode-pick">
          <button disabled={!modes.includes('video')} className={mode === 'video' ? 'on' : ''} onClick={() => setMode('video')}>🎥 화상<small>{modes.includes('video') ? '어디서나 온라인' : '이 선생님은 대면만 해요'}</small></button>
          <button disabled={!modes.includes('inperson')} className={mode === 'inperson' ? 'on' : ''} onClick={() => setMode('inperson')}>📍 대면<small>{modes.includes('inperson') ? (teacher.place || '선생님 레슨 장소') : '이 선생님은 화상만 해요'}</small></button>
        </div>

        {fixed ? (
          <div className="fixed-time">
            <span>선생님이 제안한 시간</span>
            <b>{fixed.getMonth() + 1}월 {fixed.getDate()}일 ({'일월화수목금토'[fixed.getDay()]}) {fmtTime(fixed)}</b>
            <button onClick={() => setFixed(null)}>다른 시간 고르기</button>
          </div>
        ) : (
          <>
            <h4>날짜</h4>
            {(() => {
              const y = Math.floor(calMonth / 12), mo = calMonth % 12
              const first = new Date(y, mo, 1), lastDate = new Date(y, mo + 1, 0).getDate()
              const base = days[0].getTime()
              const idxOf = (dt) => Math.round((dt.getTime() - base) / 86400000)
              const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: lastDate }, (_, k) => new Date(y, mo, k + 1))]
              const minM = monthKey(days[0]), maxM = monthKey(days[days.length - 1])
              return (
                <div className="cal mag">
                  <div className="cal-head">
                    <b className="cal-mm">{mo + 1}</b>
                    <div className="cal-my"><span>{['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'][mo]}</span><small>{y}</small></div>
                    <button className="cal-nav" disabled={calMonth <= minM} onClick={() => setCalMonth(calMonth - 1)} aria-label="이전 달">‹</button>
                    <button className="cal-nav" disabled={calMonth >= maxM} onClick={() => setCalMonth(calMonth + 1)} aria-label="다음 달">›</button>
                  </div>
                  <div className="cal-grid">
                    {'일월화수목금토'.split('').map((w, k) => <span key={w} className={`cal-w ${k === 0 ? 'sun' : ''}`}>{w}</span>)}
                    {[...cells, ...Array((7 - (cells.length % 7)) % 7).fill(null)].map((dt, k) => {
                      if (!dt) return <span key={`b${k}`} className="cal-cell" />
                      const i = idxOf(dt)
                      const inRange = i >= 0 && i < days.length
                      const open = inRange && slotsByDay[i].length > 0
                      const today = i === 0
                      return (
                        <span key={k} className="cal-cell">
                          <button disabled={!open} className={`cal-d${inRange && i === dayIdx ? ' on' : ''}${open ? ' open' : ''}${dt.getDay() === 0 ? ' sun' : ''}`} onClick={() => { setDayIdx(i); setSlot(null) }}>
                            <b>{dt.getDate()}</b>
                          </button>
                          {today ? <em className="cal-today">오늘</em> : <i className={open && !(inRange && i === dayIdx) ? 'cal-bar' : 'cal-bar x'} />}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )
            })()}

            <h4>시간</h4>
            <div className="slot-grid two">
              {daySlots.map((d) => (
                <button key={d.getTime()} className={slot instanceof Date && slot.getTime() === d.getTime() ? 'on' : ''} onClick={() => setSlot(d)}>
                  <b>{fmt24(d)}</b><small>현지 {fmt24(d, teacherTz)}</small>
                </button>
              ))}
              <button className={`demo ${slot === DEMO ? 'on' : ''}`} onClick={() => setSlot(DEMO)}><b>5분 뒤</b><small>해커톤 시연용</small></button>
            </div>
            {daySlots.length === 0 && <p className="hint">이 날은 가능한 시간이 없어요</p>}
          </>
        )}

        <h4>선생님께 남길 말 <span>(선택)</span></h4>
        <textarea className="note-box" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="예: 완전 처음이에요 / 악기가 없어요" />

        <div className="info">
          <b>예약금 ${teacher.price} USDC</b>는 레슨이 끝날 때까지 <b>프로그램이 보관</b>해요.
          {isRequest
            ? ' 요청을 보내면 선생님과의 채팅방에 요청 카드가 올라가요. 선생님이 48시간 안에(레슨이 그보다 가까우면 레슨 시작 전까지) 수락하면 확정되고, 수락하지 않으면 전액 돌려받아요.'
            : ' 선생님이 제안한 시간이라 바로 확정돼요.'}
          {' '}레슨 24시간 전까지 취소하면 전액 환불돼요.
        </div>

        <button className="primary" onClick={walletConnected ? submit : onConnectWallet} disabled={busy || (walletConnected && !start)}>
          {!walletConnected ? '지갑 연결하기' : busy ? '지갑에서 승인해 주세요…' : !start ? '시간을 골라 주세요' : isRequest ? `예약금 $${teacher.price} 맡기고 예약 요청 보내기` : `예약금 $${teacher.price} 맡기고 예약 확정`}
        </button>
      </section>
    </div>
  )
}
