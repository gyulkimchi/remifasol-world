import { useWallet } from '@solana/wallet-adapter-react'
import { WalletReadyState } from '@solana/wallet-adapter-base'
import { useState } from 'react'

// 많이 쓰는 솔라나 지갑 (설치 안 돼 있으면 설치 링크로)
const KNOWN = [
  { name: 'Phantom', url: 'https://phantom.com/download', icon: '/wallets/phantom.svg' },
  { name: 'MetaMask', url: 'https://metamask.io/download', icon: '/wallets/metamask.svg', tile: true },
  { name: 'Solflare', url: 'https://solflare.com/download', icon: '/wallets/solflare.svg' },
  { name: 'Backpack', url: 'https://backpack.app/download', icon: '/wallets/backpack.png', tile: true },
]

// 지갑 연결 창 (화면 위까지 올라오는 전체 시트)
export default function WalletSheet({ role: initialRole, onPickRole, onClose }) {
  const [role, setRole] = useState(initialRole || 'student')
  const { wallets, select } = useWallet()
  const ready = wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable)
  const readyNames = ready.map((w) => w.adapter.name)
  const others = KNOWN.filter((k) => !readyNames.some((n) => n.toLowerCase().startsWith(k.name.toLowerCase())))

  function pick(name) {
    onPickRole(role)
    select(name) // 선택하면 자동으로 연결 요청이 지갑에 떠요
    onClose()
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet wallet-sheet" onClick={(e) => e.stopPropagation()} aria-label="지갑 연결">
        <button className="ws-close" aria-label="닫기" onClick={onClose}>✕</button>
        <img className="ws-logo" src="/remifasol-logo.png" alt="레미파솔 로고" />
        <h2 className="ws-title">레미파솔 월드에 연결</h2>
        <p className="ws-sub">어떤 역할로 연결할지 먼저 골라 주세요</p>

        <div className="role-pick">
          <button className={role === 'student' ? 'on' : ''} onClick={() => setRole('student')}>
            <span>👤</span><b>수강생 지갑</b>
          </button>
          <button className={role === 'teacher' ? 'on' : ''} onClick={() => setRole('teacher')}>
            <span>♪</span><b>선생님 지갑</b>
          </button>
        </div>

        <div className="ws-divider"><span>{role === 'student' ? '수강생' : '선생님'}으로 연결할 지갑</span></div>

        <div className="ws-list">
          {ready.map((w) => (
            <button key={w.adapter.name} className="ws-item" onClick={() => pick(w.adapter.name)}>
              <img src={w.adapter.icon} alt="" width="30" height="30" />
              <span>{w.adapter.name}</span>
              <em className="ok">설치됨</em>
            </button>
          ))}
          {others.map((k) => (
            <a key={k.name} className="ws-item" href={k.url} target="_blank" rel="noreferrer">
              <img src={k.icon} alt="" width="30" height="30" className={k.tile ? 'tile' : undefined} />
              <span>{k.name}</span>
              <em>설치하기 ›</em>
            </a>
          ))}
        </div>

        <p className="ws-foot">지갑을 연결하면 테스트 네트워크(devnet)에서만 동작해요. 진짜 돈은 쓰이지 않아요.</p>
      </section>
    </div>
  )
}
