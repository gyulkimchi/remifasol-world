import { useState } from 'react'
import StudentProfile, { getMyStudent } from './StudentProfile.jsx'
import ReceiptGallery from './ReceiptGallery.jsx'
import { soon } from './soon.js'

const LEVEL_T = { new: '처음', basic: '기초', mid: '중급', high: '고급' }

function load(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v) } catch { return fallback } }
function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* 무시 */ } }

// 마이페이지 (레미파솔 앱 구조)
export default function MyPage({ mode, setMode, lessons, address, role, balance, receipts, myTeacher, onMyPage, onOpenAccount, onConnect, onDisconnect }) {
  const [subAlert, setSubAlert] = useState(() => load('rw-sub-alert', false))
  const [spOpen, setSpOpen] = useState(false)
  const [galOpen, setGalOpen] = useState(false)
  const me = spOpen ? null : getMyStudent()

  return (
    <div className="mypage">
      {!address && (
        <button className="my-card" onClick={onConnect}>
          <div className="my-avatar">?</div>
          <div className="my-info">
            <strong>지갑을 연결해 주세요</strong>
            <span>지갑이 곧 내 계정이에요</span>
          </div>
          <span className="chev">›</span>
        </button>
      )}

      {address && role !== 'teacher' && (
        <button className="my-page-row" onClick={() => setSpOpen(true)}>
          <span className="mp-ic">👤</span>
          <div><strong>내 정보 설정</strong><em>{me?.instruments?.length ? `${me.instruments[0]} · ${(LEVEL_T[me.level] || '실력 미정')} · 선생님께 보여요` : '배우고 싶은 악기·실력을 알려 주세요'}</em></div>
          <span className="chev">›</span>
        </button>
      )}
      {galOpen && <ReceiptGallery receipts={receipts} onClose={() => setGalOpen(false)} />}
      {spOpen && address && <StudentProfile address={address} onClose={() => setSpOpen(false)} />}

      {address && role === 'teacher' && (
        <button className="my-page-row" onClick={onMyPage}>
          <span className="mp-ic">♪</span>
          <div><strong>프로필 설정</strong><em>{myTeacher ? `${myTeacher.instrument} · ${myTeacher.country} ${myTeacher.city} · 내 프로필 보기` : '선생님 프로필을 만들어 주세요'}</em></div>
          <span className="chev">›</span>
        </button>
      )}

      <div className="my-lessons">{lessons}</div>


      <h4 className="my-label">도움말·설정</h4>
      <div className="settings">
        {address && role !== 'teacher' && (
          <div className="row" onClick={() => setGalOpen(true)}>
            <span className="row-ic">🎫</span>
            <div className="row-text"><span>내 수강 영수증 NFT</span></div>
            <span className="row-count">{receipts.length}</span><span className="chev">›</span>
          </div>
        )}
        <Row icon="♡" label="찜한 선생님" onClick={() => soon('찜한 선생님 모아 보기는 준비 중이에요')} />
        <Row icon="🔖" label="저장한 연주 영상" onClick={() => soon('저장한 영상 모아 보기는 준비 중이에요')} />
        <Row icon="🔔" label="구독 알림" toggle={subAlert} onToggle={() => { setSubAlert(!subAlert); save('rw-sub-alert', !subAlert) }} />
        <Row icon="📄" label="이용약관" onClick={() => soon('해커톤 시험판이라 약관은 준비 중이에요')} />
        <Row icon="🛡" label="개인정보처리방침" onClick={() => soon('해커톤 시험판이라 방침은 준비 중이에요')} />
        <Row icon="✉" label="고객센터 · defgclef@gmail.com" onClick={() => { location.href = 'mailto:defgclef@gmail.com?subject=' + encodeURIComponent('레미파솔 월드 문의') }} />
        <div className="row version"><span>버전</span><em>0.1.0 (해커톤)</em></div>
      </div>

      {address && (
        <div className="settings">
          <button className="row plain" onClick={onDisconnect}>지갑 연결 해제</button>
        </div>
      )}
    </div>
  )
}

function ModeCard({ on, icon, title, sub, onClick }) {
  return (
    <button className={`mode-card ${on ? 'on' : ''}`} onClick={onClick}>
      <span className="mode-ic">{icon}</span>
      {on && <span className="mode-check">✓</span>}
      <strong>{title}</strong>
      <em>{sub}</em>
    </button>
  )
}

function Row({ icon, label, sub, toggle, onToggle, onClick }) {
  const isToggle = typeof toggle === 'boolean'
  return (
    <div className="row" onClick={isToggle ? onToggle : onClick}>
      <span className="row-ic">{icon}</span>
      <div className="row-text"><span>{label}</span>{sub && <small>{sub}</small>}</div>
      {isToggle ? <span className={`switch ${toggle ? 'on' : ''}`}><i /></span> : <span className="chev">›</span>}
    </div>
  )
}
