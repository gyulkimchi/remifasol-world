import { useState } from 'react'
import { createPortal } from 'react-dom'
import { KINDS, kindOf, shopStore, progressFor, acquire } from './shop.js'

// 선생님 프로필: 선생님 NFT (누구나 구매 · 단골은 영수증으로 무료)
export default function ShopSection({ t, mine, connected, onConnect }) {
  const [, bump] = useState(0)
  const [upload, setUpload] = useState(false)
  const [pick, setPick] = useState(null)
  const items = shopStore.items(t.id)
  const p = progressFor(t.id)

  const [sort, setSort] = useState('low')
  const sorted = [...items].sort((a, b) => sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0)

  return (
    <section className="shop shop-tab">
      {items.length > 0 && <div className="shop-bar">
        <span className="shop-count">{items.length}개</span>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="low">가격 낮은 순</option>
          <option value="high">가격 높은 순</option>
          <option value="new">올린 순</option>
        </select>
        {mine && <button className="shop-add" onClick={() => setUpload(true)}>＋ NFT 올리기</button>}
      </div>}

      {items.length === 0 && (
        <div className="shop-empty">
          <p>{mine ? '연주 음원, 마스터클래스 이용권, 공연 입장권 같은\nNFT를 올려 보세요' : '아직 올라온 NFT가 없어요'}</p>
          {mine && <button className="shop-add" onClick={() => setUpload(true)}>＋ NFT 올리기</button>}
        </div>
      )}
      <div className="nft-grid">
        {sorted.map((x) => {
          const k = kindOf(x.kind, x.kindLabel)
          const left = x.supply - x.sold
          const canFree = x.freeFor > 0 && p.left >= x.freeFor
          const no = items.indexOf(x) + 1
          return (
            <button key={x.id} className="nft-card" onClick={() => setPick(x)}>
              <div className={`shop-art k-${x.kind}`}><span>{k.icon}</span>{!mine && canFree && <em className="free">🎁 무료</em>}</div>
              <div className="nft-body">
                <div className="nft-top"><b>{x.title}</b><span className="nft-no">◆ #{no}</span></div>
                <div className="nft-price">${x.price}<small> USDC</small></div>
                <div className="nft-sub">
                  {left <= 0 ? '매진' : x.freeFor > 0 ? <span className="g">영수증 {x.freeFor}개 무료</span> : `${left}/${x.supply}개 남음`}
                </div>
                <div className="nft-buy"><span>{left <= 0 ? '매진' : canFree ? '무료로 받기' : '구매하기'}</span><span>{canFree ? '🎁' : `$${x.price}`}</span></div>
              </div>
            </button>
          )
        })}
      </div>

      {/* 프로필 화면 밖(맨 위)에 띄워서 아래 탭에 가리지 않게 */}
      {pick && createPortal(<BuySheet item={pick} t={t} mine={mine} p={p} connected={connected} onConnect={() => { setPick(null); onConnect?.() }} onClose={() => setPick(null)} onDone={() => { setPick(null); bump((v) => v + 1) }} />, document.body)}
      {upload && createPortal(<UploadSheet t={t} onClose={() => setUpload(false)} onDone={() => { setUpload(false); bump((v) => v + 1) }} />, document.body)}
    </section>
  )
}

function BuySheet({ item, t, mine, p, connected, onConnect, onClose, onDone }) {
  const k = kindOf(item.kind, item.kindLabel)
  const [done, setDone] = useState(null)
  const [tab, setTab] = useState('상세')
  const soldOut = item.sold >= item.supply
  const hasFree = item.freeFor > 0
  const canFree = hasFree && p.left >= item.freeFor
  // 받는 방법: 영수증으로 받을 수 있으면 '무료'를 먼저 골라 둬요
  const [mode, setMode] = useState(canFree ? 'free' : hasFree && !connected ? 'free' : 'pay')
  const left = item.supply - item.sold
  const traits = [
    ['종류', k.t], ['선생님', `${t.name} 선생님`], ['나라 · 도시', `${t.country} ${t.city}`],
    ['악기', t.instrument], ['발행 수량', `${item.supply}개`], ['네트워크', 'Solana'],
  ]
  const ways = (
    <div className="bs-ways">
      <button type="button" className={`bs-way${mode === 'pay' ? ' on' : ''}`} onClick={() => setMode('pay')}>
        <div><span>사서 받기</span><em>누구나 살 수 있어요</em></div>
        <b>${item.price} <small>USDC</small></b>
      </button>
      {hasFree && (
        <button type="button" className={`bs-way free${mode === 'free' ? ' on' : ''}`} onClick={() => setMode('free')}>
          <div><span>영수증으로 받기</span><em>영수증 {item.freeFor}개 · 내 것 {p.left}개</em></div>
          <b>무료</b>
        </button>
      )}
    </div>
  )
  const action = mine ? <p className="hint">내가 올린 NFT예요. 다른 사람에게 이렇게 보여요.</p>
    : done ? (
      <>
        <div className="info">🎉 {done === 'free' ? `영수증 ${item.freeFor}개로 무료로 받았어요! 영수증은 그대로 남고 '사용 기록'만 남아요.` : '구매 완료! NFT가 내 지갑에 들어왔어요.'}</div>
        <button className="secondary" onClick={onDone}>닫기</button>
      </>
    ) : soldOut ? <button className="primary bs-main" disabled>매진됐어요</button> : !connected ? (
      <>
        <p className="hint bs-hint">받으려면 먼저 지갑을 연결해 주세요</p>
        <button className="primary bs-main" onClick={onConnect}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M16 12.5h2M3 9h15" /></svg>
          지갑 연결하기
        </button>
      </>
    ) : mode === 'free' ? (
      <button className="primary bs-main" disabled={!canFree} onClick={() => acquire(item, 'free') && setDone('free')}>
        {canFree ? '영수증으로 무료 받기' : `영수증 ${item.freeFor - p.left}개 더 모으면 무료예요`}
      </button>
    ) : (
      <button className="primary bs-main" onClick={() => acquire(item, 'pay') && setDone('pay')}>${item.price} USDC로 구매하기</button>
    )
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet review-sheet nft-detail bs2" onClick={(e) => e.stopPropagation()}>
        <div className="place-head"><button onClick={onClose}>닫기</button><h2>선생님 NFT</h2><span /></div>
        {/* NFT 카드: 정사각형 그림 + 제목 */}
        <div className="bs-hero">
          <div className={`shop-art square bs-thumb k-${item.kind}`}><PickIcon v={item.kind} size={40} /></div>
          <div className="bs-info">
            <p className="nd-owner">{t.name} 선생님 · {k.t}</p>
            <h3 className="buy-title">{item.title}</h3>
            <span className="bs-chip">SOLANA NFT · {item.supply}개 한정</span>
          </div>
        </div>

        {ways}

        <div className="bs-stock">
          <div><b>{left > 0 ? `${left}개 남음` : '매진'}</b><span>{item.supply}개 중 {item.sold}개 판매</span></div>
          <i><s style={{ width: `${Math.min(100, (item.sold / item.supply) * 100)}%` }} /></i>
        </div>

        <div className="nd-tabs">
          {['상세', '정보'].map((x) => <button key={x} className={tab === x ? 'on' : ''} onClick={() => setTab(x)}>{x}</button>)}
        </div>
        {tab === '상세' ? <p className="buy-desc">{item.desc || '설명이 없어요'}</p> : (
          <div className="nd-traits">
            {traits.map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}
          </div>
        )}

        {/* 구매 버튼은 화면 아래에 붙어 있어요 */}
        <div className="bs-foot">{action}</div>
      </section>
    </div>
  )
}

// NFT 올리기 — 4단계로 나눠 묻기 (종류 → 내용 → 가격 → 영수증)
const PICK = [
  { v: 'audio', t: '연주 음원', d: '녹음한 연주를 팔아요' },
  { v: 'class', t: '마스터클래스 이용권', d: '특별 레슨 1회 이용권' },
  { v: 'concert', t: '공연 입장권', d: '내 공연에 들어오는 표' },
  { v: 'custom', t: '직접 입력', d: '원하는 종류를 적어요' },
]
const STEPS = ['종류', '내용', '가격', '영수증']

function PickIcon({ v, size = 20 }) {
  const c = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
  if (v === 'class') return <svg {...c}><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" /></svg>
  if (v === 'concert') return <svg {...c}><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" /><path d="M9 10h6M9 14h6" /></svg>
  if (v === 'custom') return <svg {...c}><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></svg>
  return <svg {...c}><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>
}

function UploadSheet({ t, onClose, onDone }) {
  const [step, setStep] = useState(0)
  const [f, setF] = useState({ kind: 'concert', kindLabel: '', title: '', desc: '', price: 15, supply: 20, freeFor: 10 })
  const [freeOn, setFreeOn] = useState(true)
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  // 숫자 키패드: 두 자리까지 (1~99개)
  const press = (d) => setF((p) => {
    if (d === 'del') return { ...p, freeFor: Math.floor(p.freeFor / 10) }
    const next = p.freeFor * 10 + d
    return { ...p, freeFor: next > 99 ? d : next }
  })
  const okStep = [
    f.kind !== 'custom' || f.kindLabel.trim().length > 0,
    f.title.trim().length > 0,
    Number(f.price) > 0 && Number.isInteger(Number(f.supply)) && Number(f.supply) > 0,
    !freeOn || f.freeFor > 0,
  ][step]
  const last = step === STEPS.length - 1
  const submit = () => {
    shopStore.add({ ...f, kindLabel: f.kind === 'custom' ? f.kindLabel.trim() : '', freeFor: freeOn ? f.freeFor : 0, teacherId: t.id, price: Math.round(Number(f.price) * 100) / 100, supply: Math.floor(Number(f.supply)) })
    onDone()
  }
  const head = ['어떤 NFT를\n올릴까요?', '제목과 설명을\n적어 주세요', '가격과 수량을\n정해 주세요', '영수증을 모은 수강생에게\n무료로 줄까요?'][step]

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section className="sheet review-sheet up-wiz" onClick={(e) => e.stopPropagation()}>
        <div className="place-head"><button onClick={onClose}>닫기</button><h2>NFT 올리기</h2><span /></div>
        <div className="wiz-steps">
          {STEPS.map((s, i) => (
            <button key={s} type="button" className={i <= step ? 'on' : ''} disabled={i > step} onClick={() => setStep(i)}>
              <i /><span>{i + 1}. {s}</span>
            </button>
          ))}
        </div>
        <h3 className="wiz-q">{head}</h3>

        <div className="wiz-body">
          {step === 0 && (
            <>
              <div className="wiz-kinds">
                {PICK.map((k) => (
                  <button key={k.v} type="button" className={f.kind === k.v ? 'on' : ''} onClick={() => set('kind', k.v)}>
                    <span className="wk-ic"><PickIcon v={k.v} /></span>
                    <b>{k.t}</b><small>{k.d}</small>
                  </button>
                ))}
              </div>
              {f.kind === 'custom' && (
                <input className="note-box wiz-custom" autoFocus value={f.kindLabel} maxLength={20} onChange={(e) => set('kindLabel', e.target.value)} placeholder="예: 연습용 반주 음원, 사인 포토카드" />
              )}
              <p className="wiz-info">다음 단계에서 제목·설명, 가격·수량, 영수증 무료를 차례로 정해요</p>
            </>
          )}

          {step === 1 && (
            <>
              <h4>제목</h4>
              <input className="note-box" autoFocus value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="예: 라가 야만 · 새벽 연주 녹음" />
              <h4>설명</h4>
              <textarea className="note-box" rows={4} value={f.desc} onChange={(e) => set('desc', e.target.value)} placeholder="어떤 NFT인지 알려 주세요" />
            </>
          )}

          {step === 2 && (
            <div className="up-row">
              <label><span>가격 (USDC · 누구나 구매)</span><input type="number" min="0.01" step="0.01" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} /></label>
              <label><span>수량</span><input type="number" min="1" step="1" inputMode="numeric" value={f.supply} onChange={(e) => set('supply', e.target.value.replace(/[^0-9]/g, ''))} /></label>
            </div>
          )}

          {step === 3 && (
            <>
              <div className="fr-toggle">
                <div><b>영수증 무료</b><span>{freeOn ? '켜져 있어요' : '꺼져 있어요 · 모두 USDC로 구매해요'}</span></div>
                <button type="button" className={`switch-btn fr-sw ${freeOn ? 'on' : ''}`} onClick={() => setFreeOn((v) => !v)} aria-label="영수증 무료"><i /></button>
              </div>
              {freeOn && (
                <>
                  <div className="fr-count">
                    <span>필요한 영수증</span>
                    <b><em>{f.freeFor || 0}</em>개</b>
                  </div>
                  <div className="fr-pad">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} type="button" onClick={() => press(n)}>{n}</button>)}
                    <span />
                    <button type="button" onClick={() => press(0)}>0</button>
                    <button type="button" onClick={() => press('del')} aria-label="지우기">⌫</button>
                  </div>
                  <p className="fr-foot">🧾 {f.freeFor > 0 ? <>영수증 <b>{f.freeFor}개</b> 모은 수강생은 무료</> : '몇 개를 모으면 무료인지 숫자를 눌러 주세요'}</p>
                </>
              )}
            </>
          )}
        </div>

        <div className="wiz-foot">
          {step > 0 && <button type="button" className="wiz-back" onClick={() => setStep(step - 1)}>이전</button>}
          <button type="button" className="wiz-next" disabled={!okStep} onClick={() => (last ? submit() : setStep(step + 1))}>{last ? 'NFT 올리기' : '다음'}</button>
        </div>
      </section>
    </div>
  )
}
