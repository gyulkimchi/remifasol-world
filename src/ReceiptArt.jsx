import { useId } from 'react'

// 수강 영수증 NFT 그림 — "우표와 소인" 디자인 (팬텀 수집품 탭에 보일 카드)
const EN = {
  한국: 'KOREA',
  인도: 'INDIA',
  미국: 'USA',
  일본: 'JAPAN',
  중국: 'CHINA',
  몽골: 'MONGOLIA',
  베트남: 'VIETNAM',
  인도네시아: 'INDONESIA',
  이란: 'IRAN',
  튀르키예: 'TÜRKIYE',
  그리스: 'GREECE',
  스페인: 'SPAIN',
  포르투갈: 'PORTUGAL',
  아일랜드: 'IRELAND',
  영국: 'UK',
  말리: 'MALI',
  세네갈: 'SENEGAL',
  가나: 'GHANA',
  쿠바: 'CUBA',
  자메이카: 'JAMAICA',
  멕시코: 'MEXICO',
  브라질: 'BRAZIL',
  아르헨티나: 'ARGENTINA',
  페루: 'PERU',
}

// 나라별 우표 색 — 국기 색에서 가져옴 (위 → 가운데 → 아래)
const COLORS = {
  한국: ['#C8323C', '#5A2F6A', '#1F3F8A'],        // 태극 빨강 · 파랑
  인도: ['#D9731C', '#1F3A7A', '#167A3A'],        // 사프란 · 차크라 남색 · 초록
  미국: ['#B22234', '#7A2A55', '#3C3B6E'],
  일본: ['#BC002D', '#8A0F2A', '#3A1A22'],        // 히노마루 빨강
  중국: ['#DE2910', '#C0391A', '#B8860B'],
  몽골: ['#C4272F', '#6A3A6A', '#015197'],
  베트남: ['#DA251D', '#C0471A', '#B8930E'],
  인도네시아: ['#CE1126', '#A30E20', '#6E0A18'],  // 빨강
  이란: ['#239F40', '#8A8A6A', '#DA0000'],
  튀르키예: ['#E30A17', '#B80A16', '#7A0A12'],    // 빨강
  그리스: ['#0D5EAF', '#3A7BC8', '#1A4A8A'],
  스페인: ['#AA151B', '#B8441A', '#C98A12'],      // 빨강 · 노랑
  포르투갈: ['#046A38', '#8A6A1A', '#DA291C'],
  아일랜드: ['#169B62', '#6E8A4A', '#E07B2E'],    // 초록 · 주황
  영국: ['#012169', '#5A2F6A', '#C8102E'],         // 유니언잭 남색 · 빨강
  말리: ['#14853B', '#B8930E', '#CE1126'],        // 초록 · 노랑 · 빨강
  세네갈: ['#00853F', '#B8A40E', '#E31B23'],
  가나: ['#CE1126', '#B8930E', '#006B3F'],
  쿠바: ['#002A8F', '#5A2F7A', '#CF142B'],
  자메이카: ['#009B3A', '#8A8A1A', '#2A2A2A'],
  멕시코: ['#006847', '#7A6A3A', '#CE1126'],
  브라질: ['#009739', '#7A9A1A', '#012169'],      // 초록 · 노랑 · 파랑
  아르헨티나: ['#6FA8DC', '#4F8FC8', '#2E6BA8'],  // 하늘색
  페루: ['#D91023', '#A80E1C', '#6E0A14'],
}
const DEFAULT = ['#4B2F7E', '#40517F', '#3B7C78']

// 우표 크기
const X0 = 6, Y0 = 6, W = 250, H = 322

// 가장자리 톱니(구멍) 위치
function holes() {
  const out = []
  const step = 12.5
  for (let x = X0; x <= X0 + W + 0.1; x += step) { out.push([x, Y0], [x, Y0 + H]) }
  for (let y = Y0 + step; y < Y0 + H - 0.1; y += step) { out.push([X0, y], [X0 + W, y]) }
  return out
}
const HOLES = holes()

export default function ReceiptArt({ r, teacher, size = 220 }) {
  const id = useId().replace(/:/g, '')
  const d = new Date((r?.startTs || Date.now() / 1000) * 1000)
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
  const n = r?.n || 1
  const country = teacher?.country || ''
  const inst = teacher?.instrument || '레슨'
  const [c1, c2, c3] = COLORS[country] || DEFAULT
  const instSize = inst.length > 5 ? 22 : inst.length > 3 ? 26 : 32

  return (
    <svg className="receipt-art" width={size} height={size} viewBox="0 0 340 340" role="img"
      aria-label={`${teacher?.name || ''} 선생님 ${inst} 수강 영수증 NFT No.${n}`}>
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c1} />
          <stop offset=".55" stopColor={c2} />
          <stop offset="1" stopColor={c3} />
        </linearGradient>
        <mask id={`perf${id}`}>
          <rect x={X0} y={Y0} width={W} height={H} fill="#fff" />
          {HOLES.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.2" fill="#000" />)}
        </mask>
        <filter id={`sh${id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity=".18" />
        </filter>
      </defs>

      {/* 네모칸 (우표를 담는 카드) */}
      <rect x="0" y="0" width="340" height="340" rx="18" fill="#F3F1EC" />
      <rect x="0.5" y="0.5" width="339" height="339" rx="18" fill="none" stroke="#E2DED6" />

      <g transform="translate(57 24) scale(.85)">
      {/* 흰 우표 종이 (톱니 가장자리) */}
      <g filter={`url(#sh${id})`}>
        <rect x={X0} y={Y0} width={W} height={H} fill="#FFFFFF" mask={`url(#perf${id})`} />
      </g>

      {/* 그림 영역 */}
      <rect x="20" y="20" width="222" height="294" fill={`url(#bg${id})`} />
      <rect x="20.5" y="20.5" width="221" height="293" fill="none" stroke="#2A2340" strokeOpacity=".5" />

      {/* 나라 */}
      <text x="34" y="46" fill="#fff" fontSize="13" fontWeight="800" letterSpacing="2.5">{EN[country] || country}</text>
      <text x="34" y="62" fill="#fff" fontSize="10" opacity=".9">{country}</text>

      {/* 몇 번째 레슨 */}
      <text x="228" y="52" fill="#fff" fontSize="26" fontWeight="800" textAnchor="end">{n}</text>
      <text x="228" y="66" fill="#fff" fontSize="7.5" fontWeight="700" letterSpacing="1.5" textAnchor="end">LESSON</text>

      {/* 음표 */}
      <g fill="#fff">
        <ellipse cx="120" cy="172" rx="15" ry="13" />
        <rect x="128" y="112" width="8" height="62" />
        <rect x="128" y="112" width="34" height="16" />
      </g>

      {/* 악기 · 선생님 */}
      <text x="34" y="270" fill="#fff" fontSize={instSize} fontWeight="800">{inst}</text>
      <text x="34" y="292" fill="#fff" fontSize="9" opacity=".95">{teacher ? `${teacher.name} 선생님 · REMIFASOL WORLD` : 'REMIFASOL WORLD'}</text>

      {/* 소인 (도장) */}
      <g transform="rotate(-14 206 280)">
        <circle cx="206" cy="280" r="33" fill="#B9C3BF" fillOpacity=".55" stroke="#3B3F44" strokeWidth="1.4" />
        <circle cx="206" cy="280" r="27" fill="none" stroke="#3B3F44" strokeWidth=".6" strokeOpacity=".6" />
        <text x="206" y="266" fill="#3B3F44" fontSize="6.5" fontWeight="700" letterSpacing="1.2" textAnchor="middle">REMIFASOL</text>
        <text x="206" y="283" fill="#3B3F44" fontSize="9.5" fontWeight="800" textAnchor="middle">{date}</text>
        <text x="206" y="297" fill="#3B3F44" fontSize="6" fontWeight="700" letterSpacing=".8" textAnchor="middle">No.{n} · SOLANA</text>
      </g>
      {/* 소인 물결선 */}
      <g fill="none" stroke="#3B3F44" strokeWidth="1.3" strokeLinecap="round">
        <path d="M238 262 q9 -4 18 -6 t18 -6" />
        <path d="M240 270 q9 -4 18 -6 t18 -6" />
        <path d="M241 278 q9 -4 18 -6 t16 -5" />
      </g>
      </g>
    </svg>
  )
}
