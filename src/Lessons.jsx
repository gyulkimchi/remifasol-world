import { useCallback, useEffect, useState } from 'react'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { ESCROW_READY } from './config.js'
import { TEACHERS } from './teachers.js'
import { bookingMeta, receiptStore } from './store.js'
import ReceiptArt from './ReceiptArt.jsx'
import ReviewSheet from './ReviewSheet.jsx'
import { reviewStore } from './reviews.js'
import { getBookingStatus, addChatMessage, findPendingRequest, setRequestStatus, requestExpired } from './ChatTab.jsx'
import { getMyStudent, studentSummary } from './StudentProfile.jsx'
import { demoStudentWallet, shortAddress } from './wallet.js'
import { buildCheckIn, buildComplete, buildDecline, buildRefund, buildSettle, explorerTx, fetchMyBookings, friendlyError, fromUnits } from './escrow.js'
import { receiptNftInfo } from './receiptNft.js'

const CHECK_IN_WINDOW = 15 * 60
const CANCEL_DEADLINE = 24 * 60 * 60
const CLAIM_AFTER = 24 * 60 * 60

// 레슨방: 예약마다 같은 주소가 만들어져서 수강생과 선생님이 같은 방에 들어가요
const ROOM_OPEN_BEFORE = 15 * 60
const ROOM_OPEN_AFTER = 60 * 60
function roomUrl(id) { return `https://meet.jit.si/remifasol-${String(id).slice(0, 12)}` }

function bigDate(ts) {
  const d = new Date(ts * 1000)
  const h = d.getHours()
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]}) ${h < 12 ? '오전' : '오후'} ${((h + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')}`
}
function dday(ts) {
  const a = new Date(); a.setHours(0, 0, 0, 0)
  const b = new Date(ts * 1000); b.setHours(0, 0, 0, 0)
  const n = Math.round((b - a) / 86400000)
  return n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`
}

function useNow() {
  const [now, setNow] = useState(Math.floor(Date.now() / 1000))
  useEffect(() => { const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15000); return () => clearInterval(t) }, [])
  return now
}

// 공통 껍데기: 제목 줄 + 옆으로 넘기는 카드 + 점 표시
function Section({ count, children, waiting = 0, asTeacher, title = '내 레슨' }) {
  const [idx, setIdx] = useState(0)
  const items = Array.isArray(children) ? children : [children]
  function onScroll(e) {
    const el = e.currentTarget
    const w = el.firstChild ? el.firstChild.getBoundingClientRect().width + 10 : 1
    setIdx(Math.min(count - 1, Math.round(el.scrollLeft / w)))
  }
  return (
    <>
      <div className="ml-head">
        <h4>{title}</h4>
        {count > 1 && <span className="ml-count">{idx + 1} / {count}</span>}
      </div>
      {count === 0
        ? <p className="ml-empty has-ai"><AiBtn q={`내 레슨과 예약 상황을 아주 짧게 정리하고, 지금 내가 할 일을 알려 줘.${asTeacher && waiting > 0 ? ` 나는 선생님이고 아직 수락하지 않은 예약 요청이 ${waiting}건 있어. 마이페이지 '내 레슨' 아래의 '예약 요청'을 눌러 수락·거절할 수 있다고 알려 줘.` : ''}`} show="내 레슨 상황 알려 줘" />{waiting > 0 ? (asTeacher ? <>수락을 기다리는 예약 요청이 {waiting}건 있어요<br />아래 '예약 요청'을 눌러 수락하면 여기에 레슨이 생겨요</> : <>선생님 수락을 기다리는 예약이 {waiting}건 있어요<br />채팅 탭에서 볼 수 있어요</>) : '아직 예약한 레슨이 없어요'}</p>
        : (
          <>
            <div className={`ml-rail ${count > 1 ? 'multi' : ''}`} onScroll={onScroll}>{items}</div>
            {count > 1 && <div className="ml-dots">{Array.from({ length: count }, (_, i) => <i key={i} className={i === idx ? 'on' : ''} />)}</div>}
          </>
        )}
    </>
  )
}

// AI 도우미에게 바로 물어보기 (X의 Grok 버튼처럼)
export function askAI(text, label) { window.dispatchEvent(new CustomEvent('rw-ask-ai', { detail: { text, label } })) }
function AiBtn({ q, label = 'AI에게 물어보기', show }) {
  return <button type="button" className="ml-ai" aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); askAI(q, show) }}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z" /><path d="M19 15l.9 2.4 2.4.9-2.4.9L19 21.6l-.9-2.4-2.4-.9 2.4-.9z" opacity=".7" /></svg></button>
}

// 레미파솔 앱 '다음 레슨' 카드 모양
function LessonCard({ id, teacher, startTs, now, status, first, onChat, who, mode = 'video', onEnter, waiting, asTeacher, ended, aiNote = '', missed = false, children }) {
  const inPerson = mode === 'inperson'
  const open = !ended && now >= startTs - ROOM_OPEN_BEFORE && now <= startTs + ROOM_OPEN_AFTER // 레슨이 끝나면 입장 버튼은 닫아요
  return (
    <section className="ml-card">
      <div className="ml-top">
        <span>{first ? '다음 레슨' : '예약한 레슨'}</span>
        <span className="ml-top-right"><em>{dday(startTs)}</em>{teacher && <AiBtn q={asTeacher
          ? `나는 이 레슨의 선생님(${teacher.name})이야. ${new Date(startTs * 1000).getMonth() + 1}월 ${new Date(startTs * 1000).getDate()}일 ${hm(startTs)} ${mode === 'inperson' ? '대면' : '화상'} 레슨, 지금 상태: ${status}.${aiNote} 선생님인 내가 지금 할 일과 정산 받는 방법을 아주 짧게 알려 줘`
          : `${teacher.name} 선생님 ${new Date(startTs * 1000).getMonth() + 1}월 ${new Date(startTs * 1000).getDate()}일 ${hm(startTs)} ${mode === 'inperson' ? '대면' : '화상'} 레슨, 지금 상태: ${status}. 수강생인 내가 지금 할 일을 아주 짧게 알려 줘`}
          show={asTeacher ? '이 레슨에서 내가 할 일 알려 줘' : `${teacher.name} 선생님 레슨 도와줘`} label="이 레슨을 AI에게 물어보기" />}</span>
      </div>
      <h3>{bigDate(startTs)}</h3>
      <p className="ml-meta">{teacher && asTeacher && who ? <><b>{who.replace(/^수강생 /, '')}</b> 님의 {teacher.instrument} {inPerson ? '대면' : '화상'} 레슨</> : teacher && !who ? <><b>{teacher.name} 선생님</b>과 함께하는 {teacher.instrument} {inPerson ? '대면' : '화상'} 레슨</> : teacher ? `${teacher.instrument} · ${who || `${teacher.name} 선생님`} · ${inPerson ? '대면' : '화상'}` : '레슨'}</p>
      <p className="ml-status">{String(status).split(/( · (?:선생님 )?출석 ✓| · 선생님 미출석| · 선생님 수락 대기)/).map((x, k) => (/출석 ✓/.test(x) ? <b key={k} className="ml-ok">{x}</b> : /미출석/.test(x) ? <b key={k} className="ml-miss">{x}</b> : /수락 대기/.test(x) ? <span key={k}>{' · '}<b className="ml-wait">선생님 수락 대기</b></span> : x))}</p>
      <div className="ml-btns">
        <button onClick={() => teacher && onChat?.(teacher.id)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M4 5h16v11H8l-4 3z" /></svg> 채팅
        </button>
        {missed
          ? <button className="ml-dark" disabled>출석 시간 지남</button>
          : waiting
          ? <button className="ml-dark" disabled>{waiting === 'declined' ? '거절된 예약' : '⏳ 수락 대기'}</button>
          : inPerson
          ? <a className="ml-dark" href={`https://maps.google.com/?q=${encodeURIComponent(teacher?.place || '')}`} target="_blank" rel="noreferrer">📍 레슨 장소</a>
          : open
            ? <a className="ml-enter" href={roomUrl(id)} target="_blank" rel="noreferrer" onClick={onEnter}>🎥 레슨 입장</a>
            : ended || now > startTs + ROOM_OPEN_AFTER
              ? <button className="ml-dark" disabled>✓ 레슨 종료</button>
              : <button className="ml-dark" disabled title="레슨 시작 15분 전부터 들어갈 수 있어요">🎥 15분 전 입장</button>}
      </div>
      {children}
    </section>
  )
}

export default function LessonsTab({ asTeacher, demoBookings, refreshKey, onReceipt, onChat }) {
  if (!ESCROW_READY) return <DemoLessons asTeacher={asTeacher} bookings={demoBookings} onChat={onChat} onReceipt={onReceipt} />
  return <ChainLessons asTeacher={asTeacher} refreshKey={refreshKey} onReceipt={onReceipt} onChat={onChat} />
}

// 레슨 완료 후 카드: 영수증 NFT + 후기 남기기
export function CompletedCard({ receipt, onChat }) {
  const teacher = TEACHERS.find((t) => t.id === receipt.teacherId)
  const [open, setOpen] = useState(false)
  const [, force] = useState(0)
  const review = reviewStore.forReceipt(receipt.id)
  if (review && !open) return null // 후기를 남기면 이 카드는 바로 사라져요
  return (
    <section className="ml-card done-card">
      <div className="ml-top"><span className="done-kicker">LESSON COMPLETE · 레슨 완료</span>
        <AiBtn q={`방금 완료한 레슨: ${teacher ? `${teacher.instrument} ${teacher.name} 선생님` : ''} ${receipt.n || 1}번째 레슨, 레슨비 $${receipt.amount}. 이 레슨이 블록체인에 어떻게 기록됐는지(정산, 영수증 NFT)를 아주 짧게 설명해 줘`} show="이 레슨은 어떻게 기록됐나요?" label="이 레슨 기록을 AI에게 물어보기" /></div>
      <div className="done-body">
        <div className="done-stamp"><ReceiptArt r={receipt} teacher={teacher} size={104} /></div>
        <div>
          <b>수강 영수증 NFT가<br />내 지갑에 들어왔어요</b>
          <p>{teacher ? `${teacher.instrument} · ${teacher.name} 선생님 · ${receipt.n || 1}번째 레슨` : ''}</p>
          <p className="done-sub">넘기거나 팔 수 없는 나만의 수강 기록이에요</p>
        </div>
      </div>
      <div className="ml-btns">
        {review
          ? <button className="ml-dark" disabled>{'★'.repeat(review.stars)} 후기 완료</button>
          : <button className="ml-enter" onClick={() => setOpen(true)}><span className="done-star">★</span> 후기 남기기</button>}
        {receipt.sig
          ? <a className="ml-dark" href={explorerTx(receipt.sig)} target="_blank" rel="noreferrer"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg> 블록체인 확인</a>
          : <button onClick={() => teacher && onChat?.(teacher.id)}>💬 채팅</button>}
      </div>
      {open && <ReviewSheet receipt={receipt} teacher={teacher} name={getMyStudent()?.name || '수강생 Pm51'} onClose={() => setOpen(false)} onDone={() => { setOpen(false); force((x) => x + 1) }} />}
    </section>
  )
}

// 최근 3일 안에 받은 영수증 (수강생 화면에서 '레슨 완료' 카드로 보여줘요)
// 시각을 '오전 1:29'처럼
// 응답 기한을 '모레 오전 2:42'처럼 보여 줘요
function dueLabel(ms) {
  const d = new Date(ms), t = new Date(); t.setHours(0, 0, 0, 0)
  const day = new Date(d); day.setHours(0, 0, 0, 0)
  const diff = Math.round((day - t) / 86400000)
  const head = diff === 0 ? '오늘' : diff === 1 ? '내일' : diff === 2 ? '모레' : `${d.getMonth() + 1}월 ${d.getDate()}일`
  return `${head} ${d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })}`
}
function hm(ts) { return new Date(ts * 1000).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }) }

// '레슨 완료' 카드: 후기를 남기면 바로, 안 남기면 3일 뒤 '내 레슨'에서 사라져요
// (영수증은 '내 수강 영수증 NFT'에 계속 남고, 거기서도 후기를 남길 수 있어요)
function recentReceipts() {
  const since = Date.now() - 3 * 86400000
  return receiptStore.all().filter((r) => r.at >= since && !reviewStore.forReceipt(r.id))
}

// 수강생이 완료를 누를 때: 영수증 만들고, 채팅에 알리고
function makeReceipt({ id, teacherId, amount, startTs, sig }) {
  const n = receiptStore.all().filter((r) => r.teacherId === teacherId).length + 1
  const r = { id, sig: sig || '', amount, teacherId, startTs, at: Date.now(), n }
  addChatMessage(teacherId, { type: 'completed', from: 'sys', receipt: r })
  return r
}

// 블록체인과 연결되기 전: 화면 데모 (선생님 지갑이면 선생님 입장으로 보여요)
function DemoLessons({ asTeacher, bookings, onChat, onReceipt }) {
  const now = useNow()
  // 출석 기록을 이 기기에 저장해요: 선생님 화면에서 출석하면 수강생 화면에서도 보여요
  const [, redraw] = useState(0)
  const readMap = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {} } catch { return {} } }
  const mark = (k, id) => { try { localStorage.setItem(k, JSON.stringify({ ...readMap(k), [id]: true })) } catch { /* 무시 */ } redraw((x) => x + 1) }
  const checked = readMap('rw-demo-checkin') // 선생님 출석
  const refunded = readMap('rw-demo-refund') // 환불받은 예약
  const setChecked = (id) => mark('rw-demo-checkin', id)
  const [, bump] = useState(0)
  const doneIds = new Set(receiptStore.all().map((r) => r.id))
  // 선생님이 아직 수락하지 않은 예약은 '내 레슨'에 안 보여요 (채팅방의 예약 요청 카드에서 확인)
  const list = [...bookings].filter((b) => !doneIds.has(b.id) && !refunded[b.id] && !['waiting', 'declined', 'cancelled', 'expired'].includes(getBookingStatus(b.id))).sort((a, b) => new Date(a.start) - new Date(b.start))
  const completed = asTeacher ? [] : recentReceipts()
  const cards = [
    ...completed.map((r) => <CompletedCard key={`done-${r.id}`} receipt={r} onChat={onChat} />),
    ...list.map((b, i) => {
      const startTs = Math.floor(new Date(b.start).getTime() / 1000)
      const inWindow = now >= startTs - CHECK_IN_WINDOW && now <= startTs + CHECK_IN_WINDOW
      const reqNow = getBookingStatus(b.id)
      const blocked = reqNow === 'waiting' || reqNow === 'declined' // 선생님이 수락해야 입장할 수 있어요
      const canCheckIn = asTeacher && !blocked && !checked[b.id] && inWindow
      const missed = !checked[b.id] && now > startTs + CHECK_IN_WINDOW // 선생님 노쇼 → 환불 가능
      const endTs = startTs + (b.minutes || 60) * 60 // 레슨이 끝나는 시각
      const req = getBookingStatus(b.id)
      const reqText = req === 'waiting' ? ' · 선생님 수락 대기' : req === 'declined' ? ' · 거절됨(환불 가능)' : ''
      const status = asTeacher
        ? `선생님 · 수강생 ${shortAddress(b.student || demoStudentWallet())} · 받을 레슨비 $${(b.amount * 0.9).toFixed(2)}${checked[b.id] ? ' · 출석 ✓' : ''}${reqText}`
        : `예약금 $${Number.isInteger(b.amount) ? b.amount : b.amount.toFixed(2)} 보관 중${checked[b.id] ? ' · 선생님 출석 ✓' : ''}${reqText}`
      const onEnter = asTeacher
        ? (canCheckIn ? () => setChecked(b.id) : undefined)
        : undefined // 수강생은 입장만 (출석 서명 없음)
      function complete() {
        const r = makeReceipt({ id: b.id, teacherId: b.teacher.id, amount: b.amount, startTs })
        onReceipt?.(r)
        bump((x) => x + 1)
      }
      return (
        <LessonCard key={b.id} id={b.id} teacher={b.teacher} startTs={startTs} now={now} first={i === 0 && completed.length === 0} onChat={onChat} status={status} mode={b.mode} onEnter={onEnter} waiting={blocked && reqNow} who={asTeacher ? (studentSummary(getMyStudent())?.name || `수강생 ${shortAddress(b.student || demoStudentWallet())}`) : null}>
          {asTeacher && checked[b.id] && <p className="ml-hint">✓ 출석 기록됨 · 레슨이 끝나고 수강생이 완료를 누르면 ${(b.amount * 0.9).toFixed(2)}가 바로 들어와요</p>}
          {blocked && <p className="ml-hint">{asTeacher ? (reqNow === 'declined' ? '거절한 예약이에요' : '채팅에서 예약 요청을 수락하면 레슨 입장 버튼이 생겨요') : (reqNow === 'declined' ? '선생님이 거절했어요 · 예약금은 돌려받을 수 있어요' : '선생님이 채팅에서 수락하면 레슨 입장 버튼이 생겨요')}</p>}
          {asTeacher && !blocked && !checked[b.id] && <p className="ml-hint">{b.mode === 'inperson' ? '대면 레슨은 만나서 이 카드의 출석 버튼을 눌러 주세요' : '레슨 입장을 누르면 자동으로 출석돼요 (시작 15분 전~15분 후)'}</p>}
          {asTeacher && b.mode === 'inperson' && canCheckIn && <button className="ml-action" onClick={() => setChecked(b.id)}>도착했어요 (출석)</button>}

          {!asTeacher && checked[b.id] && now >= endTs && <button className="ml-action" onClick={complete}>레슨 완료하고 NFT 받기</button>}
          {!asTeacher && checked[b.id] && now < endTs && <p className="ml-hint">✓ 선생님 출석 · 레슨이 끝나는 {hm(endTs)}부터 '레슨 완료하고 NFT 받기'를 누를 수 있어요</p>}
          {!asTeacher && missed && <button className="ml-ghost" onClick={() => mark('rw-demo-refund', b.id)}>선생님이 출석하지 않았어요 · 예약금 환불받기</button>}
          {!asTeacher && !blocked && !checked[b.id] && !missed && <p className="ml-hint">선생님이 레슨에 입장하면 출석이 기록돼요</p>}
        </LessonCard>
      )
    }),
  ]
  return <Section count={cards.length}>{cards}</Section>
}

// 블록체인과 연결된 뒤: 실제 보관함
function ChainLessons({ asTeacher, refreshKey, onReceipt, onChat }) {
  const { connection } = useConnection()
  const { publicKey, sendTransaction } = useWallet()
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(false)
  const [busyKey, setBusyKey] = useState(null)
  useEffect(() => { window.__rwLessonBusy = !!busyKey }, [busyKey])
  const [message, setMessage] = useState(null)
  const now = useNow()
  const [reqOpen, setReqOpen] = useState(false)
  const [reqIdx, setReqIdx] = useState(0)
  const [, setTick] = useState(0)
  useEffect(() => { const f = () => setTick((n) => n + 1); window.addEventListener('rw-chat', f); return () => window.removeEventListener('rw-chat', f) }, [])

  const load = useCallback(async () => {
    if (!publicKey) return
    setLoading(true)
    try { setList(await fetchMyBookings(connection, publicKey)) } catch { setMessage({ type: 'error', text: '예약을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' }) }
    setLoading(false)
  }, [connection, publicKey])

  useEffect(() => { load() }, [load, refreshKey])

  async function run(b, label, buildTx, afterSuccess) {
    setBusyKey(b.pubkey.toBase58())
    setMessage({ type: 'info', text: label.includes('출석') ? "선생님 출석을 체크하고 있어요. Phantom 창에서 '확인'을 누르면 오늘 레슨 출석이 블록체인에 기록돼요." : `'${label}' 거래를 준비했어요. Phantom 창에서 '확인'을 눌러 주세요.` })
    try {
      const tx = await buildTx()
      const sig = await sendTransaction(tx, connection)
      await connection.confirmTransaction(sig, 'confirmed')
      setMessage({ type: 'ok', text: label.endsWith('완료') ? `${label} · 영수증 NFT 발행` : `${label} 완료`, sig })
      afterSuccess?.(sig)
      await load()
    } catch (e) {
      setMessage({ type: 'error', text: `${label} 실패: ${friendlyError(e)}` })
    }
    setBusyKey(null)
  }

  if (!publicKey) return <><div className="ml-head"><h4>내 레슨</h4></div><p className="ml-empty">지갑을 연결하면 내 레슨이 보여요</p></>
  if (loading && list.length === 0) return <><div className="ml-head"><h4>내 레슨</h4></div><p className="ml-empty">불러오는 중…</p></>

  // 선생님이 아직 수락하지 않은 예약은 '내 레슨'에 안 보여요 (채팅방의 예약 요청 카드에서 확인)
  const doneIds = new Set(receiptStore.all().map((r) => r.id)) // 이미 완료해서 영수증을 받은 레슨은 빼요
  // 지금 고른 역할(수강생/선생님)에 맞는 예약만 보여요: 선생님 화면에서 수강생 지갑의 예약·환불 버튼이 보이지 않게
  const sorted = [...list].filter((b) => { if (asTeacher ? !b.teacher.equals(publicKey) : !b.student.equals(publicKey)) return false; if (doneIds.has(b.pubkey.toBase58())) return false; const st = getBookingStatus(b.pubkey.toBase58()); const noReply = st === 'waiting' && b.student.equals(publicKey) && now > b.startTs + CHECK_IN_WINDOW; return noReply || !['waiting', 'declined', 'cancelled', 'expired'].includes(st) }).sort((a, b) => a.startTs - b.startTs)

  // 선생님: 아직 수락하지 않은 예약 요청 (내 레슨 아래에 따로 모아 보여 줘요)
  const requests = asTeacher ? list.filter((b) => {
    if (!b.teacher.equals(publicKey)) return false
    const hit = findPendingRequest(b.pubkey.toBase58())
    return hit && (hit.msg.status || 'waiting') === 'waiting' && !requestExpired(hit.msg) && now <= b.startTs + CHECK_IN_WINDOW
  }).sort((a, z) => a.startTs - z.startTs) : []
  const reqNote = requests.length ? ` 그리고 아직 수락하지 않은 예약 요청이 ${requests.length}건 있어(${requests.map((b) => `${new Date(b.startTs * 1000).getMonth() + 1}/${new Date(b.startTs * 1000).getDate()} ${hm(b.startTs)}`).join(', ')}). 마이페이지 '내 레슨' 아래의 '예약 요청'을 눌러 수락하거나 거절할 수 있다고도 알려 줘.` : ''
  async function decline(b) {
    const key = b.pubkey.toBase58()
    setBusyKey(key); setMessage(null)
    try {
      const tx = await buildDecline({ booking: b.pubkey, teacher: publicKey, student: b.student })
      const sig = await sendTransaction(tx, connection)
      await connection.confirmTransaction(sig, 'confirmed')
      setRequestStatus(key, false, sig)
      setMessage({ type: 'ok', text: '예약을 거절하고 예약금을 돌려줬어요', sig })
      await load()
    } catch (e) {
      setMessage({ type: 'error', text: /reject/i.test(String(e?.message || e)) ? '거절을 취소했어요. 예약 요청은 그대로 남아 있어요.' : `거절하지 못했어요: ${friendlyError(e)}` })
    }
    setBusyKey(null)
  }
  function accept(b) {
    if (setRequestStatus(b.pubkey.toBase58(), true)) setMessage({ type: 'ok', text: '예약을 수락했어요 · 내 레슨에 추가됐어요' })
  }

  return (
    <>
      {message && (
        <div className={`toast ${message.type}`}>
          {message.text}
          {message.sig && <> · <a href={explorerTx(message.sig)} target="_blank" rel="noreferrer">블록체인에서 확인</a></>}
        </div>
      )}
      <Section count={sorted.length + (asTeacher ? 0 : recentReceipts().length)} waiting={list.filter((b) => (asTeacher ? b.teacher.equals(publicKey) : b.student.equals(publicKey)) && getBookingStatus(b.pubkey.toBase58()) === 'waiting' && now <= b.startTs + CHECK_IN_WINDOW).length} asTeacher={asTeacher}>
        {!asTeacher && recentReceipts().map((r) => <CompletedCard key={`done-${r.id}`} receipt={r} onChat={onChat} />)}
        {sorted.map((b, i) => {
          const key = b.pubkey.toBase58()
          const meta = bookingMeta.get(key) || {}
          const teacher = TEACHERS.find((t) => t.id === meta.teacherId)
          const amount = fromUnits(b.amount)
          const iAmStudent = b.student.equals(publicKey)
          const iAmTeacher = b.teacher.equals(publicKey)
          const inWindow = now >= b.startTs - CHECK_IN_WINDOW && now <= b.startTs + CHECK_IN_WINDOW
          const req0 = getBookingStatus(key)
          const blocked = req0 === 'waiting' || req0 === 'declined' // 선생님이 수락해야 입장할 수 있어요
          const canCheckIn = iAmTeacher && !blocked && !b.checkedIn && inWindow
          const lessonEnd = b.startTs + (meta.minutes || 60) * 60 // 레슨이 끝나는 시각
          const ended = now >= lessonEnd
          const canComplete = iAmStudent && b.checkedIn && ended
          const canClaim = iAmTeacher && b.checkedIn && now >= b.startTs + CLAIM_AFTER
          const canRefund = iAmStudent && ((now <= b.startTs - CANCEL_DEADLINE) || (!b.checkedIn && now > b.startTs + CHECK_IN_WINDOW))
          const busy = busyKey === key
          const who = iAmStudent ? '수강생' : '선생님'
          const req = getBookingStatus(key)
          const status = `예약금 $${Number.isInteger(amount) ? amount : amount.toFixed(2)} 보관 중${b.checkedIn ? ' · 선생님 출석 ✓' : (!blocked && now > b.startTs + CHECK_IN_WINDOW ? ' · 선생님 미출석' : '')}${req === 'waiting' ? ' · 선생님 수락 대기' : req === 'declined' ? ' · 거절됨(환불 가능)' : ''}`

          const receipt = (sig) => onReceipt(makeReceipt({ id: key, sig, amount, teacherId: meta.teacherId, startTs: b.startTs }))

          return (
            <LessonCard key={key} id={key} teacher={teacher} startTs={b.startTs} now={now} first={i === 0} onChat={onChat} status={status} mode={meta.mode} waiting={blocked && req0} asTeacher={iAmTeacher} aiNote={reqNote} missed={!blocked && !b.checkedIn && now > b.startTs + CHECK_IN_WINDOW} ended={ended && b.checkedIn} who={iAmTeacher ? `수강생 ${shortAddress(b.student.toBase58())}` : undefined}
              onEnter={busy ? undefined
                : canCheckIn ? () => run(b, '레슨 입장 · 출석', () => buildCheckIn({ booking: b.pubkey, teacher: publicKey }))
                : undefined}>
              {canCheckIn && meta.mode === 'inperson' && <button className="ml-action" disabled={busy} onClick={() => run(b, '출석', () => buildCheckIn({ booking: b.pubkey, teacher: publicKey }))}>도착했어요 (출석)</button>}
              {canComplete && <button className="ml-action" disabled={busy} onClick={() => run(b, '레슨 완료', async () => {
                const info = receiptNftInfo({ teacher, n: (receiptStore.all().filter((r) => r.teacherId === meta.teacherId).length + 1), startTs: b.startTs })
                return (await buildComplete({ booking: b.pubkey, student: publicKey, teacher: b.teacher, ...info })).tx
              }, receipt)}>레슨 완료하고 NFT 받기</button>}
              {canClaim && <button className="ml-action" disabled={busy} onClick={() => run(b, '레슨비 받기', () => buildSettle({ name: 'claim_after_timeout', booking: b.pubkey, caller: publicKey, student: b.student, teacher: b.teacher }))}>레슨비 받기 (24시간 경과)</button>}
              {canRefund && <button className="ml-ghost" disabled={busy} onClick={() => run(b, '환불', () => buildRefund({ booking: b.pubkey, student: publicKey }))}>{(b.checkedIn || now <= b.startTs - CANCEL_DEADLINE) ? '예약 취소 · 전액 환불 (레슨 24시간 전까지)' : req0 === 'waiting' ? '선생님이 응답하지 않았어요 · 예약금 돌려받기' : '선생님이 오지 않았어요 · 전액 환불'}</button>}
              {iAmTeacher && teacher && amount + 0.001 < teacher.price && <p className="ml-hint">⚠️ 예약금(${amount.toFixed(2)})이 레슨비(${teacher.price})보다 적어요 · 확인 후 거절할 수 있어요</p>}
              {blocked && !(req0 === 'waiting' && canRefund) && <p className="ml-hint">{iAmTeacher ? (req0 === 'declined' ? '거절한 예약이에요' : '채팅에서 예약 요청을 수락하면 레슨 입장 버튼이 생겨요') : (req0 === 'declined' ? '선생님이 거절했어요 · 아래에서 예약금을 돌려받을 수 있어요' : '선생님이 채팅에서 수락하면 레슨 입장 버튼이 생겨요')}</p>}
              {iAmTeacher && !blocked && !b.checkedIn && now <= b.startTs + CHECK_IN_WINDOW && <p className="ml-hint">{meta.mode === 'inperson' ? '대면 레슨은 만나서 출석 버튼을 눌러 주세요 (시작 15분 전~15분 후)' : '레슨 입장을 누르면 자동으로 출석돼요 (시작 15분 전~15분 후)'}</p>}
              {iAmTeacher && !blocked && !b.checkedIn && now > b.startTs + CHECK_IN_WINDOW && <p className="ml-hint ml-hint-ic"><span>⚠️</span><span>출석 시간(시작 15분 후까지)이 지나 출석하지 못했어요<br />수강생이 예약금을 돌려받으면 이 카드는 사라져요</span></p>}
              {iAmStudent && !blocked && !b.checkedIn && !canRefund && <p className="ml-hint">선생님이 레슨에 입장하면 출석이 기록돼요</p>}
              {iAmStudent && b.checkedIn && !ended && <p className="ml-hint">✓ 선생님 출석 · 레슨이 끝나는 {hm(lessonEnd)}부터 '레슨 완료하고 NFT 받기'를 누를 수 있어요</p>}
            </LessonCard>
          )
        })}
      </Section>
      {requests.length > 0 && (
        <>
          <button className="ml-reqrow" onClick={() => setReqOpen((v) => !v)} aria-expanded={reqOpen}>
            <span className="ml-reqrow-ic">⏳</span>
            <b>예약 요청 {requests.length}건</b>
            <i className={reqOpen ? 'open' : ''}>›</i>
          </button>
          {reqOpen && <div className={`ml-rail ml-reqrail ${requests.length > 1 ? 'multi' : ''}`} onScroll={(e) => { const el = e.currentTarget; const w = el.firstChild ? el.firstChild.getBoundingClientRect().width + 10 : 1; setReqIdx(Math.min(requests.length - 1, Math.round(el.scrollLeft / w))) }}>
          {requests.map((b) => {
            const key = b.pubkey.toBase58()
            const meta = bookingMeta.get(key) || {}
            const teacher = TEACHERS.find((t) => t.id === meta.teacherId)
            const hit = findPendingRequest(key)
            const amount = fromUnits(b.amount)
            const deadline = Math.min((hit?.msg.at || 0) + 48 * 3600 * 1000, b.startTs * 1000)
            const busy = busyKey === key
            return (
              <section key={`req-${key}`} className="ml-card ml-req">
                <div className="ml-top"><span>예약 요청 · 수락 대기</span><span className="ml-top-right"><em>{dday(b.startTs)}</em></span></div>
                <h3>{bigDate(b.startTs)}</h3>
                <p className="ml-meta"><b>{shortAddress(b.student.toBase58())}</b> 님의 {teacher ? `${teacher.instrument} ` : ''}{meta.mode === 'inperson' ? '대면' : '화상'} 레슨 요청</p>
                <p className="ml-status"><span className="ml-due">{dueLabel(deadline)}</span>까지 응답해 주세요</p>
                {teacher && amount + 0.001 < teacher.price && <p className="ml-hint">⚠️ 예약금(${amount.toFixed(2)})이 레슨비(${teacher.price})보다 적어요 · 확인 후 거절할 수 있어요</p>}
                <div className="ml-btns">
                  <button disabled={busy} onClick={() => decline(b)}>{busy ? '처리 중…' : '거절'}</button>
                  <button className="ml-dark ml-accept" disabled={busy} onClick={() => accept(b)}>수락</button>
                </div>
                <button className="ml-link" onClick={() => teacher && onChat?.(teacher.id)}>채팅에서 보기 ›</button>
              </section>
            )
          })}
          </div>}
          {reqOpen && requests.length > 1 && <div className="ml-dots">{requests.map((b, i) => <i key={i} className={i === Math.min(reqIdx, requests.length - 1) ? 'on' : ''} />)}</div>}
        </>
      )}
    </>
  )
}
