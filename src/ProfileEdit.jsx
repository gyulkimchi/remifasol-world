import { useState } from 'react'
import TeachPicker from './TeachPicker.jsx'
import PlaceSheet from './PlaceSheet.jsx'

// 선생님 프로필 만들기·수정 (레미파솔 앱 '프로필 수정' 구조)
export default function ProfileEdit({ initial, wallet, onSave, onClose, onDelete }) {
  const [delAsk, setDelAsk] = useState(false)
  const [f, setF] = useState(() => initial || {
    name: '', intro: '', country: '', city: '', instrument: '', instruments: [], price: 25, lang: '한국어·영어', about: '', schools: [], careers: [], links: [], modes: ['video'], place: '', avail: { days: [1, 2, 3, 4, 5], hours: [18, 19, 20, 21] }, banner: '#EADFD3', lessons: 0,
  })
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const [pickOpen, setPickOpen] = useState(false)
  const [placeOpen, setPlaceOpen] = useState(false)
  const teach = f.instruments?.length ? f.instruments : f.instrument ? [f.instrument] : []
  const modes = f.modes || ['video']
  const toggleMode = (m) => set('modes', modes.includes(m) ? modes.filter((x) => x !== m) : [...modes, m])
  const avail = f.avail || { days: [1, 2, 3, 4, 5], hours: [18, 19, 20, 21] }
  const toggleIn = (k, v) => set('avail', { ...avail, [k]: avail[k].includes(v) ? avail[k].filter((x) => x !== v) : [...avail[k], v].sort((a, b) => a - b) })
  const aboutOk = (f.about || '').trim().length >= 20
  const ok = aboutOk && f.country && f.city && avail.days.length > 0 && avail.hours.length > 0 && f.name.trim() && f.intro.trim() && teach.length > 0 && Number(f.price) > 0 && modes.length > 0 && (!modes.includes('inperson') || (f.place || '').trim())

  function save() {
    if (!ok) return
    onSave({ ...f, instruments: teach, instrument: teach[0], avail, modes, price: Number(f.price), caption: f.about || f.intro, wallet })
  }

  return (
    <div className="edit">
      <div className="acc-bar">
        <button className="room-back" aria-label="뒤로" onClick={onClose}>‹</button>
        <h2>{initial ? '프로필 수정' : '프로필 설정'}</h2>
        <span />
      </div>

      <h4 className="edit-label">프로필</h4>
      <div className="pe-card">
        <label className="pe-banner" style={f.bannerImg ? { backgroundImage: `url(${f.bannerImg})` } : undefined}>
          <input type="file" accept="image/*" hidden onChange={async (e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) set('bannerImg', await shrink(x, 1000, 420)) }} />
          {!f.bannerImg && <span className="pe-banner-ph">배너 사진 올리기</span>}
          {f.bannerImg && <button type="button" className="pe-del" onClick={(e) => { e.preventDefault(); set('bannerImg', '') }}>지우기</button>}
        </label>
        <div className="pe-who">
          <label className="pe-photo" style={{ background: f.banner || '#EADFD3' }}>
            <input type="file" accept="image/*" hidden onChange={async (e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) set('photo', await shrink(x, 640, 640)) }} />
            {f.photo ? <img src={f.photo} alt="" /> : <b>{(f.name || '?')[0]}</b>}
            <i className="pe-cam"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg></i>
          </label>
          <div className="pe-name">
            <b>{f.name || '이름'}</b>
            <span>프로필 사진을 눌러 바꿔요</span>
          </div>
        </div>
      </div>

      <h4 className="edit-label">레슨 지역 <span>(먼저 골라 주세요 · 화상으로만 하면 '나라 전체'를 골라도 돼요)</span></h4>
      <div className="edit-box">
        <button type="button" className="edit-row edit-link" onClick={() => setPlaceOpen(true)}>
          <span>나라 · 도시<i>*</i></span>
          <em className={f.country ? '' : 'ph'}>{f.country ? `${f.country} ${f.city}` : '고르기'}</em>
          <b>›</b>
        </button>
      </div>

      <h4 className="edit-label">기본 정보</h4>
      <div className="edit-box">
        <Field label="이름" req><input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="예: 조창호" /></Field>
        <Field label="한 줄 소개" req><input value={f.intro} onChange={(e) => set('intro', e.target.value)} placeholder="예: 베이스 기초부터 재즈까지" /></Field>
      </div>

      <h4 className="edit-label">레슨</h4>
      <div className="edit-box">
        <button type="button" className="edit-row edit-link" disabled={!f.country} onClick={() => setPickOpen(true)}>
          <span>가르치는 악기<i>*</i></span>
          <em className={teach.length ? '' : 'ph'}>{!f.country ? '레슨 지역을 먼저 골라 주세요' : teach.length ? teach.map((x, i) => (i < 2 ? `${x} ★` : x)).join(', ') : '고르기'}</em>
          <b>›</b>
        </button>
        <Field label="레슨비 (1시간)" req>
          <label className="edit-price"><b>$</b><input type="number" inputMode="numeric" min="1" value={f.price} style={{ width: `${Math.max(2, String(f.price).length) + 0.5}ch` }} onChange={(e) => set('price', e.target.value)} /><em>USDC</em></label>
        </Field>
        <div className="edit-row">
          <span>화상 레슨</span>
          <button type="button" className={`switch-btn ${modes.includes('video') ? 'on' : ''}`} onClick={() => toggleMode('video')} aria-label="화상 레슨"><i /></button>
        </div>
        <div className="edit-row">
          <span>대면 레슨</span>
          <button type="button" className={`switch-btn ${modes.includes('inperson') ? 'on' : ''}`} onClick={() => toggleMode('inperson')} aria-label="대면 레슨"><i /></button>
        </div>
        {modes.includes('inperson') && (
          <Field label="레슨 장소" req><input value={f.place || ''} onChange={(e) => set('place', e.target.value)} placeholder="예: 대구 중구 ○○ 연습실" /></Field>
        )}
        <Field label="레슨 언어"><input value={f.lang} onChange={(e) => set('lang', e.target.value)} placeholder="예: 한국어·영어" /></Field>
      </div>

      <h4 className="edit-label">레슨 가능 시간 <span>({f.country} 현지 시간 · 수강생에게는 자기 시간으로 바뀌어 보여요)</span></h4>
      <div className="edit-box avail-box">
        <p>요일</p>
        <div className="avail-chips">
          {'일월화수목금토'.split('').map((d, i) => <button type="button" key={d} className={avail.days.includes(i) ? 'on' : ''} onClick={() => toggleIn('days', i)}>{d}</button>)}
        </div>
        <p>시작 시각</p>
        <div className="avail-chips hours">
          {Array.from({ length: 15 }, (_, i) => i + 8).map((h) => <button type="button" key={h} className={avail.hours.includes(h) ? 'on' : ''} onClick={() => toggleIn('hours', h)}>{h < 12 ? `오전 ${h}` : h === 12 ? '낮 12' : `오후 ${h - 12}`}시</button>)}
        </div>
      </div>

      <h4 className="edit-label">소개</h4>
      <div className="edit-box about-box">
        <p className="ab-title">학력</p>
        <ChipInput value={f.schools || []} onChange={(v) => set('schools', v)} placeholder="학교 이름 쓰고 엔터 (예: 호원대학교)" />
        <p className="ab-help">엔터를 누르면 학교 하나가 칩으로 들어가요 (외국 학교 이름에 띄어쓰기가 있어서 엔터로 했어요)</p>

        <div className="ab-line" />
        <p className="ab-title">경력</p>
        <ListInput value={f.careers || []} onChange={(v) => set('careers', v)} placeholder="예: OO음악학원 강사 5년" />

        <div className="ab-line" />
        <p className="ab-title">소개<i>•</i></p>
        <div className="ab-text">
          <textarea value={f.about} onChange={(e) => set('about', e.target.value)} placeholder="어떤 레슨을 하는지 소개해 주세요 (20자 이상)" rows={4} />
          <span className={aboutOk ? 'ok' : ''}>{(f.about || '').trim().length} / 20자 이상</span>
        </div>
      </div>

      <h4 className="edit-label">외부 프로필 (선택)</h4>
      <LinkInput value={f.links || []} onChange={(v) => set('links', v)} />

      <p className="edit-note">레슨비는 연결한 선생님 지갑으로 받아요 · {wallet.slice(0, 4)}…{wallet.slice(-4)}</p>
      {placeOpen && <PlaceSheet title="레슨 지역" value={f.country ? `${f.country}|${f.city}` : ''} onClose={() => setPlaceOpen(false)} onSelect={(v) => { const [c, ct] = v.split('|'); setF((p) => ({ ...p, country: c, city: ct, ...(c !== p.country ? { instrument: '', instruments: [] } : {}) })); setPlaceOpen(false) }} />}
      {pickOpen && <TeachPicker country={f.country} value={teach} onClose={() => setPickOpen(false)} onDone={(v) => { setF((p) => ({ ...p, instruments: v, instrument: v[0] || '' })); setPickOpen(false) }} />}
      <button className="edit-save" disabled={!ok} onClick={save}>{initial ? '저장하기' : '등록 신청하기'}</button>
      {initial && onDelete && (
        <button type="button" className={`edit-delete${delAsk ? ' ask' : ''}`} onClick={() => (delAsk ? onDelete() : setDelAsk(true))}>
          {delAsk ? '한 번 더 누르면 선생님 프로필이 삭제돼요' : '선생님 프로필 삭제'}
        </button>
      )}
    </div>
  )
}

// 사진을 작게 줄여서(가운데 맞춰 자르기) 저장해요
function shrink(file, w, h) {
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const scale = Math.max(w / img.width, h / img.height)
      const sw = w / scale, sh = h / scale
      const c = document.createElement('canvas'); c.width = w; c.height = h
      c.getContext('2d').drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.78))
    }
    img.onerror = () => { URL.revokeObjectURL(url); resolve('') }
    img.src = url
  })
}

function Field({ label, req, children }) {
  return (
    <label className="edit-row">
      <span>{label}{req && <i>*</i>}</span>
      {children}
    </label>
  )
}

// 학력: 엔터로 칩 추가
function ChipInput({ value, onChange, placeholder }) {
  const [t, setT] = useState('')
  function add() { const v = t.trim(); if (v && !value.includes(v)) onChange([...value, v]); setT('') }
  return (
    <div className="chip-input">
      {value.map((x) => <span key={x} className="chip-x">🎓 {x}<button type="button" aria-label={`${x} 지우기`} onClick={() => onChange(value.filter((y) => y !== x))}>×</button></span>)}
      <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add() } }} onBlur={add} placeholder={value.length ? '학교 더 넣기' : placeholder} />
    </div>
  )
}

// 경력: + 눌러 한 줄씩 추가
function ListInput({ value, onChange, placeholder }) {
  const [t, setT] = useState('')
  function add() { const v = t.trim(); if (v) onChange([...value, v]); setT('') }
  return (
    <div className="list-input">
      {value.map((x, i) => (
        <div key={i} className="li-row"><span>{x}</span><button type="button" aria-label="지우기" onClick={() => onChange(value.filter((_, j) => j !== i))}>×</button></div>
      ))}
      <label className="li-add">
        <button type="button" onClick={add} aria-label="경력 추가">＋</button>
        <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add() } }} placeholder={placeholder} />
      </label>
    </div>
  )
}

// 외부 프로필 링크: 플랫폼을 고르고 아이디만 적으면 주소로 바꿔 저장해요 (최대 8개)
const PLATS = [
  { k: 'instagram', t: '인스타그램', ph: '@아이디', host: 'instagram.com', url: (id) => `https://instagram.com/${id}` },
  { k: 'threads', t: '스레드', ph: '@아이디', host: 'threads.net', url: (id) => `https://threads.net/@${id}` },
  { k: 'x', t: 'X', ph: '@아이디', host: 'x.com', url: (id) => `https://x.com/${id}` },
  { k: 'youtube', t: '유튜브', ph: '@채널', host: 'youtube.com', url: (id) => `https://youtube.com/@${id}` },
  { k: 'tiktok', t: '틱톡', ph: '@아이디', host: 'tiktok.com', url: (id) => `https://tiktok.com/@${id}` },
  { k: 'blog', t: '블로그', ph: 'https:// 주소', raw: true },
  { k: 'web', t: '웹사이트', ph: 'https:// 주소', raw: true },
]
const platOf = (k) => PLATS.find((p) => p.k === k)

export function PlatIcon({ k, size = 18 }) {
  const c = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
  if (k === 'instagram') return <svg {...c}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
  if (k === 'threads') return <svg {...c}><circle cx="12" cy="12" r="4" /><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1" /></svg>
  if (k === 'x') return <svg {...c}><path d="M5 5l14 14M19 5L5 19" /></svg>
  if (k === 'youtube') return <svg {...c}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M10 9l5 3-5 3z" /></svg>
  if (k === 'tiktok') return <svg {...c}><path d="M13 4v11a3 3 0 1 1-3-3" /><path d="M13 4c0 2 2 4 4 4" /></svg>
  if (k === 'blog') return <svg {...c}><path d="M4 20h16" /><path d="M14 5l5 5-8 8H6v-5z" /></svg>
  return <svg {...c}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg>
}

// 저장돼 있던 주소 → (플랫폼, 아이디)
function parseLink(u) {
  const m = PLATS.find((p) => p.host && u.includes(p.host))
  if (!m) return { k: /blog/.test(u) ? 'blog' : 'web', v: u }
  const id = u.split(m.host)[1].replace(/^\/+@?/, '').replace(/\/.*$/, '')
  return { k: m.k, v: id }
}
function toUrl({ k, v }) {
  const p = platOf(k); const x = v.trim()
  if (!x) return ''
  if (p.raw) return /^https?:\/\//.test(x) ? x : `https://${x}`
  return p.url(x.replace(/^@/, ''))
}

function LinkInput({ value, onChange }) {
  const MAX = 8
  const [rows, setRows] = useState(() => value.map(parseLink))
  const [menu, setMenu] = useState(false)
  const update = (next) => { setRows(next); onChange(next.map(toUrl).filter(Boolean)) }
  const used = rows.map((r) => r.k)
  const choices = PLATS.filter((p) => p.raw || !used.includes(p.k))
  return (
    <div className="edit-box link-box">
      {rows.map((r, i) => {
        const p = platOf(r.k)
        return (
          <div key={i} className="lk-row">
            <button type="button" className="lk-minus" aria-label={`${p.t} 지우기`} onClick={() => update(rows.filter((_, j) => j !== i))}>−</button>
            <span className="lk-ic"><PlatIcon k={r.k} /></span>
            <span className="lk-name">{p.t}</span>
            <input value={r.v} placeholder={p.ph} autoFocus={!r.v}
              onChange={(e) => update(rows.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} />
          </div>
        )
      })}
      {rows.length < MAX && (
        <div className="lk-add-wrap">
          <button type="button" className="link-add" onClick={() => setMenu(true)}>
            <b>＋</b><span>링크 추가</span><em>{MAX - rows.length}개 더 가능</em>
          </button>
          {menu && (
            <>
              <div className="lk-scrim" onClick={() => setMenu(false)} />
              <div className="lk-menu" role="menu">
                {choices.map((p) => (
                  <button key={p.k} type="button" role="menuitem" onClick={() => { setMenu(false); update([...rows, { k: p.k, v: '' }]) }}>
                    <PlatIcon k={p.k} size={20} /><span>{p.t}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
