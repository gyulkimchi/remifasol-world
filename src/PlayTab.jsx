import { TEACHERS } from './teachers.js'

// 연주 탭: 세로로 넘기는 연주 영상 + 바로 예약
// 지금은 영상 자리만 있어요. 나중에 선생님이 올린 실제 연주 영상(유튜브 등)으로 바꿔요.
export default function PlayTab({ onPick }) {
  const clips = TEACHERS.filter((t) => t.caption)
  return (
    <div className="feed">
      {clips.map((t) => (
        <section key={t.id} className="clip">
          <div className="clip-video" style={{ background: `linear-gradient(160deg, ${t.banner} 0%, #3A2E26 55%, #14171C 100%)` }}>
            <span>[연주 영상 자리 · 예시]</span>
          </div>
          <div className="clip-info">
            <div className="clip-who">
              <div className="clip-avatar">{t.name[0]}</div>
              <strong>{t.name} 선생님</strong>
            </div>
            <p className="clip-caption">{t.caption}</p>
            <p className="clip-meta">{t.country} · {t.city} · {t.instrument} · {t.lang} 레슨</p>
            <button className="clip-book" onClick={() => onPick(t)}>이 선생님에게 배우기 · ${t.price} / 30분</button>
          </div>
        </section>
      ))}
      <p className="note">영상과 선생님은 모두 데모용 예시예요</p>
    </div>
  )
}
