import { useState, useRef, useEffect } from 'react'
import { TEACHERS, FAMILIES, familyOf } from './teachers.js'
import { soon } from './soon.js'

// 연주 탭: 레미파솔 앱처럼 화면 가득 세로로 넘기는 연주 영상
// 지금은 영상 자리만 있어요. 나중에 선생님이 올린 실제 연주 영상으로 바꿔요.
const I = { width: 30, height: 30, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }

export default function PlayTab({ covered, onOpenTeacher, onAsk }) {
  const all = TEACHERS.filter((t) => t.caption && t.video).sort((a, b) => (b.video ? 1 : 0) - (a.video ? 1 : 0)) // 영상 있는 선생님 먼저
  // 악기가 많아져도 목록이 길어지지 않게, 악기 이름 대신 '종류'로 골라요 (영상이 있는 종류만)
  const kinds = ['모든 악기', ...FAMILIES.filter((f) => all.some((t) => familyOf(t.instrument) === f))]
  const [filter, setFilter] = useState('모든 악기')
  // 연주 탭에 들어오면 소리가 먼저 나와요. 브라우저가 소리 자동재생을 막는 경우에만 음소거로 바꿔요
  const [muted, setMuted] = useState(false)
  const mutedRef = useRef(false)
  mutedRef.current = muted
  // 선생님 프로필을 열면 영상을 일시정지하고, 닫고 돌아오면 보던 곳부터 다시 재생해요
  const feedRef = useRef(null)
  // 악기 종류를 바꾸면 항상 첫 번째 영상부터 보여줘요
  useEffect(() => { feedRef.current?.scrollTo({ top: 0 }) }, [filter])
  // 연주 탭에 있는 동안은 뒤쪽 페이지가 같이 스크롤되지 않게 막아요 (화면이 밀려 올라가는 문제)
  useEffect(() => {
    const html = document.documentElement, body = document.body
    const prev = [html.style.overflow, body.style.overflow]
    html.style.overflow = 'hidden'; body.style.overflow = 'hidden'
    window.scrollTo(0, 0)
    return () => { html.style.overflow = prev[0]; body.style.overflow = prev[1] }
  }, [])
  const coveredRef = useRef(false)
  const activeRef = useRef(null) // 프로필을 열 때 재생 중이던 영상
  coveredRef.current = !!covered
  useEffect(() => {
    if (covered) {
      // 재생 중이던 영상을 기억해 두고 일시정지
      activeRef.current = [...document.querySelectorAll('.reel-media')].filter((v) => !v.paused)
      activeRef.current.forEach((v) => v.pause())
      return
    }
    const list = activeRef.current || []
    activeRef.current = null
    // 프로필이 사라진 다음 화면이 그려진 뒤에 보던 곳부터 다시 재생해요
    const id = setTimeout(() => list.forEach((v) => { v.muted = mutedRef.current; v.play().catch(() => { v.muted = true; v.play().catch(() => {}) }) }), 80)
    return () => clearTimeout(id)
  }, [covered])
  function toggleSound() {
    const next = !muted
    setMuted(next)
    // 버튼을 누른 순간 지금 보이는 영상에 바로 적용해요 (터치 순간이라 소리 재생이 허용돼요)
    document.querySelectorAll('.reel-media').forEach((v) => { v.muted = next; if (!next && !v.paused) v.play().catch(() => {}) })
  }
  const clips = filter === '모든 악기' ? all : all.filter((t) => familyOf(t.instrument) === filter)

  return (
    <div className="reel">
      <div className="reel-top">
        <label className="reel-filter">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M7 12h10M10 17h4" /></svg>
          <span>{filter}</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="악기 종류 고르기">
            {kinds.map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
        <button className="reel-sound" aria-label={muted ? '소리 켜기' : '소리 끄기'} onClick={toggleSound}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9h4l5-4v14l-5-4H4z" />{muted
            ? <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            : <path d="M16.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}</svg>
        </button>
      </div>

      <div className="reel-feed" ref={feedRef}>
        {clips.map((t) => <Clip key={t.id} t={t} muted={muted} mutedRef={mutedRef} coveredRef={coveredRef} onBlocked={() => setMuted(true)} onToggleSound={toggleSound} onOpen={() => onOpenTeacher(t)} onAsk={() => onAsk(t)} />)}
      </div>
    </div>
  )
}

function Clip({ t, muted, mutedRef, coveredRef, onBlocked, onToggleSound, onOpen, onAsk }) {
  const [flash, setFlash] = useState(0)
  // 영상 화면을 터치하면 소리 켜기/끄기 (버튼·프로필·재생 막대를 누른 경우는 제외)
  function tapScreen(e) {
    if (e.target.closest('button, a, .reel-rail, .reel-info, .reel-seek')) return
    onToggleSound()
    setFlash((n) => n + 1)
  }
  const vref = useRef(null)
  // 화면에 보이는 영상만 재생하고, 넘기면 멈춰요
  useEffect(() => {
    const v = vref.current
    if (!v) return
    const io = new IntersectionObserver(([e]) => {
      // 다른 영상으로 넘기면 멈추고 처음(0초)으로 돌려놔요 → 다시 돌아오면 처음부터 봐요
      if (coveredRef.current) return // 프로필이 덮고 있을 때는 멈추거나 처음으로 돌리지 않아요
      if (!e.isIntersecting) { v.pause(); v.currentTime = 0; return }
      v.muted = mutedRef.current
      v.play().catch(() => {
        // 소리 켠 재생을 브라우저가 막으면: 음소거로 바꿔서라도 영상은 보여줘요
        v.muted = true
        onBlocked()
        v.play().catch(() => {})
      })
    }, { threshold: 0.6 })
    io.observe(v)
    return () => io.disconnect()
  }, [])
  // 소리 버튼을 누르면 모든 영상에 같이 적용 (React는 muted 속성을 바로 안 바꿔서 직접 넣어요)
  useEffect(() => { if (vref.current) vref.current.muted = muted }, [muted])
  const [liked, setLiked] = useState(false)
  const [saved, setSaved] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const likes = Math.round(t.lessons * 3.4) + (liked ? 1 : 0)

  async function share() {
    const text = `${t.name} 선생님의 ${t.instrument} 연주 · 레미파솔 월드`
    try { if (navigator.share) await navigator.share({ title: '레미파솔 월드', text, url: location.href }); else await navigator.clipboard.writeText(`${text} ${location.href}`) } catch { /* 취소 */ }
  }

  return (
    <section className="reel-clip" onClick={tapScreen}>
      <div className="reel-video" style={{ background: `radial-gradient(120% 80% at 50% 35%, ${t.banner} 0%, #5A4A3E 45%, #14171C 100%)` }}>
        {t.video
          ? <video ref={vref} className="reel-media" src={t.video} poster={t.photo} loop playsInline preload="metadata" />
          : <span>[{t.instrument} 연주 영상 자리 · 예시]</span>}
      </div>
      <div className="reel-shade" />
      {flash > 0 && (
        <div key={flash} className="reel-flash" aria-hidden="true">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M4 9h4l5-4v14l-5-4H4z" />{muted
            ? <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            : <path d="M16.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}</svg>
        </div>
      )}

      <div className="reel-rail">
        <button className={liked ? 'liked' : ''} onClick={() => setLiked(!liked)} aria-label="좋아요">
          <svg {...I} fill={liked ? '#E5484D' : 'none'} stroke={liked ? '#E5484D' : 'currentColor'}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
          <span>{likes}</span>
        </button>
        <button aria-label="댓글" onClick={() => soon('댓글은 준비 중이에요')}><svg {...I}><path d="M4 5h16v11H8l-4 3z" /><path d="M8 9h8M8 12h5" /></svg><span>댓글</span></button>
        <button aria-label="문의 (선생님과 채팅)" onClick={onAsk}><svg {...I}><path d="M4 5h16v11H8l-4 3z" /></svg><span>문의</span></button>
        <button onClick={share} aria-label="공유"><svg {...I}><path d="M12 3v12M8 7l4-4 4 4" /><path d="M5 12v8h14v-8" /></svg><span>공유</span></button>
        <button onClick={() => setSaved(!saved)} aria-label="저장"><svg {...I} fill={saved ? 'currentColor' : 'none'}><path d="M7 4h10v16l-5-4-5 4z" /></svg><span>저장</span></button>
      </div>

      <div className="reel-info" onClick={onOpen} role="button" aria-label={`${t.name} 선생님 프로필 보기`}>
        <div className="reel-who">
          <button className="reel-avatar" aria-label={`${t.name} 선생님 프로필`}>{t.photo ? <img className="av-img" src={t.photo} alt="" /> : t.name[0]}</button>
          <strong>{t.name}</strong>
          <button className={`reel-sub ${subscribed ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); setSubscribed(!subscribed) }}>{subscribed ? '구독중' : '구독'}</button>
        </div>
        <p className="reel-caption">{t.caption}</p>
        {t.video && <p className="reel-ai">AI로 만든 예시 영상</p>}
        <p className="reel-meta">♪ {t.instrument} · {t.country} {t.city}</p>
        {t.video
          ? <Seek vref={vref} />
          : <div className="reel-progress still"><i /></div>}
      </div>
    </section>
  )
}

// 재생 막대: 누르거나 끌어서 보고 싶은 곳으로 옮겨요
function Seek({ vref }) {
  const [p, setP] = useState(0)
  const [drag, setDrag] = useState(false)
  const bar = useRef(null)
  useEffect(() => {
    const v = vref.current
    if (!v) return
    const on = () => { if (v.duration) setP(v.currentTime / v.duration) }
    v.addEventListener('timeupdate', on)
    return () => v.removeEventListener('timeupdate', on)
  }, [vref])
  function seekTo(e) {
    const v = vref.current, r = bar.current?.getBoundingClientRect()
    if (!v || !r || !v.duration) return
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    v.currentTime = f * v.duration
    setP(f)
  }
  return (
    <div
      ref={bar}
      className={`reel-seek ${drag ? 'drag' : ''}`}
      role="slider" aria-label="재생 위치" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); seekTo(e) }}
      onPointerMove={(e) => { if (drag) seekTo(e) }}
      onPointerUp={(e) => { e.stopPropagation(); setDrag(false) }}
      onPointerCancel={() => setDrag(false)}
    >
      <span className="reel-seek-track"><i style={{ width: `${p * 100}%` }} /><b style={{ left: `${p * 100}%` }} /></span>
    </div>
  )
}
