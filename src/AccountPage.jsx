import { useState } from 'react'
import { shortAddress } from './wallet.js'
import { useSnsName } from './sns.js'

// 내 지갑 페이지: 마이페이지의 지갑 카드를 누르면 열려요
export default function AccountPage({ address, role, balance, receipts, onClose, onDisconnect }) {
  const [copied, setCopied] = useState(false)
  const sns = useSnsName(address)
  const isTeacher = role === 'teacher'
  const done = receipts.length
  const earned = receipts.reduce((s, r) => s + r.amount * 0.9, 0)
  const teachers = new Set(receipts.map((r) => r.teacherId)).size

  async function copy() {
    try { await navigator.clipboard.writeText(address); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* 무시 */ }
  }

  return (
    <div className="account">
      <div className="acc-bar">
        <button className="room-back" aria-label="뒤로" onClick={onClose}>‹</button>
        <h2>{isTeacher ? '선생님 지갑' : '수강생 지갑'}</h2>
        <span />
      </div>

      <section className="acc-hero">
        <div className="my-avatar big">{isTeacher ? '♪' : '👤'}</div>
        <span className="acc-badge">{isTeacher ? '선생님' : '수강생'} · devnet</span>
        {sns ? <><b className="acc-addr">{sns}</b><span className="acc-sub">{shortAddress(address)}</span></> : <b className="acc-addr">{shortAddress(address)}</b>}
        {!sns && <a className="acc-sns" href="https://www.sns.id/" target="_blank" rel="noreferrer">SNS 이름 만들기 (예: 내이름.sns) ›</a>}
        <div className="acc-actions">
          <button onClick={copy}>{copied ? '복사됨 ✓' : '주소 복사'}</button>
          <a href={`https://explorer.solana.com/address/${address}?cluster=devnet`} target="_blank" rel="noreferrer">블록체인에서 보기</a>
        </div>
      </section>

      <div className="p-grid">
        <div className="p-cell"><span>SOL 잔액</span><b>{balance === null ? '…' : balance.toFixed(2)}</b><em>수수료용 테스트 코인</em></div>
        {isTeacher
          ? <div className="p-cell"><span>받은 레슨비</span><b>${earned.toFixed(2)}</b><em>USDC · 90% 정산</em></div>
          : <div className="p-cell"><span>완료한 레슨</span><b>{done}회</b><em>블록체인 기록</em></div>}
        {isTeacher
          ? <div className="p-cell"><span>완료한 레슨</span><b>{done}회</b><em>블록체인 기록</em></div>
          : <div className="p-cell"><span>배운 선생님</span><b>{teachers}명</b><em>나의 음악 경력</em></div>}
        <div className="p-cell"><span>예약금 보관</span><b>안전</b><em>레슨 끝나면 자동 정산</em></div>
      </div>

      <div className="settings acc-foot">
        <button className="row plain" onClick={() => { onDisconnect(); onClose() }}>지갑 연결 해제</button>
      </div>
    </div>
  )
}
