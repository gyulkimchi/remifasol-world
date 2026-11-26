import { useEffect, useMemo, useState } from 'react'
import { COUNTRIES, TEACHERS } from './teachers.js'
import BookingSheet from './BookingSheet.jsx'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import WalletSheet from './WalletSheet.jsx'
import { getSolBalance, shortAddress } from './wallet.js'
import PlayTab from './PlayTab.jsx'
import LessonsTab from './Lessons.jsx'
import MyTeachersTab from './Receipts.jsx'
import { ESCROW_READY } from './config.js'
import { buildCreateBooking, toUnits } from './escrow.js'
import { bookingMeta, receiptStore } from './store.js'
import { PublicKey } from '@solana/web3.js'

const TABS = [
  { id: 'find', label: '찾기' },
  { id: 'play', label: '연주' },
  { id: 'lessons', label: '내 레슨' },
  { id: 'receipts', label: '나의 선생님' },
]

export default function App() {
  const [tab, setTab] = useState('find')
  const { connection } = useConnection()
  const { publicKey, connected, disconnect, sendTransaction } = useWallet()
  const [walletOpen, setWalletOpen] = useState(false)
  const [balance, setBalance] = useState(null)
  const [bookingTeacher, setBookingTeacher] = useState(null)
  const [bookings, setBookings] = useState([])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [receipts, setReceipts] = useState(() => receiptStore.all())
  const address = publicKey ? publicKey.toString() : null

  useEffect(() => {
    if (!publicKey) { setBalance(null); return }
    let alive = true
    getSolBalance(connection, publicKey).then((b) => alive && setBalance(b)).catch(() => alive && setBalance(null))
    return () => { alive = false }
  }, [connection, publicKey])

  async function onBook(b) {
    if (!ESCROW_READY) {
      setBookings((prev) => [b, ...prev])
      setBookingTeacher(null)
      setTab('lessons')
      return
    }
    setBusy(true); setNotice(null)
    try {
      const bookingId = Date.now()
      const { tx, booking } = await buildCreateBooking({
        student: publicKey,
        teacher: new PublicKey(b.teacher.wallet),
        bookingId,
        amountUnits: toUnits(b.amount),
        startTs: Math.floor(new Date(b.start).getTime() / 1000),
      })
      const sig = await sendTransaction(tx, connection)
      await connection.confirmTransaction(sig, 'confirmed')
      bookingMeta.set(booking.toBase58(), { teacherId: b.teacher.id, teacherLocal: b.teacherLocal })
      setBookingTeacher(null)
      setTab('lessons')
      setRefreshKey((k) => k + 1)
    } catch (e) {
      setNotice(`예약 실패: ${e?.message || e}`)
    }
    setBusy(false)
  }

  function onReceipt(r) {
    setReceipts(receiptStore.add(r))
  }

  function onWalletClick() {
    if (connected) disconnect()
    else setWalletOpen(true)
  }

  return (
    <div className="phone">
      <header className="top">
        <h1>{TABS.find((t) => t.id === tab).label}</h1>
        <button className="wallet-btn" onClick={onWalletClick}>
          {address ? `${shortAddress(address)} · ${balance === null ? '…' : balance.toFixed(2)} SOL` : '지갑 연결'}
        </button>
      </header>
      {address && <div className="net-badge">테스트 네트워크(devnet)에 연결됨</div>}
      {notice && <div className="error">{notice}</div>}

      <main className="content">
        {tab === 'find' && <FindTab onPick={setBookingTeacher} />}
        {tab === 'lessons' && <LessonsTab demoBookings={bookings} refreshKey={refreshKey} onReceipt={onReceipt} />}
        {tab === 'play' && <PlayTab onPick={setBookingTeacher} />}
        {tab === 'receipts' && <MyTeachersTab receipts={receipts} />}
      </main>

      {bookingTeacher && (
        <BookingSheet
          teacher={bookingTeacher}
          walletConnected={!!address}
          onConnectWallet={() => setWalletOpen(true)}
          busy={busy}
          onClose={() => setBookingTeacher(null)}
          onBook={onBook}
        />
      )}

      {walletOpen && <WalletSheet onClose={() => setWalletOpen(false)} />}

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>
    </div>
  )
}

function FindTab({ onPick }) {
  const [country, setCountry] = useState('인도')
  const [city, setCity] = useState('바라나시')
  const [instrument, setInstrument] = useState('전체')

  const inCountry = TEACHERS.filter((t) => t.country === country)
  const instruments = ['전체', ...new Set(inCountry.map((t) => t.instrument))]
  const list = useMemo(() => inCountry.filter((t) =>
    (city === '전체' || t.city === city) && (instrument === '전체' || t.instrument === instrument)
  ), [country, city, instrument])

  function changeCountry(c) { setCountry(c); setCity('전체'); setInstrument('전체') }

  return (
    <>
      <div className="pickers">
        <label className="picker wide">
          <span>나라</span>
          <select value={country} onChange={(e) => changeCountry(e.target.value)}>
            {Object.keys(COUNTRIES).map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="picker">
          <span>악기</span>
          <select value={instrument} onChange={(e) => setInstrument(e.target.value)}>
            {instruments.map((i) => <option key={i}>{i}</option>)}
          </select>
        </label>
      </div>

      <div className="city-tabs">
        {COUNTRIES[country].map((c) => (
          <button key={c} className={city === c ? 'on' : ''} onClick={() => setCity(c)}>{c}</button>
        ))}
      </div>

      <div className="list-title">
        <span>{city === '전체' ? country : city}의 선생님</span>
        <em>{list.length}명</em>
      </div>

      <div className="cards">
        {list.map((t) => <TeacherCard key={t.id} t={t} onPick={onPick} />)}
        {list.length === 0 && <p className="empty">조건에 맞는 선생님이 아직 없어요</p>}
      </div>
      <p className="note">선생님과 숫자는 모두 데모용 가상 데이터예요</p>
    </>
  )
}

function TeacherCard({ t, onPick }) {
  return (
    <article className="card">
      <div className="banner" style={{ background: t.banner }}>
        <span className="chip">{t.country} · {t.city}</span>
      </div>
      <div className="card-body">
        <div className="avatar">{t.name[0]}</div>
        <h3>{t.name} 선생님</h3>
        <p className="intro">{t.intro}</p>
        <div className="cells">
          <div>{t.instrument}</div>
          <div>{t.lang} 레슨</div>
        </div>
        <div className="divider" />
        <div className="price-row">
          <div><strong>${t.price}</strong><span> / 1회 30분</span></div>
          <div className="offer">영수증 기준 {t.lessons}회 레슨</div>
        </div>
        <button className="primary" onClick={() => onPick(t)}>이 선생님에게 배우기</button>
      </div>
    </article>
  )
}

function ComingSoon({ label }) {
  return <p className="empty">{label} 화면은 다음 단계에서 만들어요</p>
}
