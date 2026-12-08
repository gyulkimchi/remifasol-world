// 선생님 NFT: 누구나 USDC로 살 수 있고, 선생님이 정한 만큼 영수증을 모은 단골은 무료로 받아요
// 영수증은 소각하지 않고, 무료로 받을 때만 '사용 기록'으로 차감해요 (해커톤 데모: 이 기기에 저장)
import { receiptStore } from './store.js'

export const NEED = 10
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f } catch { return f } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* 무시 */ } }

export const KINDS = [
  { v: 'audio', t: '연주 음원', icon: '🎵' },
  { v: 'score', t: '사인 악보', icon: '🎼' },
  { v: 'class', t: '마스터클래스 이용권', icon: '🎓' },
  { v: 'concert', t: '공연 입장권', icon: '🎫' },
  { v: 'custom', t: '직접 입력', icon: '✨' },
]
// 선생님이 '직접 입력'한 종류는 label로 이름을 보여줘요
export const kindOf = (v, label) => {
  const k = KINDS.find((x) => x.v === v) || KINDS[0]
  return v === 'custom' && label ? { ...k, t: label } : k
}

const DEMO = [
  { id: 'demo-ravi-1', teacherId: 'ravi', kind: 'audio', title: '라가 야만 · 새벽 연주 녹음', desc: '바라나시 강가에서 녹음한 40분 라가 연주 음원', price: 15, supply: 30, sold: 7, freeFor: 10, demo: true },
  { id: 'demo-ravi-2', teacherId: 'ravi', kind: 'class', title: '라가 즉흥 마스터클래스 1회', desc: '단골 수강생만 들을 수 있는 60분 심화 레슨', price: 40, supply: 10, sold: 3, freeFor: 20, demo: true },
  { id: 'demo-seoyeon-1', teacherId: 'seoyeon', kind: 'score', title: '가야금 산조 진양조 · 사인 악보', desc: '서연 선생님이 직접 정리하고 사인한 디지털 악보', price: 12, supply: 50, sold: 12, freeFor: 5, demo: true },
  { id: 'demo-marcus-1', teacherId: 'marcus', kind: 'audio', title: '세컨드 라인 브라스 · 거리 연주 녹음', desc: '프렌치 쿼터 퍼레이드에서 녹음한 브라스 밴드 연주 음원', price: 12, supply: 40, sold: 9, freeFor: 8, demo: true },
  { id: 'demo-marcus-2', teacherId: 'marcus', kind: 'class', title: '재즈 즉흥 솔로 마스터클래스 1회', desc: '블루스 12마디 위에서 솔로를 만드는 60분 심화 레슨', price: 45, supply: 10, sold: 2, freeFor: 12, demo: true },
  { id: 'demo-emmy-1', teacherId: 'emmy', kind: 'score', title: '블루그래스 3핑거 롤 · 사인 악보', desc: '에미 선생님이 직접 정리하고 사인한 밴조 롤 패턴 악보', price: 10, supply: 50, sold: 6, freeFor: 6, demo: true },
  { id: 'demo-lucia-1', teacherId: 'lucia', kind: 'audio', title: '솔레아 · 타블라오 라이브 녹음', desc: '세비야 타블라오 무대에서 녹음한 플라멩코 기타 연주 음원', price: 14, supply: 30, sold: 5, freeFor: 8, demo: true },
  { id: 'demo-seoyeon-2', teacherId: 'seoyeon', kind: 'concert', title: '부산 국악 산조의 밤 · 공연 입장권', desc: '서연 선생님이 출연하는 가야금 산조 소극장 공연 1석', price: 20, supply: 40, sold: 11, freeFor: 10, demo: true },
  { id: 'demo-priya-1', teacherId: 'priya', kind: 'audio', title: '틴탈 16박 · 타블라 연습 반주', desc: '속도별로 녹음한 틴탈 반주 음원 6곡', price: 9, supply: 50, sold: 14, freeFor: 5, demo: true },
  { id: 'demo-priya-2', teacherId: 'priya', kind: 'class', title: '타블라 손가락 기술 마스터클래스 1회', desc: '바야·다야 소리 내는 법을 잡아 주는 60분 심화 레슨', price: 35, supply: 10, sold: 4, freeFor: 15, demo: true },
  { id: 'demo-arjun-1', teacherId: 'arjun', kind: 'audio', title: '뭄바이 영화음악 · 사랑기 테마 녹음', desc: '영화음악 세션에서 연주한 사랑기 테마 5곡 음원', price: 12, supply: 30, sold: 6, freeFor: 8, demo: true },
  { id: 'demo-arjun-2', teacherId: 'arjun', kind: 'score', title: '사랑기 활 쓰기 연습곡 · 사인 악보', desc: '아르준 선생님이 정리하고 사인한 활 연습 악보', price: 10, supply: 40, sold: 5, freeFor: 6, demo: true },
  { id: 'demo-minho-1', teacherId: 'minho', kind: 'audio', title: '춘향가 사랑가 · 완창 녹음', desc: '전주 한옥마을 소리방에서 녹음한 사랑가 음원', price: 13, supply: 30, sold: 8, freeFor: 8, demo: true },
  { id: 'demo-minho-2', teacherId: 'minho', kind: 'concert', title: '전주 판소리 한마당 · 공연 입장권', desc: '민호 선생님이 소리하는 판소리 공연 1석', price: 18, supply: 40, sold: 10, freeFor: 10, demo: true },
  { id: 'demo-lucia-2', teacherId: 'lucia', kind: 'class', title: '콤파스 리듬 마스터클래스 1회', desc: '솔레아·불레리아 12박을 손뼉과 기타로 익히는 60분 레슨', price: 38, supply: 10, sold: 3, freeFor: 12, demo: true },
  { id: 'demo-amadou-1', teacherId: 'amadou', kind: 'audio', title: '그리오의 노래 · 코라 연주 녹음', desc: '바마코 마당에서 녹음한 21현 코라 연주 음원', price: 12, supply: 30, sold: 7, freeFor: 8, demo: true },
  { id: 'demo-amadou-2', teacherId: 'amadou', kind: 'score', title: '코라 기본 패턴 · 사인 악보', desc: '아마두 선생님이 정리하고 사인한 코라 오스티나토 악보', price: 10, supply: 40, sold: 4, freeFor: 6, demo: true },
  { id: 'demo-emmy-2', teacherId: 'emmy', kind: 'audio', title: '내슈빌 포치 세션 · 밴조 녹음', desc: '이스트 내슈빌 현관에서 녹음한 블루그래스 밴조 음원', price: 11, supply: 30, sold: 6, freeFor: 8, demo: true },
  { id: 'demo-haruka-1', teacherId: 'haruka', kind: 'audio', title: '교토의 저녁 · 샤미센 연주 녹음', desc: '마치야에서 녹음한 나가우타 샤미센 연주 음원', price: 13, supply: 30, sold: 6, freeFor: 8, demo: true },
  { id: 'demo-haruka-2', teacherId: 'haruka', kind: 'score', title: '샤미센 기본 곡 · 사인 악보', desc: '하루카 선생님이 정리하고 사인한 분카후 악보', price: 10, supply: 40, sold: 5, freeFor: 6, demo: true },
  { id: 'demo-bat-1', teacherId: 'bat', kind: 'audio', title: '초원의 말발굽 · 마두금 연주 녹음', desc: '울란바토르 초원에서 녹음한 마두금 연주 음원', price: 11, supply: 30, sold: 5, freeFor: 8, demo: true },
  { id: 'demo-bat-2', teacherId: 'bat', kind: 'class', title: '마두금 활 소리 마스터클래스 1회', desc: '말 울음 같은 활 기법을 익히는 60분 심화 레슨', price: 32, supply: 10, sold: 2, freeFor: 12, demo: true },
  { id: 'demo-mateo-1', teacherId: 'mateo', kind: 'audio', title: '산텔모의 밤 · 반도네온 탱고 녹음', desc: '탱고 바에서 녹음한 반도네온 탱고 음원', price: 13, supply: 30, sold: 9, freeFor: 8, demo: true },
  { id: 'demo-mateo-2', teacherId: 'mateo', kind: 'concert', title: '산텔모 탱고 밀롱가 · 공연 입장권', desc: '마테오 선생님이 연주하는 탱고 밀롱가 1석', price: 22, supply: 40, sold: 12, freeFor: 10, demo: true },
  { id: 'demo-siobhan-1', teacherId: 'siobhan', kind: 'audio', title: '골웨이 펍 세션 · 피들 릴 녹음', desc: '펍 세션에서 녹음한 아이리시 릴·지그 음원', price: 11, supply: 30, sold: 7, freeFor: 8, demo: true },
  { id: 'demo-siobhan-2', teacherId: 'siobhan', kind: 'score', title: '아이리시 릴 꾸밈음 · 사인 악보', desc: '시오반 선생님이 정리하고 사인한 꾸밈음 악보', price: 9, supply: 40, sold: 6, freeFor: 6, demo: true },
  { id: 'demo-rafael-1', teacherId: 'rafael', kind: 'audio', title: '리우의 오후 · 카바키뉴 쇼루 녹음', desc: '리우 거리에서 녹음한 쇼루·삼바 음원', price: 11, supply: 30, sold: 6, freeFor: 8, demo: true },
  { id: 'demo-rafael-2', teacherId: 'rafael', kind: 'class', title: '삼바 스트로크 마스터클래스 1회', desc: '카바키뉴 삼바 리듬을 익히는 60분 심화 레슨', price: 30, supply: 10, sold: 3, freeFor: 12, demo: true },
  { id: 'demo-nina-1', teacherId: 'nina', kind: 'audio', title: '안데스의 바람 · 케나 연주 녹음', desc: '쿠스코 돌길에서 녹음한 케나 연주 음원', price: 10, supply: 30, sold: 5, freeFor: 8, demo: true },
  { id: 'demo-nina-2', teacherId: 'nina', kind: 'score', title: '안데스 민요 · 케나 사인 악보', desc: '니나 선생님이 정리하고 사인한 케나 악보', price: 8, supply: 40, sold: 4, freeFor: 6, demo: true },
  { id: 'demo-emin-1', teacherId: 'emin', kind: 'audio', title: '보스포루스의 숨 · 네이 연주 녹음', desc: '이스탄불 테라스에서 녹음한 수피 네이 음원', price: 12, supply: 30, sold: 6, freeFor: 8, demo: true },
  { id: 'demo-emin-2', teacherId: 'emin', kind: 'class', title: '네이 호흡 마스터클래스 1회', desc: '네이 첫 소리와 긴 호흡을 익히는 60분 심화 레슨', price: 34, supply: 10, sold: 2, freeFor: 12, demo: true },
  { id: 'demo-kofi-1', teacherId: 'kofi', kind: 'audio', title: '아크라 해변 · 젬베 리듬 녹음', desc: '해변에서 녹음한 서아프리카 젬베 리듬 음원', price: 10, supply: 30, sold: 8, freeFor: 8, demo: true },
  { id: 'demo-kofi-2', teacherId: 'kofi', kind: 'class', title: '젬베 세 가지 소리 마스터클래스 1회', desc: '베이스·톤·슬랩을 익히는 60분 심화 레슨', price: 28, supply: 10, sold: 3, freeFor: 12, demo: true },
  { id: 'demo-yamila-1', teacherId: 'yamila', kind: 'audio', title: '아바나 룸바 · 콩가 녹음', desc: '아바나 골목에서 녹음한 룸바 콩가 음원', price: 11, supply: 30, sold: 7, freeFor: 8, demo: true },
  { id: 'demo-yamila-2', teacherId: 'yamila', kind: 'concert', title: '아바나 룸바 나이트 · 공연 입장권', desc: '야밀라 선생님이 연주하는 룸바 공연 1석', price: 20, supply: 40, sold: 9, freeFor: 10, demo: true },
  { id: 'demo-diego-1', teacherId: 'diego', kind: 'audio', title: '오악사카 마당 · 마림바 녹음', desc: '오악사카에서 녹음한 멕시코 손 마림바 음원', price: 11, supply: 30, sold: 6, freeFor: 8, demo: true },
  { id: 'demo-diego-2', teacherId: 'diego', kind: 'score', title: '멕시코 손 · 마림바 사인 악보', desc: '디에고 선생님이 정리하고 사인한 마림바 악보', price: 9, supply: 40, sold: 4, freeFor: 6, demo: true },
  { id: 'demo-chloe-1', teacherId: 'chloe', kind: 'audio', title: '몽마르트르 왈츠 · 아코디언 녹음', desc: '파리 골목에서 녹음한 뮈제트 아코디언 음원', price: 12, supply: 30, sold: 8, freeFor: 8, demo: true },
  { id: 'demo-chloe-2', teacherId: 'chloe', kind: 'concert', title: '파리 뮈제트의 밤 · 공연 입장권', desc: '클로에 선생님이 연주하는 카페 공연 1석', price: 20, supply: 40, sold: 10, freeFor: 10, demo: true },
]

export const shopStore = {
  items: (teacherId) => [...read('rw-shop', []), ...DEMO].filter((x) => x.teacherId === teacherId).map((x) => ({ ...x, sold: x.sold + (read('rw-sold', {})[x.id] || 0) })),
  add: (item) => { write('rw-shop', [{ ...item, id: `nft-${Date.now()}`, sold: 0 }, ...read('rw-shop', [])]) },
  owned: () => read('rw-owned', []),
}

// 이 선생님 영수증: 전체 / 무료로 쓴 개수 / 남은 개수
export function progressFor(teacherId) {
  const total = receiptStore.all().filter((r) => r.teacherId === teacherId).length
  const used = read('rw-redeem', {})[teacherId] || 0
  return { total, used, left: Math.max(0, total - used) }
}

// mode: 'pay' = USDC로 구매(누구나) / 'free' = 영수증으로 무료(단골)
export function acquire(item, mode) {
  if (item.sold >= item.supply) return false
  if (mode === 'free') {
    const p = progressFor(item.teacherId)
    if (!item.freeFor || p.left < item.freeFor) return false
    write('rw-redeem', { ...read('rw-redeem', {}), [item.teacherId]: p.used + item.freeFor })
  }
  write('rw-sold', { ...read('rw-sold', {}), [item.id]: (read('rw-sold', {})[item.id] || 0) + 1 })
  write('rw-owned', [{ itemId: item.id, teacherId: item.teacherId, title: item.title, kind: item.kind, price: mode === 'free' ? 0 : item.price, free: mode === 'free', at: Date.now() }, ...read('rw-owned', [])])
  return true
}
