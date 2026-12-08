import { useState } from 'react'
import { TEACHERS } from './teachers.js'
import { explorerTx } from './escrow.js'

// 나의 선생님: 누구에게 배웠는지를 선생님 중심으로 보여줘요
// 레슨을 마칠 때마다 쌓이는 기록(영수증)을 선생님별로 묶어요
export default function MyTeachersTab({ receipts }) {
  const [open, setOpen] = useState(null)

  const groups = []
  for (const r of receipts) {
    let g = groups.find((x) => x.teacherId === r.teacherId)
    if (!g) {
      g = { teacherId: r.teacherId, teacher: TEACHERS.find((t) => t.id === r.teacherId), lessons: [] }
      groups.push(g)
    }
    g.lessons.push(r)
  }
  for (const g of groups) g.lessons.sort((a, b) => a.startTs - b.startTs)

  const countries = new Set(groups.map((g) => g.teacher?.country).filter(Boolean))

  return (
    <>
      <p className="sub">누구에게 배웠는지가 곧 나의 음악 경력이에요</p>
      <div className="summary-box">
        <div><b>{groups.length}명</b><span>선생님</span></div>
        <div><b>{countries.size}개국</b><span>나라</span></div>
        <div><b>{receipts.length}회</b><span>레슨</span></div>
      </div>

      {groups.length === 0 && <p className="empty">레슨을 마치면 이곳에 선생님이 기록돼요</p>}

      <div className="cards">
        {groups.map((g) => {
          const t = g.teacher
          const first = new Date(g.lessons[0].startTs * 1000)
          const isOpen = open === g.teacherId
          return (
            <article key={g.teacherId} className="mentor">
              <button className="mentor-head" onClick={() => setOpen(isOpen ? null : g.teacherId)} aria-expanded={isOpen}>
                <div className="avatar small" style={{ background: t?.banner }}>{t?.photo ? <img className="av-img" src={t.photo} alt="" /> : (t?.name[0] || '?')}</div>
                <div className="mentor-info">
                  <strong>{t ? `${t.name} 선생님` : '선생님'}</strong>
                  <span>{t ? `${t.country} ${t.city} · ${t.instrument}` : ''}</span>
                  <span className="mentor-meta">{g.lessons.length}회 수강 · {first.getFullYear()}.{first.getMonth() + 1} ~ · <em>블록체인 기록 ✓</em></span>
                </div>
                <span className="chev">{isOpen ? '접기' : '기록'}</span>
              </button>
              {isOpen && (
                <ul className="mentor-lessons">
                  {g.lessons.map((r, i) => {
                    const d = new Date(r.startTs * 1000)
                    return (
                      <li key={r.id}>
                        <span>{i + 1}회 · {d.getFullYear()}.{d.getMonth() + 1}.{d.getDate()} · ${r.amount.toFixed(2)}</span>
                        <a href={explorerTx(r.sig)} target="_blank" rel="noreferrer">블록체인에서 확인</a>
                      </li>
                    )
                  })}
                </ul>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}
