import { useWallet } from '@solana/wallet-adapter-react'
import { WalletReadyState } from '@solana/wallet-adapter-base'

// 지갑 연결 창 (한국어)
export default function WalletSheet({ onClose }) {
  const { wallets, select } = useWallet()
  const installed = wallets.filter((w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable)

  function pick(name) {
    select(name) // 선택하면 자동으로 연결 요청이 지갑에 떠요
    onClose()
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet" onClick={(e) => e.stopPropagation()} aria-label="지갑 연결">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <h2>지갑 연결</h2>
          <button className="icon-btn" aria-label="닫기" onClick={onClose}>✕</button>
        </div>
        <p className="hint">레슨 예약금을 안전하게 맡기려면 솔라나 지갑이 필요해요</p>

        {installed.length > 0 ? (
          <div className="wallet-list">
            {installed.map((w) => (
              <button key={w.adapter.name} className="wallet-item" onClick={() => pick(w.adapter.name)}>
                <img src={w.adapter.icon} alt="" width="32" height="32" />
                <span>{w.adapter.name}</span>
                <em>설치됨</em>
              </button>
            ))}
          </div>
        ) : (
          <div className="info">
            <b>아직 지갑이 없어요</b>
            <p>무료 지갑 앱 팬텀(Phantom)을 설치한 뒤 이 화면을 새로고침해 주세요.</p>
            <a className="secondary link-btn" href="https://phantom.com/download" target="_blank" rel="noreferrer">팬텀 지갑 설치하기</a>
          </div>
        )}
      </section>
    </div>
  )
}
