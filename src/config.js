// 블록체인 연결 설정
// PROGRAM_ID: Solana Playground에서 만든 예약금 보관함 프로그램 주소
// USDC_MINT: 데모용 테스트 USDC 토큰 주소 (devnet SOL을 받은 뒤 만들어서 채워요)
// TREASURY: 플랫폼 수수료(10%)를 받을 지갑
export const PROGRAM_ID = 'FzMrbTpmPPTrAEGf7cmuvRPDnxwxLg9xXtCpVGA8nEut' // 2026-11-27 v3 (선생님 출석 + 수강생 완료, 거절 즉시 환불)
export const USDC_MINT = 'BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt' // 시험용 USDC (devnet, 2026-11-27 생성)
export const TREASURY = '2hmQP2dzf3kQ3ZS5hX99o6hW3KiJeTYF8uvL27JijojV' // 운영자(Playground) 지갑
export const USDC_DECIMALS = 6

export const ESCROW_READY = Boolean(PROGRAM_ID && USDC_MINT)
