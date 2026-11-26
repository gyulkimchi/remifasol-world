import { useCallback, useEffect, useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { ESCROW_READY } from './config.js'
import { TEACHERS } from './teachers.js'
import { bookingMeta, receiptStore } from './store.js'
import { buildCheckIn, buildRefund, buildSettle, explorerTx, fetchMyBookings, fromUnits } from './escrow.js'

const CHECK_IN_WINDOW = 15 * 60
const CANCEL_DEADLINE = 24 * 60 * 60
const CLAIM_AFTER = 24 * 60 * 60

function fmt(ts) {
  const d = new Date(ts * 1000)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours() < 12 ? '오전' : '오후'} ${((d.getHours() + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function LessonsTab({ demoBookings, refreshKey, onReceipt }) {
  if (!ESCROW_READY) return <DemoLessons bookings={demoBookings} />
  return <ChainLessons refreshKey={refreshKey} onReceipt={onReceipt} />
}

// 블록체인과 연결되기 전: 화면 데모
function DemoLessons({ bookings }) {
  const now = useNow()
  if (bookings.length === 0) return <p className="empty">아직 예약한 레슨이 없어요</p>
  return (
    <div className="cards">
      {bookings.map((b) => (
        <section key={b.id} className="lesson-card">
          <div className="lesson-top">
            <span className="status">예약 완료 · 예약금 보관 예정</span>
            <span className="when">{fmt(Math.floor(new Date(b.start).getTime() / 1000))}</span>
          </div>
          <TeacherRow teacher={b.teacher} local={b.teacherLocal} />
          <div className="escrow-row"><span>보관할 예약금</span><b>${b.amount.toFixed(2)}</b></div>
          <EnterRoom id={b.id} startTs={Math.floor(new Date(b.start).getTime() / 1000)} now={now} />
          <button className="primary" disabled>레슨 완료 · 선생님에게 ${b.amount} 보내기 (블록체인 연결 예정)</button>
        </section>
      ))}
    </div>
  )
}

// 레슨방: 예약마다 같은 주소가 만들어져서 수강생과 선생님이 같은 방에 들어가요
const ROOM_OPEN_BEFORE = 10 * 60
const ROOM_OPEN_AFTER = 60 * 60
function roomUrl(id) { return `https://meet.jit.si/remifasol-${String(id).slice(0, 12)}` }

function EnterRoom({ id, startTs, now }) {
  const open = now >= startTs - ROOM_OPEN_BEFORE && now <= startTs + ROOM_OPEN_AFTER
  if (open) return <a className="enter-btn" href={roomUrl(id)} target="_blank" rel="noreferrer">🎥 레슨 입장하기</a>
  if (now < startTs - ROOM_OPEN_BEFORE) return <p className="hint">레슨 시작 10분 전부터 입장할 수 있어요</p>
  return null
}

function useNow() {
  const [now, setNow] = useState(Math.floor(Date.now() / 1000))
  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15000); return () => clearInterval(t) }, [])
  return now
}

function TeacherRow({ teacher, local }) {
  if (!teacher) return null
  return (
    <div className="teacher-row">
      <div className="avatar small">{teacher.name[0]}</div>
      <div>
        <strong>{teacher.name} 선생님 · {teacher.instrument}</strong>
        <p>{teacher.country}{local ? ` 현지 ${local}` : ''} · 화상 레슨 30분</p>
      </div>
    </div>
  )
}

// 블록체인과 연결된 뒤: 실제 보관함
function ChainLessons({ refreshKey, onReceipt }) {
  const { connection } = useConnection()
  const { publicKey, sendTransaction } = useWallet()
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(false)
  const [busyKey, setBusyKey] = useState(null)
  const [message, setMessage] = useState(null)
  const [now, setNow] = useState(Math.floor(Date.now() / 1000))

  const load = useCallback(async () => {
    if (!publicKey) return
    setLoading(true)
    try { setList(await fetchMyBookings(connection, publicKey)) } catch (e) { setMessage({ type: 'error', text: '예약을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' }) }
    setLoading(false)
  }, [connection, publicKey])

  useEffect(() => { load() }, [load, refreshKey])
  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15000); return () => clearInterval(t) }, [])

  async function run(b, label, buildTx, afterSuccess) {
    setBusyKey(b.pubkey.toBase58()); setMessage(null)
    try {
      const tx = await buildTx()
      const sig = await sendTransaction(tx, connection)
      await connection.confirmTransaction(sig, 'confirmed')
      setMessage({ type: 'ok', text: `${label} 완료`, sig })
      afterSuccess?.(sig)
      await load()
    } catch (e) {
      setMessage({ type: 'error', text: `${label} 실패: ${e?.message || e}` })
    }
    setBusyKey(null)
  }

  if (!publicKey) return <p className="empty">지갑을 연결하면 내 레슨이 보여요</p>
  if (loading && list.length === 0) return <p className="empty">불러오는 중…</p>

  return (
    <>
      {message && (
        <div className={`toast ${message.type}`}>
          {message.text}
          {message.sig && <> · <a href={explorerTx(message.sig)} target="_blank" rel="noreferrer">블록체인에서 확인</a></>}
        </div>
      )}
      {list.length === 0 && <p className="empty">아직 예약한 레슨이 없어요</p>}
      <div className="cards">
        {list.map((b) => {
          const key = b.pubkey.toBase58()
          const meta = bookingMeta.get(key) || {}
          const teacher = TEACHERS.find((t) => t.id === meta.teacherId)
          const amount = fromUnits(b.amount)
          const iAmStudent = b.student.equals(publicKey)
          const iAmTeacher = b.teacher.equals(publicKey)
          const canCheckIn = iAmTeacher && !b.checkedIn && now >= b.startTs - CHECK_IN_WINDOW && now <= b.startTs + CHECK_IN_WINDOW
          const canComplete = iAmStudent && b.checkedIn
          const canClaim = iAmTeacher && b.checkedIn && now >= b.startTs + CLAIM_AFTER
          const canRefund = iAmStudent && ((now <= b.startTs - CANCEL_DEADLINE) || (!b.checkedIn && now > b.startTs + CHECK_IN_WINDOW))
          const busy = busyKey === key
          const status = b.checkedIn ? '선생님 출석 완료 · 예약금 보관 중' : '예약금 보관 중'

          const receipt = (sig) => onReceipt({
            id: key, sig, amount, teacherId: meta.teacherId, startTs: b.startTs, at: Date.now(),
          })

          return (
            <section key={key} className="lesson-card">
              <div className="lesson-top">
                <span className="status">{status}</span>
                <span className="when">{fmt(b.startTs)}</span>
              </div>
              <TeacherRow teacher={teacher} local={meta.teacherLocal} />
              <div className="escrow-row"><span>보관함에 있는 예약금</span><b>${amount.toFixed(2)}</b></div>
              <EnterRoom id={key} startTs={b.startTs} now={now} />
              <p className="role">{iAmStudent ? '나는 이 레슨의 수강생이에요' : '나는 이 레슨의 선생님이에요'}</p>

              {canCheckIn && <button className="primary" disabled={busy} onClick={() => run(b, '출석', () => buildCheckIn({ booking: b.pubkey, teacher: publicKey }))}>레슨 시작 (출석)</button>}
              {iAmTeacher && !b.checkedIn && !canCheckIn && <p className="hint">출석은 레슨 시작 15분 전부터 15분 후까지 할 수 있어요</p>}

              {canComplete && <button className="primary" disabled={busy} onClick={() => run(b, '레슨 완료', () => buildSettle({ name: 'complete', booking: b.pubkey, caller: publicKey, student: b.student, teacher: b.teacher }), receipt)}>레슨 완료 · 선생님에게 ${(amount * 0.9).toFixed(2)} 보내기</button>}
              {iAmStudent && !b.checkedIn && !canRefund && <p className="hint">선생님이 출석하면 완료할 수 있어요</p>}

              {canClaim && <button className="primary" disabled={busy} onClick={() => run(b, '레슨비 받기', () => buildSettle({ name: 'claim_after_timeout', booking: b.pubkey, caller: publicKey, student: b.student, teacher: b.teacher }))}>레슨비 받기 (24시간 경과)</button>}

              {canRefund && <button className="secondary" disabled={busy} onClick={() => run(b, '환불', () => buildRefund({ booking: b.pubkey, student: publicKey }))}>{b.checkedIn ? '예약 취소 · 전액 환불' : '선생님이 오지 않았어요 · 전액 환불'}</button>}
            </section>
          )
        })}
      </div>
    </>
  )
}
