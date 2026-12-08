// 데모용 가상 선생님 데이터 (실제 인물 아님)
// wallet: 데모에서는 모든 선생님이 테스트 지갑(Phantom 계정 2)으로 레슨비를 받아요
import { DEMO_TEACHER_WALLET } from './wallet.js'
export const COUNTRIES = {
  한국: ['전체', '서울', '부산', '전주', '광주', '대구', '진주'],
  인도: ['전체', '뉴델리', '뭄바이', '바라나시', '콜카타', '첸나이', '자이푸르'],
  미국: ['전체', '뉴올리언스', '내슈빌', '멤피스', '시카고', '뉴욕', '오스틴'],
  일본: ['전체', '도쿄', '교토', '오사카', '오키나와'],
  중국: ['전체', '베이징', '쑤저우', '시안', '청두'],
  몽골: ['전체', '울란바토르', '홉드'],
  베트남: ['전체', '하노이', '후에', '호찌민'],
  인도네시아: ['전체', '발리', '족자카르타', '자카르타'],
  이란: ['전체', '테헤란', '이스파한', '시라즈'],
  튀르키예: ['전체', '이스탄불', '이즈미르'],
  그리스: ['전체', '아테네', '테살로니키', '크레타'],
  스페인: ['전체', '마드리드', '바르셀로나', '세비야', '그라나다', '헤레스'],
  포르투갈: ['전체', '리스본', '코임브라', '포르투'],
  아일랜드: ['전체', '더블린', '골웨이', '코크'],
  영국: ['전체', '런던', '리버풀', '맨체스터', '에든버러', '글래스고', '인버네스'],
  말리: ['전체', '바마코', '세구', '몹티'],
  세네갈: ['전체', '다카르', '생루이'],
  가나: ['전체', '아크라', '쿠마시', '타말레'],
  쿠바: ['전체', '아바나', '산티아고데쿠바', '마탄사스'],
  자메이카: ['전체', '킹스턴', '몬테고베이'],
  멕시코: ['전체', '멕시코시티', '과달라하라', '베라크루스', '오악사카'],
  브라질: ['전체', '리우데자네이루', '사우바도르', '상파울루'],
  아르헨티나: ['전체', '부에노스아이레스', '코르도바'],
  페루: ['전체', '쿠스코', '리마', '푸노'],
  프랑스: ['전체', '파리', '리옹', '마르세유'],
}

// 나라별 선생님 현지 시간대
export const TIMEZONES = {
  한국: 'Asia/Seoul',
  인도: 'Asia/Kolkata',
  미국: 'America/Chicago',
  일본: 'Asia/Tokyo',
  중국: 'Asia/Shanghai',
  몽골: 'Asia/Ulaanbaatar',
  베트남: 'Asia/Ho_Chi_Minh',
  인도네시아: 'Asia/Jakarta',
  이란: 'Asia/Tehran',
  튀르키예: 'Europe/Istanbul',
  그리스: 'Europe/Athens',
  스페인: 'Europe/Madrid',
  포르투갈: 'Europe/Lisbon',
  아일랜드: 'Europe/Dublin',
  영국: 'Europe/London',
  말리: 'Africa/Bamako',
  세네갈: 'Africa/Dakar',
  가나: 'Africa/Accra',
  쿠바: 'America/Havana',
  자메이카: 'America/Jamaica',
  멕시코: 'America/Mexico_City',
  브라질: 'America/Sao_Paulo',
  아르헨티나: 'America/Argentina/Buenos_Aires',
  페루: 'America/Lima',
  프랑스: 'Europe/Paris',
}

// 한 나라 안에서도 시간대가 다른 도시 (나머지는 나라 시간대를 써요)
export const CITY_TIMEZONES = {
  뉴욕: 'America/New_York',
  발리: 'Asia/Makassar',
  홉드: 'Asia/Hovd',
}
// 선생님(또는 지역)의 현지 시간대
export function tzOf(country, city) { return CITY_TIMEZONES[city] || TIMEZONES[country] }

export const TEACHERS = [
  { id: 'ravi', modes: ['video', 'inperson'], place: '바라나시 아시 가트 근처 음악실', photo: '/avatars/ravi.jpg', bannerImg: '/banners/ravi.svg', who: "3대째 시타르 집안", focus: "라가 기초부터 차근차근", schools: ['바나라스 힌두 대학교'], careers: ['바라나시 음악 축제 연주 10년', '시타르 개인 레슨 15년'], name: '라비', country: '인도', city: '바라나시', instrument: '시타르', intro: '바라나시 3대째 시타르 연주자, 라가 기초부터', caption: '라가 야만의 첫 알랍. 천천히 숨 쉬듯 시작해요.', lang: '영어', price: 25, lessons: 42, banner: '#EBDDCB', wallet: DEMO_TEACHER_WALLET },
  { id: 'priya', modes: ['video', 'inperson'], place: '바라나시 고돌리아 타블라 연습실', photo: '/avatars/priya.jpg', bannerImg: '/banners/priya.svg', who: "바라나시 타블라 연주자", focus: "틴탈 16박 리듬 기초부터", name: '프리야', country: '인도', city: '바라나시', instrument: '타블라', intro: '바라나시 타블라 연주자, 리듬 기초부터', caption: '틴탈 16박, 손가락 끝으로 말하는 리듬.', lang: '영어', price: 22, lessons: 18, banner: '#E4D7C5', wallet: DEMO_TEACHER_WALLET },
  { id: 'arjun', modes: ['video', 'inperson'], place: '뭄바이 반드라 녹음 스튜디오', photo: '/avatars/arjun.jpg', bannerImg: '/banners/arjun.svg', who: "뭄바이 영화음악 세션 연주자", focus: "영화음악 멜로디로 쉽게 시작", name: '아르준', country: '인도', city: '뭄바이', instrument: '사랑기', intro: '뭄바이 영화음악 세션 연주자', lang: '영어', price: 28, lessons: 9, banner: '#ECE5DC', wallet: DEMO_TEACHER_WALLET },
  { id: 'seoyeon', video: 'https://videogen.vidiq.com/3e663b76-1729-4f83-aee6-75e28dd11258/22c4d405-e16a-4734-a985-66136f97d840_minimax-471074784477288_bb6d0d87-95df-43cc-a1c3-4f62977a0ef3.mp4', photo: 'https://ai-thumbnails.s3.amazonaws.com/editor/c164f44f-f793-496d-9ecc-d368cf72bca3/f91453fe-a84e-4fbb-9475-c05400d80d88.jpeg', bannerImg: '/banners/seoyeon.svg', who: "가야금 산조 전문 연주자", focus: "산조 입문, 느린 장단부터", schools: ['부산대학교 한국음악과'], careers: ['부산 국악 단체 단원 6년'], modes: ['video', 'inperson'], place: '부산 수영구 국악 연습실', name: '서연', country: '한국', city: '부산', instrument: '가야금', intro: '부산 국악 단체 출신, 산조 입문', caption: '가야금 산조 진양조, 느린 장단의 깊이.', lang: '한국어·영어', price: 30, lessons: 31, banner: '#EADCD5', wallet: DEMO_TEACHER_WALLET },
  { id: 'minho', photo: 'https://ai-thumbnails.s3.amazonaws.com/editor/c164f44f-f793-496d-9ecc-d368cf72bca3/be442a92-5f2d-420d-8446-900f3f614188.jpeg', bannerImg: '/banners/minho.svg', who: "전주 판소리 이수자", focus: "통성 발성부터 시작", modes: ['video', 'inperson'], place: '전주 한옥마을 소리방', name: '민호', country: '한국', city: '전주', instrument: '판소리', intro: '전주 판소리 이수자, 발성부터', lang: '한국어', price: 32, lessons: 12, banner: '#E6E0D6', wallet: DEMO_TEACHER_WALLET },
  { id: 'jiwoo', modes: ['video', 'inperson'], place: '서울 종로 북촌 국악 연습실', photo: '/avatars/jiwoo.jpg', bannerImg: '/banners/jiwoo.svg', who: "서울 국악관현악단 해금 연주자", focus: "활 잡는 법과 농현(줄 흔들기)부터", schools: ['한국예술종합학교 전통예술원'], careers: ['국악관현악단 해금 단원 7년'], name: '지우', country: '한국', city: '서울', instrument: '해금', intro: '서울 국악관현악단 해금 연주자, 활 잡는 법부터', caption: '두 줄 해금이 우는 소리, 농현 하나로 마음이 흔들려요.', lang: '한국어·영어', price: 28, lessons: 22, banner: '#E7DCE3', wallet: DEMO_TEACHER_WALLET },
  { id: 'doyun', modes: ['video', 'inperson'], place: '대구 중구 근대골목 국악 공방', photo: '/avatars/doyun.jpg', bannerImg: '/banners/doyun.svg', who: "대구 국악단 대금 연주자", focus: "취구에 입술 대고 첫 소리 내기부터", careers: ['대구 국악단 대금 연주 12년'], name: '도윤', country: '한국', city: '대구', instrument: '대금', intro: '대구 국악단 대금 연주자, 첫 소리 내기부터', caption: '대나무 숨결 대금, 청공이 떨리는 맑은 소리.', lang: '한국어', price: 26, lessons: 17, banner: '#DFE6DA', wallet: DEMO_TEACHER_WALLET },
  { id: 'hajun', modes: ['video', 'inperson'], place: '진주 남강 국악 연습실', photo: '/avatars/hajun.jpg', bannerImg: '/banners/hajun.svg', who: "진주 농악 장구 연주자", focus: "덩·기덕·쿵 기본 장단부터", careers: ['진주 지역 농악 공연 9년'], name: '하준', country: '한국', city: '진주', instrument: '장구', intro: '진주 농악 장구 연주자, 기본 장단부터', caption: '남강가에 울리는 굿거리 장단, 어깨가 절로 들썩여요.', lang: '한국어·영어', price: 24, lessons: 20, banner: '#EFE0CC', wallet: DEMO_TEACHER_WALLET },
  { id: 'lucia', photo: '/avatars/lucia.jpg', bannerImg: '/banners/lucia.svg', who: "세비야 타블라오 연주자", focus: "솔레아 콤파스를 손뼉부터", schools: ['세비야 고등 음악원'], modes: ['video', 'inperson'], place: '세비야 트리아나 스튜디오', name: '루시아', country: '스페인', city: '세비야', instrument: '플라멩코 기타', intro: '세비야 타블라오 연주자, 콤파스부터', caption: '솔레아 콤파스 12박, 손뼉부터 같이 쳐요.', lang: '영어·스페인어', price: 27, lessons: 24, banner: '#EBDDCB', wallet: DEMO_TEACHER_WALLET },
  { id: 'amadou', modes: ['video', 'inperson'], place: '바마코 함달라예 음악 마당', photo: '/avatars/amadou.jpg', bannerImg: '/banners/amadou.svg', who: "말리 그리오 집안 코라 연주자", focus: "21현 코라 기본 패턴부터", name: '아마두', country: '말리', city: '바마코', instrument: '코라', intro: '그리오 집안의 코라 연주자', caption: '21현 코라로 부르는 서아프리카의 이야기.', lang: '영어·프랑스어', price: 20, lessons: 18, banner: '#E4D7C5', wallet: DEMO_TEACHER_WALLET },
  { id: 'marcus', modes: ['video', 'inperson'], place: '뉴올리언스 프렌치 쿼터 연습실', photo: 'https://ai-thumbnails.s3.amazonaws.com/editor/c164f44f-f793-496d-9ecc-d368cf72bca3/a5320fe6-8ad9-4480-953d-7bc95af0572f.jpeg', bannerImg: '/banners/marcus.svg', who: "뉴올리언스 브라스 밴드 트럼펫", focus: "스윙 리듬부터 즉흥 솔로까지", schools: ['뉴올리언스 재즈 음악원'], careers: ['프렌치 쿼터 브라스 밴드 트럼펫 12년'], name: '마커스', country: '미국', city: '뉴올리언스', instrument: '재즈 트럼펫', instruments: ['재즈 트럼펫'], intro: '프렌치 쿼터 브라스 밴드 트럼펫 주자, 스윙 리듬부터', caption: '세컨드 라인 그루브, 길거리 퍼레이드처럼 신나게.', lang: '영어', price: 30, lessons: 27, banner: '#E9DCD8', wallet: DEMO_TEACHER_WALLET },
  { id: 'emmy', video: 'https://videogen.vidiq.com/c164f44f-f793-496d-9ecc-d368cf72bca3/0830ca7c-4b04-4e1e-9461-c4bdc762ce84_minimax-471059374440563_fc17a928-22c4-4d66-be44-6c8f5276a2f5.mp4', photo: 'https://ai-thumbnails.s3.amazonaws.com/editor/c164f44f-f793-496d-9ecc-d368cf72bca3/c9bfd239-571c-42c4-8d68-ffedbfa43d5f.jpeg', bannerImg: '/banners/emmy.svg', who: "내슈빌 블루그래스 연주자", focus: "3핑거 롤 패턴부터", modes: ['video', 'inperson'], place: '내슈빌 이스트 블루그래스 스튜디오', name: '에미', country: '미국', city: '내슈빌', instrument: '밴조', intro: '내슈빌 블루그래스 밴조 연주자, 롤 패턴부터', caption: '스크럭스 스타일 3핑거 롤, 손가락이 굴러가요.', lang: '영어', price: 26, lessons: 15, banner: '#E6DFD2', wallet: DEMO_TEACHER_WALLET },
  { id: 'haruka', modes: ['video', 'inperson'], place: '교토 기온 마치야 연습실', photo: '/avatars/haruka.jpg', bannerImg: '/banners/haruka.svg', who: "교토 샤미센 연주자", focus: "바치 잡는 법과 기본 리듬부터", schools: ['교토 시립예술대학 일본전통음악과'], name: '하루카', country: '일본', city: '교토', instrument: '샤미센', intro: '교토 마치야에서 가르치는 샤미센 연주자, 바치 잡는 법부터', caption: '세 줄로 울리는 교토의 저녁, 바치 한 번에 소리가 튀어요.', lang: '일본어·영어', price: 28, lessons: 21, banner: '#E9DADF', wallet: DEMO_TEACHER_WALLET },
  { id: 'bat', modes: ['video', 'inperson'], place: '울란바토르 국립 음악원 연습실', photo: 'https://ai-thumbnails.s3.amazonaws.com/editor/c164f44f-f793-496d-9ecc-d368cf72bca3/9e82601e-07df-4e21-bc3a-c1c24e724175.jpeg', bannerImg: '/banners/bat.svg', who: "몽골 국립 마두금 앙상블 출신", focus: "말 울음 같은 활 소리부터", careers: ['몽골 국립 마두금 앙상블 단원 8년'], name: '바트', country: '몽골', city: '울란바토르', instrument: '마두금', intro: '국립 앙상블 출신 마두금 연주자, 초원의 활 소리부터', caption: '두 줄 마두금으로 그리는 초원의 바람과 말발굽.', lang: '몽골어·영어', price: 22, lessons: 14, banner: '#DCE6D2', wallet: DEMO_TEACHER_WALLET },
  { id: 'mateo', modes: ['video', 'inperson'], place: '부에노스아이레스 산텔모 탱고 바', video: 'https://videogen.vidiq.com/c164f44f-f793-496d-9ecc-d368cf72bca3/9e8bab2d-cf37-4c61-ba63-3203eb79b3e3_minimax-471060314927439_3ea3ac3a-ddab-448b-a3dc-36605b2b1ec3.mp4', photo: 'https://ai-thumbnails.s3.amazonaws.com/editor/c164f44f-f793-496d-9ecc-d368cf72bca3/d074809f-88a9-404e-a4d0-b536d404f83d.jpeg', bannerImg: '/banners/mateo.svg', who: "부에노스아이레스 탱고 반도네온 연주자", focus: "바람통 여닫기와 탱고 리듬부터", careers: ['산텔모 탱고 바 상주 연주 15년'], name: '마테오', country: '아르헨티나', city: '부에노스아이레스', instrument: '반도네온', intro: '산텔모 탱고 바의 반도네온 연주자, 바람통 다루기부터', caption: '반도네온이 숨을 쉬면 탱고가 시작돼요.', lang: '스페인어·영어', price: 30, lessons: 26, banner: '#E8D9CF', wallet: DEMO_TEACHER_WALLET },
  { id: 'siobhan', photo: 'https://ai-thumbnails.s3.amazonaws.com/editor/c164f44f-f793-496d-9ecc-d368cf72bca3/4431a3f6-bc6e-4b2d-a502-d476879aee88.jpeg', bannerImg: '/banners/siobhan.svg', who: "골웨이 펍 세션 피들 연주자", focus: "릴과 지그 리듬, 꾸밈음부터", modes: ['video', 'inperson'], place: '골웨이 라틴 쿼터 세션 펍', name: '시오반', country: '아일랜드', city: '골웨이', instrument: '피들', intro: '골웨이 펍 세션의 피들 연주자, 릴과 지그부터', caption: '펍 세션에서 바로 쓰는 아이리시 릴, 발 구르며 같이 해요.', lang: '영어', price: 24, lessons: 19, banner: '#DDE8D6', wallet: DEMO_TEACHER_WALLET },
  { id: 'rafael', modes: ['video', 'inperson'], place: '리우데자네이루 라파 음악 카페', photo: '/avatars/rafael.jpg', bannerImg: '/banners/rafael.svg', who: "리우데자네이루 쇼루·삼바 연주자", focus: "삼바 리듬 스트로크부터", name: '하파엘', country: '브라질', city: '리우데자네이루', instrument: '카바키뉴', intro: '리우의 쇼루·삼바 카바키뉴 연주자, 리듬 스트로크부터', caption: '작은 네 줄 카바키뉴로 만드는 리우의 삼바 리듬.', lang: '포르투갈어·영어', price: 22, lessons: 17, banner: '#F2E1C8', wallet: DEMO_TEACHER_WALLET },
  { id: 'nina', modes: ['video', 'inperson'], place: '쿠스코 산블라스 음악 공방', video: 'https://videogen.vidiq.com/3e663b76-1729-4f83-aee6-75e28dd11258/434f050d-8c40-4b46-8d8c-4e2f89e564c8_minimax-471082495090783_c84faff1-3687-450f-babf-f68e5760d42d.mp4', photo: '/avatars/nina.jpg', bannerImg: '/banners/nina.svg', who: "쿠스코 안데스 케나 연주자", focus: "입 모양과 첫 소리 내기부터", name: '니나', country: '페루', city: '쿠스코', instrument: '케나', intro: '안데스 케나 연주자, 첫 소리 내기부터', caption: '안데스 산바람 같은 케나 소리, 숨 한 번에 실어 보내요.', lang: '스페인어·영어', price: 20, lessons: 16, banner: '#E6DED2', wallet: DEMO_TEACHER_WALLET },
  { id: 'emin', modes: ['video', 'inperson'], place: '이스탄불 베이오글루 음악실', video: 'https://videogen.vidiq.com/3e663b76-1729-4f83-aee6-75e28dd11258/67934d40-fcc5-419a-b439-62da4cebf9fd_minimax-471083265863937_393b3e6f-1f3b-4e31-ab3d-c28a2790c5ed.mp4', photo: '/avatars/emin.jpg', bannerImg: '/banners/emin.svg', who: "이스탄불 수피 음악 네이 연주자", focus: "숨 고르기와 긴 음 내기부터", name: '에민', country: '튀르키예', city: '이스탄불', instrument: '네이', intro: '이스탄불 수피 음악 네이 연주자, 숨 고르기부터', caption: '보스포루스 저녁, 갈대 피리 네이의 깊은 숨소리.', lang: '튀르키예어·영어', price: 26, lessons: 22, banner: '#ECDCCB', wallet: DEMO_TEACHER_WALLET },
  { id: 'kofi', modes: ['video', 'inperson'], place: '아크라 라바디 해변 드럼 서클', video: 'https://videogen.vidiq.com/3e663b76-1729-4f83-aee6-75e28dd11258/06f3b6f0-bafb-4e8c-afbf-dd2d46660a99_minimax-471082779758938_39686fae-38e5-45d2-9082-4ba7eeed7e8c.mp4', photo: '/avatars/kofi.jpg', bannerImg: '/banners/kofi.svg', who: "아크라 드럼 앙상블 젬베 연주자", focus: "베이스·톤·슬랩 세 가지 소리부터", name: '코피', country: '가나', city: '아크라', instrument: '젬베', intro: '아크라 드럼 앙상블 젬베 연주자, 기본 세 소리부터', caption: '손바닥 하나로 만드는 서아프리카의 리듬, 같이 쳐요.', lang: '영어', price: 20, lessons: 23, banner: '#F0DFC3', wallet: DEMO_TEACHER_WALLET },
  { id: 'yamila', modes: ['video', 'inperson'], place: '아바나 비에하 룸바 연습실', video: 'https://videogen.vidiq.com/3e663b76-1729-4f83-aee6-75e28dd11258/f38313c2-3818-4808-9f18-1bf762a8dfe2_minimax-471082569044066_d0086ddd-bd4a-4e87-b704-99596859ae47.mp4', photo: '/avatars/yamila.jpg', bannerImg: '/banners/yamila.svg', who: "아바나 룸바 콩가 연주자", focus: "툼바오 기본 리듬부터", name: '야밀라', country: '쿠바', city: '아바나', instrument: '콩가', intro: '아바나 룸바 콩가 연주자, 툼바오 리듬부터', caption: '아바나 골목의 룸바, 콩가 두 대로 흥을 올려요.', lang: '스페인어·영어', price: 24, lessons: 20, banner: '#E2EDF2', wallet: DEMO_TEACHER_WALLET },
  { id: 'diego', modes: ['video', 'inperson'], place: '오악사카 센트로 마림바 공방', video: 'https://videogen.vidiq.com/3e663b76-1729-4f83-aee6-75e28dd11258/7e7d48de-3413-4b1c-ac27-fea9221e9554_minimax-471082996814158_9e5b8ba0-9221-46e7-8442-db437fcc3658.mp4', photo: '/avatars/diego.jpg', bannerImg: '/banners/diego.svg', who: "오악사카 전통 마림바 연주자", focus: "말렛 잡는 법과 손 순서부터", name: '디에고', country: '멕시코', city: '오악사카', instrument: '마림바', intro: '오악사카 전통 마림바 연주자, 말렛 잡는 법부터', caption: '나무 건반이 노래하는 멕시코 마림바, 두 손으로 춤추듯.', lang: '스페인어·영어', price: 24, lessons: 18, banner: '#EFD9C4', wallet: DEMO_TEACHER_WALLET },
  { id: 'chloe', modes: ['video', 'inperson'], place: '파리 몽마르트르 카페 연습실', photo: '/avatars/chloe.jpg', bannerImg: '/banners/chloe.svg', who: "파리 뮈제트 아코디언 연주자", focus: "바람통과 왼손 베이스 버튼부터", name: '클로에', country: '프랑스', city: '파리', instrument: '아코디언', intro: '파리 뮈제트 아코디언 연주자, 바람통 다루기부터', caption: '몽마르트르 골목의 왈츠, 아코디언으로 파리를 걸어요.', lang: '프랑스어·영어', price: 28, lessons: 25, banner: '#E6DCE6', wallet: DEMO_TEACHER_WALLET },
]

// ── 내 선생님 페이지 (선생님 지갑으로 연결한 사람이 직접 만든 프로필) ──
// 해커톤 버전: 이 기기에만 저장돼요. 저장하면 TEACHERS 목록에 'me'로 들어가서 찾기·예약·채팅에 함께 나와요.
const MY_KEY = 'rw-my-teacher'
export function getMyTeacher() {
  try { return JSON.parse(localStorage.getItem(MY_KEY)) } catch { return null }
}
function syncMyTeacher(p) {
  const i = TEACHERS.findIndex((t) => t.id === 'me')
  if (i >= 0) TEACHERS.splice(i, 1)
  if (p) TEACHERS.unshift({ ...p, id: 'me', mine: true })
}
export function saveMyTeacher(p) {
  try { localStorage.setItem(MY_KEY, JSON.stringify(p)) } catch { /* 무시 */ }
  syncMyTeacher(p)
}
// 내가 만든 선생님 프로필 지우기
export function removeMyTeacher() {
  try { localStorage.removeItem(MY_KEY) } catch { /* 무시 */ }
  syncMyTeacher(null)
}
syncMyTeacher(getMyTeacher())

// 레슨 방식: 'video'(화상) / 'inperson'(대면). 적혀 있지 않으면 화상만.
export function modesOf(t) { return t?.modes?.length ? t.modes : ['video'] }
export function modeLabel(t) {
  const m = modesOf(t)
  return m.length === 2 ? '대면·화상' : m[0] === 'inperson' ? '대면' : '화상'
}

// 악기 종류: 연주 탭 필터에서 써요. 새 악기를 넣으면 여기에도 한 줄 추가해 주세요.
export const FAMILIES = ['현악기', '관악기', '타악기', '건반', '노래']
const FAMILY_OF = {
  '시타르': '현악기', '샤미센': '현악기', '마두금': '현악기', '피들': '현악기', '카바키뉴': '현악기', '사랑기': '현악기', '가야금': '현악기', '플라멩코 기타': '현악기', '코라': '현악기', '밴조': '현악기',
  '재즈 트럼펫': '관악기', '케나': '관악기', '네이': '관악기',
  '반도네온': '건반', '마림바': '건반', '아코디언': '건반',
  '타블라': '타악기', '젬베': '타악기', '콩가': '타악기',
  '판소리': '노래',
}
export function familyOf(instrument) { return FAMILY_OF[instrument] || '현악기' }
