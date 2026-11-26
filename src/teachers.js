// 데모용 가상 선생님 데이터 (실제 인물 아님)
// wallet: 데모에서는 모든 선생님이 테스트 지갑(Phantom 계정 2)으로 레슨비를 받아요
import { DEMO_TEACHER_WALLET } from './wallet.js'
export const COUNTRIES = {
  인도: ['전체', '뉴델리', '뭄바이', '바라나시'],
  한국: ['전체', '서울', '부산', '전주'],
  스페인: ['전체', '마드리드', '바르셀로나', '세비야'],
  말리: ['전체', '바마코'],
}

// 나라별 선생님 현지 시간대
export const TIMEZONES = {
  인도: 'Asia/Kolkata',
  한국: 'Asia/Seoul',
  스페인: 'Europe/Madrid',
  말리: 'Africa/Bamako',
}

export const TEACHERS = [
  { id: 'ravi', name: '라비', country: '인도', city: '바라나시', instrument: '시타르', intro: '바라나시 3대째 시타르 연주자, 라가 기초부터', caption: '라가 야만의 첫 알랍. 천천히 숨 쉬듯 시작해요.', lang: '영어', price: 25, lessons: 42, banner: '#EBDDCB', wallet: DEMO_TEACHER_WALLET },
  { id: 'priya', name: '프리야', country: '인도', city: '바라나시', instrument: '타블라', intro: '바라나시 타블라 연주자, 리듬 기초부터', caption: '틴탈 16박, 손가락 끝으로 말하는 리듬.', lang: '영어', price: 22, lessons: 18, banner: '#E4D7C5', wallet: DEMO_TEACHER_WALLET },
  { id: 'arjun', name: '아르준', country: '인도', city: '뭄바이', instrument: '사랑기', intro: '뭄바이 영화음악 세션 연주자', lang: '영어', price: 28, lessons: 9, banner: '#ECE5DC', wallet: DEMO_TEACHER_WALLET },
  { id: 'seoyeon', name: '서연', country: '한국', city: '부산', instrument: '가야금', intro: '부산 국악 단체 출신, 산조 입문', caption: '가야금 산조 진양조, 느린 장단의 깊이.', lang: '한국어·영어', price: 30, lessons: 31, banner: '#EADCD5', wallet: DEMO_TEACHER_WALLET },
  { id: 'minho', name: '민호', country: '한국', city: '전주', instrument: '판소리', intro: '전주 판소리 이수자, 발성부터', lang: '한국어', price: 32, lessons: 12, banner: '#E6E0D6', wallet: DEMO_TEACHER_WALLET },
  { id: 'lucia', name: '루시아', country: '스페인', city: '세비야', instrument: '플라멩코 기타', intro: '세비야 타블라오 연주자, 콤파스부터', caption: '솔레아 콤파스 12박, 손뼉부터 같이 쳐요.', lang: '영어·스페인어', price: 27, lessons: 24, banner: '#EBDDCB', wallet: DEMO_TEACHER_WALLET },
  { id: 'amadou', name: '아마두', country: '말리', city: '바마코', instrument: '코라', intro: '그리오 집안의 코라 연주자', caption: '21현 코라로 부르는 서아프리카의 이야기.', lang: '영어·프랑스어', price: 20, lessons: 18, banner: '#E4D7C5', wallet: DEMO_TEACHER_WALLET },
]
