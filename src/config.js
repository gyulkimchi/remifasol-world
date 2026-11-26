// 블록체인 연결 설정
// PROGRAM_ID: Solana Playground에서 만든 예약금 보관함 프로그램 주소
// USDC_MINT: 데모용 테스트 USDC 토큰 주소 (devnet SOL을 받은 뒤 만들어서 채워요)
// TREASURY: 플랫폼 수수료(10%)를 받을 지갑
export const PROGRAM_ID = '7Hz4J6q3ytJ3BH1bbtva3tZRHhpgZzU6TiEQWyF7h9g1'
export const USDC_MINT = '' // 예: 'Gh9Z…' (비어 있으면 데모 모드로 작동)
export const TREASURY = '2hmQP2dzf3kQ3ZS5hX99o6hW3KiJeTYF8uvL27JijojV' // 운영자(Playground) 지갑
export const USDC_DECIMALS = 6

export const ESCROW_READY = Boolean(PROGRAM_ID && USDC_MINT)
