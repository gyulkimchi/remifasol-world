import { useEffect, useMemo, useRef, useState } from 'react'
import { TEACHERS, tzOf, getMyTeacher, saveMyTeacher, removeMyTeacher, modeLabel } from './teachers.js'
import ProfileEdit from './ProfileEdit.jsx'
import AccountPage from './AccountPage.jsx'
import BookingSheet from './BookingSheet.jsx'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import WalletSheet from './WalletSheet.jsx'
import AiSheet from './AiSheet.jsx'
import TabIcon from './TabIcon.jsx'
import PlaceSheet from './PlaceSheet.jsx'
import InstrumentSheet, { groupsFor, iconFor } from './InstrumentSheet.jsx'
import { getSolBalance, shortAddress, DEMO_TEACHER_WALLET, getRole, setRoleStore, demoTeacherWallet, setDemoTeacherWallet, DEMO_STUDENT_WALLET, setDemoStudentWallet, demoStudentWallet } from './wallet.js'
import PlayTab from './PlayTab.jsx'
import AgentTab from './AgentTab.jsx'
import { soon } from './soon.js'
import './ai.css'
import LessonsTab from './Lessons.jsx'
import ChatTab, { addChatMessage } from './ChatTab.jsx'
import { getMyStudent } from './StudentProfile.jsx'
import { useSnsName } from './sns.js'
import MyPage from './MyPage.jsx'
import TeacherProfile from './TeacherProfile.jsx'
import { ESCROW_READY, PROGRAM_ID } from './config.js'
import { slotDays, slotsFor } from './availability.js'
import { buildCreateBooking, friendlyError, toUnits } from './escrow.js'
import { bookingMeta, receiptStore } from './store.js'
import { PublicKey } from '@solana/web3.js'

const TABS = [
  { id: 'find', label: '찾기' },
  { id: 'play', label: '연주' },
  { id: 'ai', label: 'AI' },
  { id: 'chat', label: '채팅' },
  { id: 'my', label: '마이페이지' },
]

export default function App() {
  // 지금 보던 탭은 (계정 전환으로) 화면이 새로고침돼도 그대로 유지해요
  const [tab, setTabState] = useState(() => { try { const t = sessionStorage.getItem('rw-tab'); return ['find', 'play', 'ai', 'chat', 'my'].includes(t) ? t : 'find' } catch { return 'find' } })
  const setTab = (t) => { setTabState(t); try { sessionStorage.setItem('rw-tab', t) } catch { /* 무시 */ } }
  // 어디서든 AI 버튼을 누르면 AI 탭으로 가서 바로 물어봐요
  const [aiAsk, setAiAsk] = useState(null)
  const [aiSheet, setAiSheet] = useState(null)
  useEffect(() => {
    const on = (e) => { const d = e.detail || {}; setAiSheet({ text: String(d.text || d || ''), label: d.label, id: Date.now() }) }
    window.addEventListener('rw-ask-ai', on); return () => window.removeEventListener('rw-ask-ai', on)
  }, [])
  const { connection } = useConnection()
  const { publicKey, disconnect, sendTransaction, signAllTransactions } = useWallet()
  const [walletOpen, setWalletOpen] = useState(false)
  const [role, setRoleState] = useState(getRole)
  const setRole = (r) => { setRoleState(r); setRoleStore(r) }
  const [balance, setBalance] = useState(null)
  const [bookingTeacher, setBookingTeacher] = useState(null)
  const [profileTeacher, setProfileTeacher] = useState(null)
  const [profileTab, setProfileTab] = useState(null)
  const [chatWith, setChatWith] = useState(null)
  const [editOpen, setEditOpen] = useState(false)
  const [accOpen, setAccOpen] = useState(false)
  const [bookingPreset, setBookingPreset] = useState(null)
  const [, setBookingFromChat] = useState(false)
  const [myTeacher, setMyTeacher] = useState(getMyTeacher)
  const [bookings, setBookings] = useState(previewBookings)
  const [busy, setBusy] = useState(false)
  useEffect(() => { window.__rwAppBusy = busy }, [busy])
  const [notice, setNotice] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [receipts, setReceipts] = useState(() => receiptStore.all())
  const address = publicKey ? publicKey.toString() : null
  // Phantom에서 계정을 바꾸면 새로고침 없이 따라가요
  const addrRef = useRef(address)
  addrRef.current = address
  useEffect(() => {
    const provider = window.phantom?.solana
    if (!provider?.on) return
    // 결제·승인이 진행 중이거나, 창(시트)이 열려 있거나, 글자를 입력 중이면 자동 새로고침을 잠깐 미뤄요
    const holdOff = () => {
      if (window.__rwAppBusy || window.__rwLessonBusy || window.__rwChatBusy) return true
      if (document.querySelector('.sheet-backdrop')) return true
      const el = document.activeElement
      return !!(el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && el.value)
    }
    const onChange = async (pk) => {
      // 바꾼 계정이 아직 이 사이트에 연결되지 않았으면 Phantom 연결 창을 띄워요 (승인은 사용자가 해요)
      try { if (!pk) await provider.connect() } catch { return }
      // 화면이 1.5초 안에 새 계정을 따라오지 못하면 한 번 자동으로 새로고침해요
      setTimeout(() => { const now = provider.publicKey?.toString(); if (now && addrRef.current && now !== addrRef.current && !holdOff()) location.reload() }, 1500)
    }
    provider.on('accountChanged', onChange)
    // Phantom이 계정 변경 신호를 보내 주지 않을 때가 있어서, 2초마다 지금 고른 계정을 조용히 물어봐요 (창은 뜨지 않아요)
    let busyCheck = false
    const check = async () => {
      if (busyCheck || document.hidden || !addrRef.current || holdOff()) return
      busyCheck = true
      try {
        const r = await provider.connect({ onlyIfTrusted: true })
        const now = r?.publicKey?.toString()
        if (now && addrRef.current && now !== addrRef.current) {
          // 같은 계정으로 이미 한 번 새로고침했는데도 안 바뀌면 되풀이하지 않아요
          let tried = null
          try { tried = sessionStorage.getItem('rw-follow') } catch { /* 무시 */ }
          if (tried !== `${addrRef.current}>${now}`) {
            try { sessionStorage.setItem('rw-follow', `${addrRef.current}>${now}`) } catch { /* 무시 */ }
            location.reload()
          }
        }
      } catch { /* 바꾼 계정이 이 사이트에 연결돼 있지 않으면 여기로 와요 → '다시 연결' 버튼으로 연결 */ }
      busyCheck = false
    }
    const timer = setInterval(check, 2000)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(timer); window.removeEventListener('focus', check)
      try { (provider.off || provider.removeListener)?.call(provider, 'accountChanged', onChange) } catch { /* 무시 */ }
    }
  }, [])
  // Phantom에서 고른 계정으로 다시 연결 (자동으로 따라오지 못했을 때 누르는 버튼)
  async function reconnect() {
    const provider = window.phantom?.solana
    try {
      if (provider?.disconnect) await provider.disconnect()
      else await disconnect()
      if (provider?.connect) await provider.connect() // Phantom 연결 창이 뜨면 승인은 사용자가 해요
    } catch { /* 취소하면 그대로 둬요 */ }
    location.reload()
  }
  // 지갑이 바뀌면 화면 역할도 그 지갑에 맞춰요 (선생님 지갑 → 선생님 화면, 수강생 지갑 → 수강생 화면)
  useEffect(() => {
    if (!address) return
    let last = null
    try { last = sessionStorage.getItem('rw-last-addr'); sessionStorage.setItem('rw-last-addr', address) } catch { /* 무시 */ }
    if (last === address) return // 같은 지갑으로 새로고침한 경우엔 직접 고른 화면을 그대로 둬요
    if (address === demoTeacherWallet()) setRole('teacher')
    else if (address === demoStudentWallet()) setRole('student')
  }, [address]) // eslint-disable-line react-hooks/exhaustive-deps
  // 미리보기: ?as=teacher 또는 ?as=student 를 붙이면 지갑이 연결된 것처럼 화면만 보여줘요 (실제 거래는 안 돼요)
  const preview = new URLSearchParams(location.search).get('as')
  const previewOn = !address && (preview === 'teacher' || preview === 'student')
  const shownAddress = address || (previewOn ? (preview === 'teacher' ? DEMO_TEACHER_WALLET : DEMO_STUDENT_WALLET) : null)
  const shownRole = previewOn ? preview : role
  const shownBalance = previewOn ? 1.25 : balance
  // 수강생으로 연결한 지갑을 기억해 두면, 선생님 화면에서 그 수강생 주소가 보여요
  useEffect(() => { if (shownAddress && shownRole === 'student' && String(shownAddress) !== demoTeacherWallet()) setDemoStudentWallet(String(shownAddress)) }, [shownAddress, shownRole])
  const snsName = useSnsName(shownAddress)
  const pendingTeacher = useRef(false)
  useEffect(() => { if (address && pendingTeacher.current) { setDemoTeacherWallet(address); pendingTeacher.current = false } }, [address])

  useEffect(() => {
    if (!publicKey) { setBalance(null); return }
    let alive = true
    getSolBalance(connection, publicKey).then((b) => alive && setBalance(b)).catch(() => alive && setBalance(null))
    return () => { alive = false }
  }, [connection, publicKey])

  // 예약을 채팅에 남겨요: 선생님 제안 시간이면 바로 '확정', 수강생 요청이면 '수락 대기'
  function postBookingToChat(b, bookingId, sig, batch) {
    const base = { start: b.start, mode: b.mode || 'video', amount: b.amount, sig, bookingId, studentProfile: getMyStudent(), ...(batch ? { batch } : {}) }
    if (b.kind === 'request') {
      addChatMessage(b.teacher.id, { type: 'pending', from: 'me', status: 'waiting', note: b.note, ...base })
    } else {
      addChatMessage(b.teacher.id, { type: 'confirmed', from: 'sys', ...base })
    }
  }

  function afterBooked() {
    setBookingTeacher(null); setBookingPreset(null); setProfileTeacher(null)
    setBookingFromChat(false)
    setTab('chat')
  }

  // 예약 결제: 한 건 또는 여러 건(여러 주). 여러 건이면 Phantom 승인 창이 한 번만 떠요
  async function onBook(input) {
    const list = Array.isArray(input) ? input : [input]
    const b = list[0]
    setChatWith(b.teacher.id)
    if (!ESCROW_READY) {
      setBookings((prev) => [...list.map((x) => ({ ...x, student: shownAddress ? String(shownAddress) : null })), ...prev])
      const batch = list.length > 1 ? `b${Date.now()}` : null
      list.forEach((x) => postBookingToChat(x, x.id, undefined, batch))
      afterBooked()
      return { ok: true }
    }
    let teacherWallet = b.teacher.mine ? b.teacher.wallet : demoTeacherWallet()
    // 저장된 '데모 선생님 지갑'이 지금 수강생 지갑으로 잘못 바뀌어 있으면 원래 선생님 지갑(계정 2)으로 되돌려요
    if (!b.teacher.mine && publicKey && teacherWallet === publicKey.toBase58() && teacherWallet !== DEMO_TEACHER_WALLET) {
      teacherWallet = DEMO_TEACHER_WALLET
      setDemoTeacherWallet(DEMO_TEACHER_WALLET)
    }
    if (publicKey && teacherWallet === publicKey.toBase58()) {
      const msg = '지금 선생님 지갑(Phantom 계정 2)으로 연결돼 있어요. Phantom에서 수강생 지갑(계정 1)으로 바꾼 뒤 다시 눌러 주세요'
      // 위쪽 분홍 안내(role-warn)가 이미 같은 내용을 보여 주고 있으면 한 번 더 띄우지 않아요
      if (!(role === 'student' && address === demoTeacherWallet())) setNotice(msg)
      return { ok: false, error: msg }
    }
    setBusy(true); setNotice(null)
    const done = []
    try {
      const base = Date.now()
      const batch = list.length > 1 ? `b${base}` : null
      const built = await Promise.all(list.map((x, i) => buildCreateBooking({
        student: publicKey,
        teacher: new PublicKey(teacherWallet),
        bookingId: base + i,
        amountUnits: toUnits(x.amount),
        startTs: Math.floor(new Date(x.start).getTime() / 1000),
      })))
      const record = (i, sig) => {
        const x = list[i], { booking } = built[i]
        bookingMeta.set(booking.toBase58(), { teacherId: x.teacher.id, teacherLocal: x.teacherLocal, mode: x.mode, minutes: x.minutes || 60 })
        postBookingToChat(x, booking.toBase58(), sig, batch)
        done.push(i)
      }
      if (built.length > 1 && signAllTransactions) {
        // 여러 건을 한 번에 서명 → 하나씩 보내기
        const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed')
        built.forEach(({ tx }) => { tx.feePayer = publicKey; tx.recentBlockhash = blockhash })
        const signed = await signAllTransactions(built.map((x) => x.tx))
        for (let i = 0; i < signed.length; i++) {
          const sig = await connection.sendRawTransaction(signed[i].serialize())
          await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, 'confirmed')
          record(i, sig)
        }
      } else {
        for (let i = 0; i < built.length; i++) {
          const sig = await sendTransaction(built[i].tx, connection)
          await connection.confirmTransaction(sig, 'confirmed')
          record(i, sig)
        }
      }
      afterBooked()
      setRefreshKey((k) => k + 1)
      setBusy(false)
      return { ok: true }
    } catch (e) {
      const msg = done.length
        ? `${list.length}건 중 ${done.length}건은 예약됐고, 나머지는 실패했어요: ${friendlyError(e)}`
        : `예약 실패: ${friendlyError(e)}`
      if (done.length) { afterBooked(); setRefreshKey((k) => k + 1) }
      setNotice(msg)
      setBusy(false)
      return { ok: false, error: msg }
    }
  }

  function onReceipt(r) {
    setReceipts(receiptStore.add(r))
  }

  return (
    <div className={`phone ${tab === 'play' ? 'is-play' : ''}`}>
      <header className="top brand">
        {tab === 'my' ? <h1 className="page-title">마이페이지</h1> : tab === 'chat' ? <h1 className="page-title">채팅</h1> : tab === 'ai' ? <h1 className="page-title">AI 도우미</h1> : <span className="wordmark">레 미 파 솔</span>}
        <div className="top-icons">
          <button aria-label="알림" onClick={() => soon('알림은 준비 중이에요')}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>
          </button>
          {tab !== 'my' && (
            <button aria-label="마이페이지" onClick={() => { setTab('my'); setProfileTeacher(null) }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6z" /></svg>
              {address && <i className="online-dot" />}
            </button>
          )}
          <button className={`wallet-pill ${shownAddress ? 'on' : ''}`} onClick={() => (shownAddress ? setAccOpen(true) : setWalletOpen(true))} title={shownAddress ? '내 지갑 보기' : ''}>
            {shownAddress ? <><i className={`role-dot ${shownRole}`} title={shownRole === 'teacher' ? '선생님 지갑' : '수강생 지갑'}>{shownRole === 'teacher' ? '♪' : '수'}</i>{snsName || shortAddress(shownAddress)}</> : '지갑 연결'}
          </button>
        </div>
      </header>
      {address && <div className="net-badge">테스트 네트워크(devnet)에 연결됨</div>}
      {address && role === 'student' && address === demoTeacherWallet() && (
        <div className="role-warn">지금 연결된 지갑({shortAddress(address)})은 <b>선생님 지갑</b>이에요. 수강생으로 예약·완료하려면 Phantom에서 수강생 계정으로 바꾸면 자동으로 바뀌어요. <button className="role-warn-btn" onClick={reconnect}>Phantom 계정으로 다시 연결</button></div>
      )}
      {address && role === 'teacher' && address === demoStudentWallet() && address !== demoTeacherWallet() && (
        <div className="role-warn">지금 연결된 지갑({shortAddress(address)})은 <b>수강생 지갑</b>이에요. 선생님으로 수락·출석하려면 Phantom에서 선생님 계정으로 바꾸면 자동으로 바뀌어요. <button className="role-warn-btn" onClick={reconnect}>Phantom 계정으로 다시 연결</button></div>
      )}
      {notice && <div className="error">{notice}</div>}

      <main className="content">
        {tab === 'find' && <FindTab onPick={setProfileTeacher} receipts={receipts} />}
        {tab === 'chat' && <ChatTab role={shownRole} openId={chatWith} setOpenId={setChatWith} onOpenTeacher={setProfileTeacher} onBookFromChat={(t, preset) => { setBookingPreset(preset); setBookingFromChat(true); setBookingTeacher(t) }} />}
        {tab === 'ai' && <AgentTab role={shownRole} autoAsk={aiAsk} onAutoAsked={() => setAiAsk(null)} onAsk={(t) => { setChatWith(t.id); setTab('chat') }} busy={busy} walletConnected={!!address || (previewOn && !ESCROW_READY)} onConnectWallet={() => setWalletOpen(true)} onPay={onBook} onOpenTeacher={(t, which) => { setProfileTab(which || null); setProfileTeacher(t) }} onBook={(t, preset) => { setBookingPreset(preset); setBookingFromChat(false); setBookingTeacher(t) }} />}
        {tab === 'play' && <PlayTab covered={!!profileTeacher} onOpenTeacher={setProfileTeacher} onAsk={(t) => { setChatWith(t.id); setTab('chat') }} />}
        {tab === 'my' && <MyPage mode={shownRole} setMode={setRole} lessons={<LessonsTab asTeacher={shownRole === 'teacher'} demoBookings={bookings} refreshKey={refreshKey} onReceipt={onReceipt} onChat={(id) => { setChatWith(id); setTab('chat') }} />} address={shownAddress} role={shownRole} balance={shownBalance} receipts={receipts} myTeacher={myTeacher} onOpenAccount={() => setAccOpen(true)} onMyPage={() => (myTeacher ? setProfileTeacher(TEACHERS.find((x) => x.id === 'me')) : setEditOpen(true))} onConnect={() => setWalletOpen(true)} onDisconnect={disconnect} />}
      </main>

      {profileTeacher && <TeacherProfile key={profileTeacher.id + (profileTab || '')} teacher={profileTeacher} initialTab={profileTab} connected={!!shownAddress} onConnect={() => setWalletOpen(true)} onClose={() => { setProfileTeacher(null); setProfileTab(null) }} onBook={setBookingTeacher} onAsk={(t) => { setChatWith(t.id); setTab('chat'); setProfileTeacher(null) }} onEdit={() => setEditOpen(true)} />}
      {accOpen && shownAddress && <AccountPage address={shownAddress} role={shownRole} balance={shownBalance} receipts={receipts} onClose={() => setAccOpen(false)} onDisconnect={disconnect} />}
      {editOpen && shownAddress && <ProfileEdit initial={myTeacher} wallet={shownAddress} onClose={() => setEditOpen(false)} onDelete={() => { removeMyTeacher(); setMyTeacher(null); setEditOpen(false); setProfileTeacher(null) }} onSave={(p) => { saveMyTeacher(p); const me = TEACHERS.find((x) => x.id === 'me'); setMyTeacher(p); setEditOpen(false); setProfileTeacher(me) }} />}

      {bookingTeacher && (
        <BookingSheet
          teacher={bookingTeacher}
          preset={bookingPreset}
          walletConnected={!!address || (previewOn && !ESCROW_READY)}
          onConnectWallet={() => setWalletOpen(true)}
          busy={busy}
          onClose={() => { setBookingTeacher(null); setBookingPreset(null); setBookingFromChat(false) }}
          onBook={onBook}
        />
      )}

      {aiSheet && <AiSheet key={aiSheet.id} ask={aiSheet} walletConnected={!!address} role={shownRole} onClose={() => setAiSheet(null)} />}
      {walletOpen && <WalletSheet role={role} onPickRole={(r) => { setRole(r); pendingTeacher.current = r === 'teacher' }} onClose={() => setWalletOpen(false)} />}

      <nav className={`tabbar ${tab === 'play' && !profileTeacher ? 'dark' : ''}`}>
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); setProfileTeacher(null); setAccOpen(false); if (t.id === 'chat') setChatWith(null) }}>
            <TabIcon id={t.id} on={tab === t.id} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

// 미리보기: 주소 뒤에 ?demo=5 를 붙이면 예약 5개가 있는 화면을 볼 수 있어요 (시연·디자인 확인용)
function previewBookings() {
  const n = Number(new URLSearchParams(location.search).get('demo') || 0)
  const picks = ['ravi', 'seoyeon', 'lucia', 'amadou', 'priya', 'minho', 'arjun']
  return Array.from({ length: Math.min(n, 7) }, (_, i) => {
    const t = TEACHERS.find((x) => x.id === picks[i])
    const d = new Date(); d.setDate(d.getDate() + (i === 0 ? 0 : i * 2 + 1)); d.setHours(i === 0 ? d.getHours() : 19 + (i % 3), i === 0 ? d.getMinutes() + 5 : 0, 0, 0)
    return { id: `demo-${i}`, teacher: t, teacherLocal: '', amount: t.price, start: d.toISOString(), mode: t.id === 'seoyeon' ? 'inperson' : 'video' }
  })
}

const INSTRUMENT_ICON = { 시타르: '🪕', 타블라: '🥁', 사랑기: '🎻', 가야금: '🎼', 판소리: '🎤', '플라멩코 기타': '🎸', 코라: '🪕', '재즈 트럼펫': '🎺', 색소폰: '🎷', '재즈 피아노': '🎹', '블루스 기타': '🎸', 밴조: '🪕' }
function instIcon(x) { return INSTRUMENT_ICON[x] || iconFor(x) }

// 레슨 시작 시간 (내 시간 기준, 1시간 단위) — 0번은 '언제든'
function periodOf(h) { return h < 12 ? '아침' : h < 17 ? '낮' : h < 21 ? '저녁' : '밤' }
const TIME_BANDS = [
  { key: 'all' },
  ...Array.from({ length: 17 }, (_, i) => {
    const h = 7 + i
    const h12 = h > 12 ? h - 12 : h
    return { key: `h${h}`, period: periodOf(h), label: `${h12}시`, from: h, to: h + 1 }
  }),
]

// 그 순간이 어떤 시간대에서 몇 시 몇 분인지
function clockIn(date, tz) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const h = Number(p.find((x) => x.type === 'hour').value)
  const m = Number(p.find((x) => x.type === 'minute').value)
  const dow = new Intl.DateTimeFormat('ko-KR', { timeZone: tz, weekday: 'short' }).format(date)
  return { h, m, dow, text: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` }
}

// 날짜 고르기: 2주 달력, 날짜마다 그 시간에 가능한 선생님 수
function DateSheet({ value, countOf, timeText, onSelect, onClose }) {
  const lead = DAYS[0].getDay()
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet date-sheet" onClick={(e) => e.stopPropagation()} aria-label="레슨 날짜 선택">
        <div className="sheet-handle" />
        <div className="sheet-head"><h2>레슨 날짜</h2><button className="ds-close" onClick={onClose}>닫기</button></div>
        <p className="ds-note">{timeText} 기준 · 숫자는 수업 가능한 선생님 수예요</p>
        <button className={`ds-all${value < 0 ? ' on' : ''}`} onClick={() => onSelect(-1)}>날짜 전체 <small>앞으로 2주 · {countOf(-1)}명</small></button>
        <div className="ds-grid">
          {DOW.map((w, i) => <span key={w} className={`ds-dow${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}`}>{w}</span>)}
          {Array.from({ length: lead }, (_, i) => <i key={`b${i}`} />)}
          {DAYS.map((d, i) => {
            const n = countOf(i)
            return (
              <button key={i} className={`ds-day${i === value ? ' on' : ''}${n ? '' : ' none'}${i === 0 ? ' today' : ''}`} onClick={() => onSelect(i)}>
                <b>{d.getDate()}</b>
                <small>{n ? `${n}명` : '–'}</small>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function ClockFace({ h, m }) {
  const ha = ((h % 12) + m / 60) * 30
  const ma = m * 6
  return (
    <svg className="clock" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="#fff" stroke="rgba(94,74,61,.18)" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1="50" y1={i % 3 ? 8 : 7} x2="50" y2={i % 3 ? 12 : 15} stroke="#5E4A3D" strokeWidth={i % 3 ? 1.5 : 2.5} strokeLinecap="round" transform={`rotate(${i * 30} 50 50)`} />)}
      <line x1="50" y1="50" x2="50" y2="15" stroke="#7B61FF" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${ma} 50 50)`} />
      <line x1="50" y1="50" x2="50" y2="27" stroke="#2B211B" strokeWidth="4" strokeLinecap="round" transform={`rotate(${ha} 50 50)`} />
      <circle cx="50" cy="50" r="4" fill="#2B211B" />
    </svg>
  )
}

// 앞으로 7일 안에 그 시간(내 시간)에 시작하는 레슨이 가능한 선생님인지
function fitsBand(t, band, day) {
  return slotsFor(t, day).some((x) => !band.from || (x.getHours() >= band.from && x.getHours() < band.to))
}
// 앞으로 2주 날짜 — 자정이 지나면 새로 계산돼요
let DAYS = slotDays(14)
function refreshDays() { if (DAYS[0].getDate() !== new Date().getDate()) DAYS = slotDays(14) }
const DOW = ['일', '월', '화', '수', '목', '금', '토']
function dayLabel(d) { return `${d.getMonth() + 1}/${d.getDate()} (${DOW[d.getDay()]})` }

// 찾기 첫 화면: '내 정보 설정'에서 고른 배우고 싶은 악기가 있으면 그 악기 선생님이 있는 곳부터, 없으면 한국 부산부터 보여 줘요
function firstPlace() {
  const want = getMyStudent()?.instruments || []
  for (const inst of want) {
    const t = TEACHERS.find((x) => !x.mine && (x.instruments || [x.instrument]).includes(inst))
    if (t) {
      const ok = groupsFor(t.country).some((g) => g.items.includes(inst))
      return { place: `${t.country}|${t.city}`, picked: ok ? [inst] : [] }
    }
  }
  return { place: '한국|전체', picked: [] }
}

function FindTab({ onPick, receipts }) {
  const [first] = useState(firstPlace)
  const [place, setPlace] = useState(first.place)
  const [picked, setPicked] = useState(first.picked)
  const [instOpen, setInstOpen] = useState(false)
  const [bandIdx, setBandIdx] = useState(0)
  const band = TIME_BANDS[bandIdx]
  const [dayIdx, setDayIdx] = useState(-1) // -1 = 날짜 전체(앞으로 2주)
  const [dateOpen, setDateOpen] = useState(false)
  const [, setTick] = useState(0)
  // '지금 시각'을 보여 줄 때는 시계가 실제로 움직이게 (15초마다 다시 그림)
  useEffect(() => {
    if (bandIdx !== 0) return
    const id = setInterval(() => setTick((n) => n + 1), 15000)
    return () => clearInterval(id)
  }, [bandIdx])
  const anyDay = dayIdx < 0
  refreshDays()
  const day = anyDay ? DAYS[0] : DAYS[dayIdx]
  const [placeOpen, setPlaceOpen] = useState(false)
  const [country, city] = place.split('|')

  const inCountry = TEACHERS.filter((t) => t.country === country)
  const instruments = groupsFor(country).flatMap((g) => g.items)
  const bandOk = useMemo(() => new Set(inCountry.filter((t) => (anyDay ? DAYS : [day]).some((d) => fitsBand(t, band, d))).map((t) => t.id)), [country, bandIdx, dayIdx]) // eslint-disable-line react-hooks/exhaustive-deps
  const list = inCountry.filter((t) =>
    (city === '전체' || t.city === city || t.city === '전체') && (picked.length === 0 || (t.instruments || [t.instrument]).some((x) => picked.includes(x))) && bandOk.has(t.id)
  )

  const now = new Date()
  const clockAt = new Date(day)
  if (band.from) clockAt.setHours(band.from, 0, 0, 0)
  else clockAt.setHours(now.getHours(), now.getMinutes(), 0, 0)
  const myTz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const myPlace = myTz === 'Asia/Seoul' ? '한국' : '내 위치'
  const mine = clockIn(clockAt, myTz)
  const sample = inCountry.find((t) => city === '전체' || t.city === city)
  const theirs = clockIn(clockAt, (sample ? tzOf(sample.country, sample.city) : tzOf(country, city)) || myTz)
  const theirName = sample ? sample.name : (city === '전체' ? country : city)

  function changePlace(v) { if (v.split('|')[0] !== country) setPicked([]); setPlace(v) }
  const placeLabel = city === '전체' ? `${country} 전체` : `${country} ${city}`
  const shown = picked.length ? picked : instruments
  // 같은 그림이 겹치지 않게 악기 종류별로 서로 다른 아이콘을 보여줘요 (현악기·타악기·관악기·노래…)
  const shownIcons = [...new Set(shown.map(instIcon))]
  const instLabel = picked.length === 0 ? '모든 악기' : picked.length === 1 ? picked[0] : `${picked[0]} 외 ${picked.length - 1}`

  return (
    <>
      <section className="finder">
        <div className="finder-top">
          <button className="finder-place" onClick={() => setPlaceOpen(true)}>
            <span>레슨 받을 지역</span>
            <b>{placeLabel} <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg></b>
          </button>
          <div className="finder-wave" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ height: `${14 + ((i * 7) % 5) * 7}px`, opacity: 0.15 + i * 0.05 }} />)}</div>
          <div className="finder-globe" aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" /></svg>
          </div>
        </div>
        <div className="finder-bottom">
          <div className="finder-time">
            <div className="ft-head">
              <button className="ft-date" onClick={() => setDateOpen(true)}>{anyDay ? '날짜 전체' : `${dayIdx === 0 ? '오늘 ' : dayIdx === 1 ? '내일 ' : ''}${dayLabel(day)}`}</button>
            </div>
            <div className="ft-clocks">
              <div className="ft-clock"><ClockFace h={mine.h} m={mine.m} /><span>나 · {myPlace}</span><b>{mine.text}{!anyDay && <small>{mine.dow}</small>}</b></div>
              <div className="ft-clock"><ClockFace h={theirs.h} m={theirs.m} /><span>{theirName} · {country}</span><b>{theirs.text}{anyDay ? (theirs.dow !== mine.dow && <small className="diff">{theirs.dow === DOW[(DOW.indexOf(mine.dow) + 6) % 7] ? '전날' : '다음날'}</small>) : <small className={theirs.dow !== mine.dow ? 'diff' : ''}>{theirs.dow}</small>}</b></div>
            </div>
            <div className="ft-step">
              <button aria-label="이전 시간대" onClick={() => setBandIdx((bandIdx + TIME_BANDS.length - 1) % TIME_BANDS.length)}>−</button>
              <p>{band.from ? `${band.period} ${band.label} 시작` : dayIdx <= 0 ? '언제든 · 지금 시각' : '하루 종일'}</p>
              <button aria-label="다음 시간대" onClick={() => setBandIdx((bandIdx + 1) % TIME_BANDS.length)}>+</button>
            </div>
          </div>
          <button className="finder-inst" onClick={() => setInstOpen(true)}>
            <span>악기 <em>›</em></span>
            <b>{instLabel}</b>
            <div className="inst-icons">
              {shownIcons.slice(0, 3).map((ic) => <i key={ic}>{ic}</i>)}
              {shown.length > Math.min(3, shownIcons.length) && <i className="more">+{shown.length - Math.min(3, shownIcons.length)}</i>}
            </div>
          </button>
        </div>
      </section>

      {instOpen && <InstrumentSheet country={country} value={picked} onClose={() => setInstOpen(false)} onApply={(v) => { setPicked(v); setInstOpen(false) }} />}
      {dateOpen && (
        <DateSheet
          value={dayIdx}
          timeText={band.from ? `내 시간 ${band.period} ${band.label}` : '하루 종일'}
          countOf={(i) => inCountry.filter((t) => (city === '전체' || t.city === city || t.city === '전체') && (picked.length === 0 || (t.instruments || [t.instrument]).some((x) => picked.includes(x))) && (i < 0 ? DAYS : [DAYS[i]]).some((d) => fitsBand(t, band, d))).length}
          onClose={() => setDateOpen(false)}
          onSelect={(i) => { setDayIdx(i); setDateOpen(false) }}
        />
      )}
      {placeOpen && <PlaceSheet value={place} onClose={() => setPlaceOpen(false)} onSelect={(v) => { changePlace(v); setPlaceOpen(false) }} />}

      <div className="list-title">
        <span>{city === '전체' ? country : city}의 선생님</span>
        <em>{list.length}명</em>
      </div>

      <div className="cards">
        {list.map((t) => <TeacherCard key={t.id} t={t} done={t.lessons + receipts.filter((r) => r.teacherId === t.id).length} onPick={onPick} />)}
        {list.length === 0 && (
          <div className="empty find-empty">
            <b>{city === '전체' ? country : city}에 수업 가능한 선생님이 없어요</b>
            {(band.from || !anyDay) && <span>{anyDay ? '앞으로 2주' : dayLabel(day)}{band.from && ` · 내 시간 ${band.period} ${band.label} (현지 ${theirs.text})`}</span>}
            <span>{band.from || !anyDay ? '다른 날짜나 시간으로 바꿔 보세요' : '다른 지역이나 악기로 바꿔 보세요'}</span>
          </div>
        )}
      </div>
      <p className="note">선생님과 숫자는 모두 데모용 가상 데이터예요</p>
      {ESCROW_READY && <p className="note onchain-note">예약금 보관 · 정산 · 영수증 NFT는 솔라나 devnet에서 실제로 동작해요<a href={`https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`} target="_blank" rel="noreferrer">스마트 컨트랙트 보기</a></p>}
    </>
  )
}

function TeacherCard({ t, done, onPick }) {
  return (
    <article className="card card-tap" role="button" tabIndex={0} onClick={() => onPick(t)} onKeyDown={(e) => { if (e.key === 'Enter') onPick(t) }}>
      <div className="banner" style={{ background: t.bannerImg ? `linear-gradient(180deg, rgba(30,22,16,.15), rgba(30,22,16,0) 60%), url(${t.bannerImg}) center / cover no-repeat` : t.banner }}>
        <span className="chip">{t.country} · {t.city}</span>
      </div>
      <div className="card-body">
        <div className="avatar">{t.photo ? <img className="av-img" src={t.photo} alt="" /> : t.name[0]}</div>
        <h3>{t.name} 선생님</h3>
        <p className="intro">{t.intro}</p>
        <div className="cells">
          <div>{t.instrument}</div>
          <div>{modeLabel(t)}</div>
        </div>
        <div className="divider" />
        <div className="price-row">
          <div><strong>${t.price}</strong><span> / 1회 1시간</span></div>
          <div className="offer" title="수강생이 예약하고 끝까지 마친 레슨 수 (블록체인 기록)">✓ 레슨 완료 {done}회</div>
        </div>
        <button className="primary" onClick={(e) => { e.stopPropagation(); onPick(t) }}>이 선생님에게 배우기</button>
      </div>
    </article>
  )
}

function ComingSoon({ label }) {
  return <p className="empty">{label} 화면은 다음 단계에서 만들어요</p>
}
