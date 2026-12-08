// 후기: 수강 영수증(NFT)이 있는 사람만, 영수증 하나에 한 번
const KEY = 'rw-reviews'
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] } }
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* 무시 */ } }

// 데모 선생님용 예시 후기 (화면 확인용 · '데모' 표시)
const DEMO = [
  { receiptId: 'demo-r1', teacherId: 'ravi', stars: 5, text: '라가를 처음으로 끝까지 연주해 봤어요. 천천히 숨 쉬듯 가르쳐 주세요.', name: '수강생 8kQ2', at: Date.parse('2026-11-12'), lessonAt: Date.parse('2026-11-10'), demo: true },
  { receiptId: 'demo-r2', teacherId: 'ravi', stars: 4, text: '시차가 있어도 시간 맞추기가 쉬웠어요.', name: '수강생 Zt7a', at: Date.parse('2026-11-03'), lessonAt: Date.parse('2026-11-01'), demo: true },
  { receiptId: 'demo-r3', teacherId: 'seoyeon', stars: 5, text: '가야금 줄 잡는 법부터 차근차근 알려 주셨어요.', name: '수강생 Hq19', at: Date.parse('2026-11-08'), lessonAt: Date.parse('2026-11-06'), demo: true },
  { receiptId: 'demo-r4', teacherId: 'marcus', stars: 5, text: '한국 아침, 미국 저녁에 수업해서 출근 전에 들을 수 있어요. 스윙 리듬이 확 늘었어요.', name: '수강생 Mx42', at: Date.parse('2026-11-20'), lessonAt: Date.parse('2026-11-19'), demo: true },
  { receiptId: 'demo-r11', teacherId: 'priya', stars: 5, text: '틴탈 16박이 손에 붙기 시작했어요. 손가락 모양을 하나하나 잡아 주셨어요.', name: '수강생 en94', at: Date.parse('2026-11-13'), lessonAt: Date.parse('2026-11-12'), demo: true },
  { receiptId: 'demo-r12', teacherId: 'priya', stars: 4, text: '빠르게 치는 것보다 정확하게 치는 법을 배웠어요.', name: '수강생 fej9', at: Date.parse('2026-11-14'), lessonAt: Date.parse('2026-11-13'), demo: true },
  { receiptId: 'demo-r13', teacherId: 'arjun', stars: 5, text: '영화음악 멜로디로 시작해서 지루하지 않았어요.', name: '수강생 qNM6', at: Date.parse('2026-11-15'), lessonAt: Date.parse('2026-11-14'), demo: true },
  { receiptId: 'demo-r14', teacherId: 'arjun', stars: 5, text: '활 쓰는 법을 영상으로 보여 주셔서 이해가 쉬웠어요.', name: '수강생 jgts', at: Date.parse('2026-11-16'), lessonAt: Date.parse('2026-11-15'), demo: true },
  { receiptId: 'demo-r15', teacherId: 'seoyeon', stars: 4, text: '부산 연습실에서 대면으로 들었는데 소리가 확 달라졌어요.', name: '수강생 5MGe', at: Date.parse('2026-11-17'), lessonAt: Date.parse('2026-11-16'), demo: true },
  { receiptId: 'demo-r16', teacherId: 'minho', stars: 5, text: '통성 발성을 처음으로 제대로 해 봤어요. 목이 안 아파요.', name: '수강생 VKFm', at: Date.parse('2026-11-18'), lessonAt: Date.parse('2026-11-17'), demo: true },
  { receiptId: 'demo-r17', teacherId: 'minho', stars: 5, text: '사랑가 한 대목을 끝까지 불렀어요. 장단 설명이 쉬웠어요.', name: '수강생 6xtC', at: Date.parse('2026-11-19'), lessonAt: Date.parse('2026-11-18'), demo: true },
  { receiptId: 'demo-k1', teacherId: 'jiwoo', stars: 5, text: '해금 활 잡는 법이 드디어 편해졌어요. 소리가 덜 긁혀요.', name: '수강생 Tq8L', at: Date.parse('2026-11-20'), lessonAt: Date.parse('2026-11-19'), demo: true },
  { receiptId: 'demo-k2', teacherId: 'doyun', stars: 5, text: '대금 첫 소리가 이렇게 빨리 날 줄 몰랐어요. 호흡 설명이 쉬웠어요.', name: '수강생 8nWd', at: Date.parse('2026-11-21'), lessonAt: Date.parse('2026-11-20'), demo: true },
  { receiptId: 'demo-k3', teacherId: 'hajun', stars: 4, text: '굿거리 장단을 몸으로 익히게 해 주셔서 재밌었어요.', name: '수강생 Rb3K', at: Date.parse('2026-11-22'), lessonAt: Date.parse('2026-11-21'), demo: true },
  { receiptId: 'demo-r18', teacherId: 'lucia', stars: 4, text: '손뼉 콤파스부터 하니까 기타 리듬이 자연스럽게 잡혔어요.', name: '수강생 rbeu', at: Date.parse('2026-11-20'), lessonAt: Date.parse('2026-11-19'), demo: true },
  { receiptId: 'demo-r19', teacherId: 'lucia', stars: 5, text: '세비야 스튜디오에서 대면 레슨, 분위기가 최고였어요.', name: '수강생 2suL', at: Date.parse('2026-11-21'), lessonAt: Date.parse('2026-11-20'), demo: true },
  { receiptId: 'demo-r20', teacherId: 'amadou', stars: 5, text: '21현이 처음엔 어려웠는데 기본 패턴부터 차근차근 알려 주셨어요.', name: '수강생 sA8k', at: Date.parse('2026-11-22'), lessonAt: Date.parse('2026-11-21'), demo: true },
  { receiptId: 'demo-r21', teacherId: 'amadou', stars: 4, text: '코라에 담긴 그리오 이야기까지 들을 수 있었어요.', name: '수강생 EDCN', at: Date.parse('2026-11-23'), lessonAt: Date.parse('2026-11-22'), demo: true },
  { receiptId: 'demo-r22', teacherId: 'marcus', stars: 5, text: '재즈 솔로를 처음으로 혼자 만들어 봤어요.', name: '수강생 RrB4', at: Date.parse('2026-11-24'), lessonAt: Date.parse('2026-11-23'), demo: true },
  { receiptId: 'demo-r23', teacherId: 'emmy', stars: 5, text: '3핑거 롤이 드디어 굴러가요. 느린 템포부터 같이 쳐 주셨어요.', name: '수강생 fWeq', at: Date.parse('2026-11-25'), lessonAt: Date.parse('2026-11-24'), demo: true },
  { receiptId: 'demo-r24', teacherId: 'emmy', stars: 4, text: '블루그래스 곡 하나를 한 달 만에 완성했어요.', name: '수강생 8NkQ', at: Date.parse('2026-11-26'), lessonAt: Date.parse('2026-11-25'), demo: true },
  { receiptId: 'demo-r25', teacherId: 'haruka', stars: 5, text: '바치 잡는 법부터 다시 배우니 소리가 맑아졌어요.', name: '수강생 tUhA', at: Date.parse('2026-11-27'), lessonAt: Date.parse('2026-11-26'), demo: true },
  { receiptId: 'demo-r26', teacherId: 'haruka', stars: 5, text: '교토 이야기도 들려주셔서 수업이 즐거웠어요.', name: '수강생 vFfu', at: Date.parse('2026-11-02'), lessonAt: Date.parse('2026-11-01'), demo: true },
  { receiptId: 'demo-r27', teacherId: 'bat', stars: 4, text: '말 울음 같은 활 소리를 처음 내 봤어요. 신기해요.', name: '수강생 Tcn8', at: Date.parse('2026-11-03'), lessonAt: Date.parse('2026-11-02'), demo: true },
  { receiptId: 'demo-r28', teacherId: 'bat', stars: 5, text: '초원 노래의 숨 쉬는 법까지 알려 주셨어요.', name: '수강생 FySW', at: Date.parse('2026-11-04'), lessonAt: Date.parse('2026-11-03'), demo: true },
  { receiptId: 'demo-r29', teacherId: 'mateo', stars: 5, text: '반도네온 바람통 다루는 법이 이렇게 중요한 줄 몰랐어요.', name: '수강생 3QjU', at: Date.parse('2026-11-05'), lessonAt: Date.parse('2026-11-04'), demo: true },
  { receiptId: 'demo-r30', teacherId: 'mateo', stars: 4, text: '탱고 리듬을 몸으로 느끼게 해 주셨어요.', name: '수강생 BEp4', at: Date.parse('2026-11-06'), lessonAt: Date.parse('2026-11-05'), demo: true },
  { receiptId: 'demo-r31', teacherId: 'siobhan', stars: 5, text: '꾸밈음을 넣으니 릴이 갑자기 아이리시답게 들려요.', name: '수강생 GbG9', at: Date.parse('2026-11-07'), lessonAt: Date.parse('2026-11-06'), demo: true },
  { receiptId: 'demo-r32', teacherId: 'siobhan', stars: 5, text: '펍 세션에서 바로 쓸 곡을 배웠어요.', name: '수강생 UaEB', at: Date.parse('2026-11-08'), lessonAt: Date.parse('2026-11-07'), demo: true },
  { receiptId: 'demo-r33', teacherId: 'rafael', stars: 4, text: '삼바 스트로크가 손에 익었어요. 수업이 정말 신나요.', name: '수강생 9wAP', at: Date.parse('2026-11-09'), lessonAt: Date.parse('2026-11-08'), demo: true },
  { receiptId: 'demo-r34', teacherId: 'rafael', stars: 5, text: '쇼루 곡 하나를 같이 연주해 봤어요.', name: '수강생 PDga', at: Date.parse('2026-11-10'), lessonAt: Date.parse('2026-11-09'), demo: true },
  { receiptId: 'demo-r35', teacherId: 'nina', stars: 5, text: '케나 첫 소리를 내는 데 한참 걸렸는데 입 모양을 잘 잡아 주셨어요.', name: '수강생 ybcE', at: Date.parse('2026-11-11'), lessonAt: Date.parse('2026-11-10'), demo: true },
  { receiptId: 'demo-r36', teacherId: 'nina', stars: 4, text: '안데스 민요 한 곡을 배웠어요. 소리가 시원해요.', name: '수강생 ptN4', at: Date.parse('2026-11-12'), lessonAt: Date.parse('2026-11-11'), demo: true },
  { receiptId: 'demo-r37', teacherId: 'emin', stars: 5, text: '네이는 숨이 전부라는 걸 배웠어요. 명상하는 기분이에요.', name: '수강생 wTXF', at: Date.parse('2026-11-13'), lessonAt: Date.parse('2026-11-12'), demo: true },
  { receiptId: 'demo-r38', teacherId: 'emin', stars: 5, text: '긴 음을 안정적으로 내게 됐어요.', name: '수강생 VXAc', at: Date.parse('2026-11-14'), lessonAt: Date.parse('2026-11-13'), demo: true },
  { receiptId: 'demo-r39', teacherId: 'kofi', stars: 4, text: '베이스·톤·슬랩 소리 구분이 확실해졌어요.', name: '수강생 3HJR', at: Date.parse('2026-11-15'), lessonAt: Date.parse('2026-11-14'), demo: true },
  { receiptId: 'demo-r40', teacherId: 'kofi', stars: 5, text: '수업 내내 웃으면서 쳤어요. 에너지가 대단해요.', name: '수강생 yGAD', at: Date.parse('2026-11-16'), lessonAt: Date.parse('2026-11-15'), demo: true },
  { receiptId: 'demo-r41', teacherId: 'yamila', stars: 5, text: '툼바오 리듬이 드디어 이어져요.', name: '수강생 f6hM', at: Date.parse('2026-11-17'), lessonAt: Date.parse('2026-11-16'), demo: true },
  { receiptId: 'demo-r42', teacherId: 'yamila', stars: 4, text: '쿠바 룸바 이야기까지 들을 수 있어서 좋았어요.', name: '수강생 wnNe', at: Date.parse('2026-11-18'), lessonAt: Date.parse('2026-11-17'), demo: true },
  { receiptId: 'demo-r43', teacherId: 'diego', stars: 5, text: '양손 말렛 순서를 처음부터 잡아 주셨어요.', name: '수강생 jNz4', at: Date.parse('2026-11-19'), lessonAt: Date.parse('2026-11-18'), demo: true },
  { receiptId: 'demo-r44', teacherId: 'diego', stars: 5, text: '마림바 소리가 이렇게 따뜻한 줄 몰랐어요.', name: '수강생 Jcua', at: Date.parse('2026-11-20'), lessonAt: Date.parse('2026-11-19'), demo: true },
  { receiptId: 'demo-r45', teacherId: 'chloe', stars: 4, text: '왼손 베이스 버튼이 헷갈렸는데 그림으로 정리해 주셨어요.', name: '수강생 HbcP', at: Date.parse('2026-11-21'), lessonAt: Date.parse('2026-11-20'), demo: true },
  { receiptId: 'demo-r46', teacherId: 'chloe', stars: 5, text: '파리 왈츠 한 곡을 완성했어요.', name: '수강생 AT6q', at: Date.parse('2026-11-22'), lessonAt: Date.parse('2026-11-21'), demo: true },
]

export const reviewStore = {
  forTeacher: (teacherId) => [...read(), ...DEMO].filter((r) => r.teacherId === teacherId).sort((a, b) => b.at - a.at),
  forReceipt: (receiptId) => read().find((r) => r.receiptId === receiptId),
  add: (r) => { const list = read().filter((x) => x.receiptId !== r.receiptId); list.unshift({ ...r, at: Date.now() }); write(list); window.dispatchEvent(new Event('rw-reviews')) },
}
