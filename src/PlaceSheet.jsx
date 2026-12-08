import { useState } from 'react'
import { COUNTRIES } from './teachers.js'

// 지역 선택 (레미파솔 앱의 '동네 선택'을 나라 → 세부 지역으로)
export default function PlaceSheet({ value = '', onSelect, onClose, noAll = false, title = '지역 선택' }) {
  const [cur] = value.split('|')
  const [country, setCountry] = useState(cur || Object.keys(COUNTRIES)[0])
  const citiesOf = (c) => COUNTRIES[c].filter((ct) => !noAll || ct !== '전체')
  const [q, setQ] = useState('')
  // 누른 지역은 바로 닫지 않고 표시만 해 두었다가, '완료'를 누르면 적용해요
  const [pending, setPending] = useState(value)
  function pickCountry(c) {
    setCountry(c)
    if (pending.split('|')[0] !== c) setPending(`${c}|${citiesOf(c)[0]}`)
  }
  const query = q.trim()

  const items = query
    ? Object.keys(COUNTRIES).flatMap((c) => citiesOf(c).map((ct) => [c, ct])).filter(([c, ct]) => `${c} ${ct}`.includes(query))
    : citiesOf(country).map((ct) => [country, ct])

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet place-sheet" onClick={(e) => e.stopPropagation()} aria-label="지역 선택">
        <div className="place-head">
          <button onClick={onClose}>닫기</button>
          <h2>{title}</h2>
          <button className="done" disabled={!pending} onClick={() => onSelect(pending)}>완료</button>
        </div>
        <label className="place-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5 21 21" /></svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="도시 이름으로 찾기 (예: 바라나시, 세비야)" />
        </label>
        {query ? (
          <ul className="place-list">
            {items.map(([c, ct]) => <PlaceItem key={`${c}|${ct}`} c={c} ct={ct} value={pending} onSelect={setPending} />)}
            {items.length === 0 && <li className="place-none">찾는 지역이 없어요</li>}
          </ul>
        ) : (
          <div className="place-cols">
            <ul className="place-countries">
              {Object.keys(COUNTRIES).map((c) => (
                <li key={c}><button className={country === c ? 'on' : ''} onClick={() => pickCountry(c)}>{c}</button></li>
              ))}
            </ul>
            <ul className="place-list">
              {items.map(([c, ct]) => <PlaceItem key={`${c}|${ct}`} c={c} ct={ct} value={pending} onSelect={setPending} />)}
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}

function PlaceItem({ c, ct, value, onSelect }) {
  const v = `${c}|${ct}`
  const on = v === value
  return (
    <li>
      <button className={on ? 'on' : ''} onClick={() => onSelect(v)}>
        <span>{c} {ct}</span>
        {on && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
      </button>
    </li>
  )
}
