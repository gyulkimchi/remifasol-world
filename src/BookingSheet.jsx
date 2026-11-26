import { useMemo, useState } from 'react'
import { TIMEZONES } from './teachers.js'
import { ESCROW_READY } from './config.js'

const HOURS = [20, 21, 22] // 내 시간 기준 저녁 8, 9, 10시
const DEMO = 'demo' // 데모용: 지금부터 5분 뒤 시작 (출석 시간 안에 바로 시험할 수 있게)

function nextDays(n) {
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

function fmtTime(date, timeZone) {
  return new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit', timeZone }).format(date)
}

export default function BookingSheet({ teacher, walletConnected, busy, onClose, onBook, onConnectWallet }) {
  const days = useMemo(() => nextDays(5), [])
  const [dayIdx, setDayIdx] = useState(0)
  const [hour, setHour] = useState(21)

  let start
  if (hour === DEMO) {
    start = new Date(Date.now() + 5 * 60 * 1000)
    start.setSeconds(0, 0)
  } else {
    start = new Date(days[dayIdx])
    start.setHours(hour, 0, 0, 0)
  }
  const teacherTz = TIMEZONES[teacher.country]
  const teacherLocal = fmtTime(start, teacherTz)

  function submit() {
    onBook({
      id: `${teacher.id}-${start.getTime()}`,
      teacher,
      start: start.toISOString(),
      teacherLocal,
      amount: teacher.price,
      status: 'pending',
    })
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" onClick={(e) => e.stopPropagation()} aria-label="레슨 예약">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2>레슨 예약</h2>
          <button className="icon-btn" aria-label="닫기" onClick={onClose}>✕</button>
        </div>

        <div className="teacher-row">
          <div className="avatar small">{teacher.name[0]}</div>
          <div>
            <strong>{teacher.name} 선생님 · {teacher.instrument}</strong>
            <p>{teacher.country} · 1:1 화상 레슨 30분 · {teacher.lang}</p>
          </div>
        </div>

        <h4>날짜</h4>
        <div className="day-grid">
          {days.map((d, i) => (
            <button key={i} className={i === dayIdx ? 'on' : ''} onClick={() => setDayIdx(i)}>
              {['일', '월', '화', '수', '목', '금', '토'][d.getDay()]}<br /><b>{d.getDate()}</b>
            </button>
          ))}
        </div>

        <h4>시간 <span>내 시간 기준</span></h4>
        <div className="time-grid">
          {HOURS.map((h) => (
            <button key={h} className={h === hour ? 'on' : ''} onClick={() => setHour(h)}>
              오후 {h - 12}:00
            </button>
          ))}
          <button className={hour === DEMO ? 'on' : ''} onClick={() => setHour(DEMO)}>5분 뒤<br /><small>시연용</small></button>
        </div>
        <p className="hint">선생님 현지({teacher.country}) 시간으로는 {teacherLocal}이에요</p>

        <div className="summary">
          <div><span>레슨비</span><span>${teacher.price.toFixed(2)}</span></div>
          <div><span>송금 수수료</span><span>$0 · 서비스가 대신 내요</span></div>
          <div className="total"><span>맡길 예약금</span><span>${teacher.price.toFixed(2)} <small>USDC</small></span></div>
        </div>

        <div className="info">
          예약금은 레슨이 끝날 때까지 <b>프로그램이 보관</b>해요. 선생님도 운영자도 미리 꺼낼 수 없어요.
          레슨 24시간 전까지 취소하면 전액 돌려받아요.
        </div>

        <button className="primary" onClick={walletConnected ? submit : onConnectWallet} disabled={busy}>
          {!walletConnected ? '지갑 연결하기' : busy ? '지갑에서 승인해 주세요…' : `예약금 $${teacher.price} 맡기고 예약하기`}
        </button>
        <p className="demo-note">{ESCROW_READY ? '누르면 지갑 승인 창이 한 번 떠요 (테스트 네트워크)' : '지금은 화면 데모예요. 테스트 USDC를 준비하면 실제 보관함과 연결돼요.'}</p>
      </section>
    </div>
  )
}
