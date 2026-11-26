// 지갑·네트워크 관련 도우미
import { LAMPORTS_PER_SOL, clusterApiUrl } from '@solana/web3.js'

// 테스트 네트워크(devnet)에만 연결해요. 진짜 돈은 쓰지 않아요.
export const DEVNET_ENDPOINT = clusterApiUrl('devnet')

// 데모용 테스트 지갑 (Phantom 계정 2 = 선생님 역할)
export const DEMO_TEACHER_WALLET = '6VK2PA8BLfcvrAviV8fBoRUnhS4iZn1ytiopvWDFFyWh'

export async function getSolBalance(connection, publicKey) {
  const lamports = await connection.getBalance(publicKey)
  return lamports / LAMPORTS_PER_SOL
}

export function shortAddress(address) {
  const s = address.toString()
  return `${s.slice(0, 4)}…${s.slice(-4)}`
}
