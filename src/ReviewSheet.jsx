import { useState } from 'react'
import ReceiptArt from './ReceiptArt.jsx'
import { reviewStore } from './reviews.js'

// 후기 남기기: 수강 영수증 NFT로 확인되는 후기
export default function ReviewSheet({ receipt, teacher, name, onClose, onDone }) {
  const [stars, setStars] = useState(5)
  const [text, setText] = useState('')
  function save() {
    reviewStore.add({ receiptId: receipt.id, teacherId: receipt.teacherId, stars, text: text.trim(), name, lessonAt: (receipt.startTs || 0) * 1000 })
    onDone?.()
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet review-sheet" onClick={(e) => e.stopPropagation()} aria-label="후기 남기기">
        <div className="place-head"><button onClick={onClose}>닫기</button><h2>후기 남기기</h2><span /></div>
        <div className="rv-top">
          <ReceiptArt r={receipt} teacher={teacher} size={92} />
          <div>
            <b>{teacher?.name} 선생님 · {teacher?.instrument}</b>
            <p>✓ 이 후기는 <em>수강 영수증 NFT</em>로 확인돼요. 영수증 하나에 후기는 한 번만 쓸 수 있어요.</p>
          </div>
        </div>
        <div className="rv-stars">
          {[1, 2, 3, 4, 5].map((n) => <button key={n} className={n <= stars ? 'on' : ''} onClick={() => setStars(n)} aria-label={`${n}점`}>★</button>)}
        </div>
        <textarea className="note-box" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="레슨은 어땠나요? 예: 라가를 처음 끝까지 연주했어요!" />
        <button className="primary" disabled={!text.trim()} onClick={save}>{text.trim() ? '후기 올리기' : '후기를 적어 주세요'}</button>
      </section>
    </div>
  )
}
