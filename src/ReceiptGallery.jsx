import { useState } from 'react'
import { TEACHERS } from './teachers.js'
import ReceiptArt from './ReceiptArt.jsx'
import ReviewSheet from './ReviewSheet.jsx'
import { reviewStore } from './reviews.js'
import { getMyStudent } from './StudentProfile.jsx'
import { explorerTx } from './escrow.js'
import { progressFor, shopStore, kindOf } from './shop.js'

// 내 수강 영수증 NFT 모아보기: 카드를 누르면 후기 남기기
export default function ReceiptGallery({ receipts, onClose }) {
  const [pick, setPick] = useState(null)
  const [, bump] = useState(0)
  const list = [...receipts].sort((a, b) => b.at - a.at)
  const teachers = new Set(list.map((r) => r.teacherId)).size
  const countries = new Set(list.map((r) => TEACHERS.find((t) => t.id === r.teacherId)?.country).filter(Boolean)).size

  return (
    <div className="edit gallery">
      <div className="acc-bar">
        <button className="room-back" aria-label="뒤로" onClick={onClose}>‹</button>
        <h2>내 수강 영수증 NFT</h2>
        <span />
      </div>
      {list.length > 0 && (
        <div className="gal-progress">
          <p className="gal-h">선생님별 남은 영수증 (영수증 무료 NFT에 쓸 수 있어요)</p>
          {[...new Set(list.map((r) => r.teacherId))].map((id) => {
            const t = TEACHERS.find((x) => x.id === id); const p = progressFor(id)
            const goals = shopStore.items(id).filter((x) => x.freeFor > 0).map((x) => x.freeFor)
            const next = goals.filter((g) => g > p.left)
            const target = next.length ? Math.min(...next) : (goals.length ? Math.max(...goals) : 10)
            return (
              <div key={id} className="gp-row">
                <span>{t?.name} 선생님</span>
                <div className="sp-bar"><i style={{ width: `${Math.min(100, (p.left / target) * 100)}%` }} /></div>
                <b>{p.left}/{target}</b>
              </div>
            )
          })}
        </div>
      )}
      {shopStore.owned().length > 0 && (
        <div className="gal-progress">
          <p className="gal-h">내가 가진 선생님 NFT</p>
          {shopStore.owned().map((o) => <div key={o.at} className="gp-row"><span>{kindOf(o.kind).icon} {o.title}</span><b>{o.free ? '🎁 무료' : `$${o.price}`}</b></div>)}
        </div>
      )}
      {list.length === 0 && <div className="p-empty"><div>🎫</div><b>아직 받은 영수증이 없어요</b><p>레슨을 완료하면 영수증 NFT가 여기에 모여요</p></div>}
      <div className="gal-grid">
        {list.map((r) => {
          const t = TEACHERS.find((x) => x.id === r.teacherId)
          const rv = reviewStore.forReceipt(r.id)
          return (
            <button key={r.id} className="gal-item" onClick={() => setPick(r)}>
              <ReceiptArt r={r} teacher={t} size={150} />
              <span className={rv ? 'gal-badge done' : 'gal-badge'}>{rv ? `${'★'.repeat(rv.stars)} 후기 완료` : '⭐ 후기 남기기'}</span>
            </button>
          )
        })}
      </div>
      {pick && (() => {
        const t = TEACHERS.find((x) => x.id === pick.teacherId)
        const rv = reviewStore.forReceipt(pick.id)
        if (!rv) return <ReviewSheet receipt={pick} teacher={t} name={getMyStudent()?.name || '수강생 Pm51'} onClose={() => setPick(null)} onDone={() => { setPick(null); bump((x) => x + 1) }} />
        return (
          <div className="sheet-backdrop" onClick={() => setPick(null)}>
            <section className="sheet review-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="place-head"><button onClick={() => setPick(null)}>닫기</button><h2>내 후기</h2><span /></div>
              <div className="gal-detail">
                <ReceiptArt r={pick} teacher={t} size={200} />
                <p className="gal-stars">{'★'.repeat(rv.stars)}<span>{'★'.repeat(5 - rv.stars)}</span></p>
                <p className="gal-text">“{rv.text}”</p>
                {pick.sig && <a href={explorerTx(pick.sig)} target="_blank" rel="noreferrer">블록체인에서 확인</a>}
              </div>
            </section>
          </div>
        )
      })()}
    </div>
  )
}
