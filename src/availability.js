// 레슨 가능 시간: 선생님이 '자기 나라 시간'으로 정하고, 수강생은 '내 시간'으로 바뀌어 보여요
import { tzOf } from './teachers.js'

// 데모 선생님들의 가능 요일(0=일 … 6=토)과 시간(현지 시각, 시작 시각 기준)
const DEMO_AVAIL = {
  ravi: { days: [0, 2, 4, 6], hours: [14, 15, 16, 17, 18, 19] },
  priya: { days: [1, 3, 5, 6], hours: [15, 16, 17, 18] },
  arjun: { days: [0, 6], hours: [11, 12, 13, 14] },
  seoyeon: { days: [2, 3, 5, 6], hours: [19, 20, 21] },
  minho: { days: [1, 4, 6], hours: [14, 15, 16, 17] },
  jiwoo: { days: [1, 3, 5, 0], hours: [19, 20, 21] },
  doyun: { days: [2, 4, 6], hours: [10, 11, 12, 13] },
  hajun: { days: [0, 3, 5, 6], hours: [15, 16, 17, 18] },
  lucia: { days: [1, 2, 3, 4, 5], hours: [10, 11, 12, 13] },
  amadou: { days: [0, 5, 6], hours: [12, 13, 14, 15] },
  // 미국(시카고 시간) — 마커스는 현지 저녁, 에미는 현지 이른 아침·저녁
  marcus: { days: [1, 2, 3, 4, 5], hours: [17, 18, 19, 20] },
  emmy: { days: [0, 4, 5, 6], hours: [6, 7, 8, 19, 20] },
  haruka: { days: [1, 3, 5, 6], hours: [18, 19, 20] },
  bat: { days: [0, 2, 4, 6], hours: [10, 11, 12, 13, 14] },
  mateo: { days: [2, 3, 4, 5], hours: [9, 10, 11, 21, 22] },
  siobhan: { days: [0, 1, 3, 6], hours: [11, 12, 13, 14] },
  rafael: { days: [1, 2, 4, 5], hours: [7, 8, 9, 20, 21] },
  nina: { days: [1, 3, 5, 6], hours: [7, 8, 9, 19, 20] },
  emin: { days: [0, 2, 4], hours: [11, 12, 13, 14] },
  kofi: { days: [1, 2, 3, 6], hours: [10, 11, 12, 13] },
  yamila: { days: [2, 4, 5, 6], hours: [7, 8, 18, 19] },
  diego: { days: [0, 1, 3, 5], hours: [8, 9, 19, 20] },
  chloe: { days: [1, 2, 4, 6], hours: [10, 11, 12, 13] },
}
const DEFAULT_AVAIL = { days: [1, 2, 3, 4, 5, 6], hours: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] }

export function availOf(t) { return t?.avail || DEMO_AVAIL[t?.id] || DEFAULT_AVAIL }

// 어떤 순간(Date)이 그 나라에서 몇 요일 몇 시인지
// 시간대별 변환기는 한 번만 만들어서 다시 써요 (매번 새로 만들면 AI에게 보낼 빈 시간 목록을 만드는 데 몇 초가 걸려요)
const FORMATTERS = new Map()
function formatterOf(tz) {
  let f = FORMATTERS.get(tz)
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: 'numeric', hourCycle: 'h23', minute: 'numeric' }); FORMATTERS.set(tz, f) }
  return f
}
function localParts(date, tz) {
  const p = formatterOf(tz).formatToParts(date)
  const get = (k) => p.find((x) => x.type === k)?.value
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')), hour: Number(get('hour')), minute: Number(get('minute')) }
}

// 선생님 현지 시각 기준으로 가능한 슬롯인지 (선생님 현지 정각 기준)
export function isAvailable(t, date) {
  const a = availOf(t)
  const lp = localParts(date, tzOf(t.country, t.city))
  return a.days.includes(lp.day) && a.hours.includes(lp.hour)
}

// 수강생 화면에 보여줄 날짜(오늘부터 n일)와 시간 칸(내 시간 오전 7시~밤 11시, 30분 단위는 시차 맞춤용)
export function slotDays(n = 14) {
  const out = []
  const base = new Date(); base.setHours(0, 0, 0, 0)
  for (let i = 0; i < n; i++) { const d = new Date(base); d.setDate(base.getDate() + i); out.push(d) }
  return out
}

// 내가 이미 예약 요청(수락 대기·확정)한 시각은 빈 시간에서 빼요 (같은 시간 두 번 결제 방지)
function myTaken(teacherId) {
  try {
    const list = JSON.parse(localStorage.getItem('rw-chats') || '{}')[teacherId] || []
    return list.filter((m) => m.type === 'pending' && m.start && ['waiting', 'accepted'].includes(m.status || 'waiting')).map((m) => new Date(m.start).getTime())
  } catch { return [] }
}

// 그 날짜(내 시간)에 선생님이 가능한 시작 시각 목록
export function slotsFor(t, day, taken = []) {
  const out = []
  const now = Date.now()
  const mine = myTaken(t.id)
  // 인도처럼 30분 시차가 있는 나라도 맞도록, 선생님 현지 '정각'이 되는 시각을 찾아요
  for (let m = 7 * 60; m <= 23 * 60; m += 30) {
    const d = new Date(day); d.setHours(0, m, 0, 0)
    const lp = localParts(d, tzOf(t.country, t.city))
    if (lp.minute !== 0) continue
    if (d.getTime() < now + 60 * 60 * 1000) continue // 1시간 이내는 예약 불가
    if (!isAvailable(t, d)) continue
    if (taken.includes(d.getTime()) || mine.includes(d.getTime())) continue
    out.push(d)
  }
  return out
}
