import { useEffect, useRef, useState } from 'react'
import { tzOf, modesOf, modeLabel } from './teachers.js'
import { reviewStore } from './reviews.js'
import { MATERIALS } from './materials.js'
import ShopSection from './ShopSection.jsx'
import { shopStore } from './shop.js'

// 선생님 프로필 (레미파솔 앱의 선생님 페이지 구조)
export default function TeacherProfile({ teacher: t, initialTab, connected, onConnect, onClose, onBook, onAsk, onEdit }) {
  const [tab, setTab] = useState(initialTab || '소개')
  const tabsRef = useRef(null)
  useEffect(() => { if (initialTab) setTimeout(() => tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250) }, [initialTab])
  const reviews = reviewStore.forTeacher(t.id)
  const nftCount = shopStore.items(t.id).length
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.stars, 0) / reviews.length : 0
  const yt = (t.links || []).find((x) => /youtu\.?be/.test(x))
  const [faved, setFaved] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [playVid, setPlayVid] = useState(false)
  const local = new Intl.DateTimeFormat('ko-KR', { timeZone: tzOf(t.country, t.city), hour: 'numeric', minute: '2-digit' }).format(new Date())
  const next = new Date(Date.now() + 2 * 86400000)
  const nextLabel = `${next.getMonth() + 1}월 ${next.getDate()}일 (${'일월화수목금토'[next.getDay()]})`

  return (
    <div className="profile">
      {playVid && t.video && (
        <div className="p-vlayer" onClick={() => setPlayVid(false)}>
          <video src={t.video} poster={t.photo} autoPlay loop playsInline controls onClick={(e) => e.stopPropagation()} />
          <button className="p-vclose" onClick={() => setPlayVid(false)} aria-label="닫기">✕</button>
          <p className="p-vnote">AI로 만든 예시 영상</p>
        </div>
      )}
      {zoom && t.photo && <div className="photo-zoom" onClick={() => setZoom(false)}><img src={t.photo} alt={`${t.name} 프로필 사진`} /></div>}
      <div className="profile-hero" style={{ background: t.bannerImg ? `linear-gradient(180deg, rgba(30,22,16,.5) 0%, rgba(30,22,16,.25) 45%, rgba(30,22,16,.6) 100%), url(${t.bannerImg}) center / cover no-repeat` : `linear-gradient(180deg, #4E4238 0%, #6B5A4C 100%)` }}>
        <div className="profile-bar">
          <button className="round-btn" aria-label="뒤로" onClick={onClose}>‹</button>
          <div className="profile-bar-right">
            {t.mine
              ? <button className="edit-pill" onClick={onEdit}>✎ 프로필 편집</button>
              : <button className="ghost-icon" aria-label="찜하기" onClick={() => setFaved(!faved)}>{faved ? '♥' : '♡'}</button>}
          </div>
        </div>
        <div className="profile-who">
          {t.photo
            ? <button className="profile-avatar has-photo" aria-label="프로필 사진 크게 보기" onClick={() => setZoom(true)}><img src={t.photo} alt="" /></button>
            : <div className="profile-avatar" style={{ background: t.banner }}>{t.name[0]}</div>}
          <div>
            <strong>{t.name}</strong>
            <p>{t.instrument} · {t.country} {t.city}</p>
            <span>레슨 완료 {t.lessons}회{yt && <> <i className="hero-sep">|</i> <a className="hero-yt" href={yt} target="_blank" rel="noreferrer">▶ 유튜브 채널</a></>}</span>
          </div>
        </div>
      </div>

      <div className="profile-body">
        <section className="p-card headline">
          <h3>{t.intro}</h3>
          <div className="hl-chips">
            {(t.schools || []).map((x) => <span key={x} className="p-chip school">🎓 {x}</span>)}
            <span className="p-chip">{t.lang} 레슨</span>
          </div>
        </section>

        <div className="p-grid">
          <InfoCell icon="💵" label="레슨비" value={`$${t.price} USDC`} sub="1회 1시간" />
          <InfoCell icon="🕒" label="빠른 예약" value={nextLabel} sub="오후 8시" />
          <InfoCell icon={modesOf(t).includes('inperson') ? '🚶' : '🎥'} label="방식" value={modeLabel(t)} sub={modesOf(t).includes('inperson') ? '대면은 현지에서 1:1' : '온라인 1:1'} />
          <InfoCell icon="🔒" label="결제" value="예약금 보관" sub="레슨 끝나면 선생님께" />
        </div>

        {modesOf(t).includes('inperson') && t.place && (
          <section className="p-card p-place">
            <div className="globe">📍</div>
            <div>
              <span>대면 레슨 장소</span>
              <b>{t.place}</b>
              <p>여행 중이거나 근처에 살면 직접 만나서 배울 수 있어요</p>
            </div>
          </section>
        )}

        <section className="p-card p-place">
          <div className="globe">🌏</div>
          <div>
            <span>선생님 현지 시간</span>
            <b>{t.country} {t.city} · 지금 {local}</b>
            <p>예약할 때 내 시간과 선생님 시간을 같이 보여드려요</p>
          </div>
        </section>

        {(t.mine || t.video) && <>
        <hr className="p-sep" />
        <h4 className="p-title">연주 영상 <span>{t.mine ? 0 : 1}</span></h4>
        {t.mine ? (
          <div className="p-videos">
            <div className="p-upload"><b>＋</b><span>영상 올리기</span><em>곧 지원돼요</em></div>
          </div>
        ) : (
          <div className="p-videos">
            <button className="p-thumb p-vthumb" onClick={() => setPlayVid(true)} aria-label="연주 영상 크게 보기">
              <video src={t.video} poster={t.photo} muted loop autoPlay playsInline preload="metadata" />
              <i className="p-vplay">▶</i>
              <span>♥ {Math.round(t.lessons / 3)}</span>
            </button>
          </div>
        )}
        </>}

        <hr className="p-sep" />

        <div className="p-tabs" ref={tabsRef}>
          {['소개', '후기', '자료', 'NFT'].map((x, i) => (
            <span key={x}>{i > 0 && <i>/</i>}<button className={tab === x ? 'on' : ''} onClick={() => setTab(x)}>{x}{x === '후기' && reviews.length > 0 && <small className="tab-count">{reviews.length}</small>}{x === 'NFT' && nftCount > 0 && <small className="tab-count">{nftCount}</small>}</button></span>
          ))}
        </div>
        {tab === '소개' && (
          <div className="p-section">
            {t.careers?.length > 0 && (
              <section><h5>경력</h5>{t.careers.map((x, i) => <p key={i} className="p-line">{x}</p>)}</section>
            )}
            <section><h5>소개</h5><p className="p-about">{t.mine ? (t.about || t.intro) : `${t.intro}. ${t.caption}`}</p></section>
            {t.links?.length > 0 && (
              <section><h5>외부 프로필</h5><div className="p-links">{t.links.map((x) => <a key={x} href={x} target="_blank" rel="noreferrer">🔗 {x.replace(/^https?:\/\//, '')}</a>)}</div></section>
            )}
          </div>
        )}
        {tab === '후기' && reviews.length > 0 && (
          <div className="p-reviews">
            <div className="rv-sum"><b>★ {avg.toFixed(1)}</b><span>후기 {reviews.length}개 · 모두 수강 영수증 NFT로 확인됐어요</span></div>
            {reviews.map((r) => (
              <article key={r.receiptId} className="rv-item">
                <div className="rv-head"><span className="rv-st">{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></span><span className="rv-badge">✓ 수강 영수증 확인됨</span></div>
                <p>{r.text}</p>
                <em>{r.name} · {new Date(r.lessonAt || r.at).getMonth() + 1}월 {new Date(r.lessonAt || r.at).getDate()}일 레슨{r.demo ? ' · 데모' : ''}</em>
              </article>
            ))}
          </div>
        )}
        {tab === 'NFT' && <ShopSection t={t} mine={!!t.mine} connected={connected} onConnect={onConnect} />}
        {tab === '자료' && MATERIALS[t.id] && (
          <div className="p-mats">
            {MATERIALS[t.id].map((m) => (
              <article key={m.title} className="mat-item">
                <span className="mat-ic">{m.kind === 'score' ? '📄' : '🎧'}</span>
                <div><b>{m.title}</b><p>{m.desc}</p></div>
                <span className="mat-lock">🔒 예약 후 공개</span>
              </article>
            ))}
            <p className="mat-note">레슨을 예약한 수강생에게 열려요 · 데모 예시</p>
          </div>
        )}
        {(tab === '자료' && !MATERIALS[t.id]) || (tab === '후기' && reviews.length === 0) ? (
          <div className="p-empty">
            <div>{tab === '후기' ? '☆' : '📄'}</div>
            <b>아직 {tab === '후기' ? '후기가' : '올라온 자료가'} 없어요</b>
            {tab === '후기' && <p>레슨을 마친 수강생만 영수증 NFT로 후기를 남길 수 있어요</p>}
          </div>
        ) : null}
      </div>

      {!t.mine && <div className="profile-actions">
        <button className="ask" onClick={() => onAsk(t)}>💬 상담하기</button>
        <button className="book" onClick={() => onBook(t)}>예약</button>
      </div>}
    </div>
  )
}

function InfoCell({ icon, label, value, sub }) {
  return (
    <div className="p-cell">
      <div className="ic">{icon}</div>
      <span>{label}</span>
      <b>{value}</b>
      <em>{sub}</em>
    </div>
  )
}
