import { useState } from 'react'
import { groupsFor } from './InstrumentSheet.jsx'

// 가르치는 악기 고르기 (레미파솔 앱 구조): 먼저 고른 2개가 메인 악기 ★
export default function TeachPicker({ country, value, onClose, onDone }) {
  const [picked, setPicked] = useState(value || [])
  const toggle = (x) => setPicked((p) => (p.includes(x) ? p.filter((y) => y !== x) : [...p, x]))

  return (
    <div className="edit teach-picker">
      <div className="acc-bar">
        <button className="room-back" aria-label="뒤로" onClick={onClose}>‹</button>
        <h2>가르치는 악기</h2>
        <button className="tp-reset" disabled={picked.length === 0} onClick={() => setPicked([])}>초기화</button>
      </div>

      <section className="inst-group tp-main">
        <div className="tp-main-head"><b>★ 메인 악기</b><span>{Math.min(picked.length, 2)}/2</span></div>
        <p>아래에서 악기를 고르면 앞의 2개가 메인이 돼요. 메인 악기는 목록 카드에 먼저 보여요.</p>
        {picked.length > 0 && (
          <div className="tp-picked">
            {picked.map((x, i) => <span key={x} className={i < 2 ? 'main' : ''}>{i < 2 && '★ '}{x}</span>)}
          </div>
        )}
      </section>

      <p className="inst-country">{country}의 전통 악기</p>
      {groupsFor(country).map((g) => (
        <section key={g.title} className="inst-group">
          <h4><span>{g.icon}</span>{g.title}</h4>
          <div className="inst-grid">
            {g.items.map((x) => {
              const i = picked.indexOf(x)
              return <button key={x} type="button" className={i >= 0 ? 'on' : ''} onClick={() => toggle(x)}>{i >= 0 && i < 2 ? `★ ${x}` : x}</button>
            })}
          </div>
        </section>
      ))}

      <button className="edit-save tp-done" disabled={picked.length === 0} onClick={() => onDone(picked)}>
        {picked.length === 0 ? '악기를 골라 주세요' : `${picked.length}개 선택 완료`}
      </button>
    </div>
  )
}
