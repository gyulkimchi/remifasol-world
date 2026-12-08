// 아래 탭 아이콘 (레미파솔 앱처럼 선 아이콘, 선택되면 채워진 모양)
export default function TabIcon({ id, on }) {
  const p = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: on ? 2.2 : 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  if (id === 'find') return (
    <svg {...p}>
      <circle cx="10.5" cy="10.5" r="6.5" fill={on ? 'currentColor' : 'none'} />
      <path d="M15.5 15.5 20.5 20.5" />
    </svg>
  )
  if (id === 'play') return (
    <svg {...p}>
      <rect x="3" y="4.5" width="18" height="15" rx="3" fill={on ? 'currentColor' : 'none'} />
      <path d="M10 9v6l5-3z" style={on ? { fill: 'var(--tab-bg, #F9F9F9)', stroke: 'var(--tab-bg, #F9F9F9)' } : { fill: 'currentColor' }} strokeWidth="1.2" />
    </svg>
  )
  if (id === 'chat') return (
    <svg {...p}>
      <path d="M3.5 5h12v8.5H8l-3.5 3z" fill={on ? 'currentColor' : 'none'} />
      <path d="M18.5 9h2v9.5l-3-2.5H11v-2.5" />
    </svg>
  )
  if (id === 'ai') return (
    <svg {...p}>
      <path d="M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z" fill={on ? 'currentColor' : 'none'} />
      <path d="M18.5 15.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z" fill="currentColor" strokeWidth="1" />
    </svg>
  )
  if (id === 'lessons') return (
    <svg {...p}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill={on ? 'currentColor' : 'none'} />
      <path d="M8 3v4M16 3v4" />
      <path d="M8.5 13.5l2.5 2.5 4.5-4.5" style={on ? { stroke: 'var(--tab-bg, #F9F9F9)' } : undefined} />
    </svg>
  )
  return (
    <svg {...p}>
      <circle cx="12" cy="8" r="4" fill={on ? 'currentColor' : 'none'} />
      <path d="M4.5 20.5c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6" fill={on ? 'currentColor' : 'none'} />
    </svg>
  )
}
