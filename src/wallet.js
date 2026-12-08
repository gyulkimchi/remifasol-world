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

// 역할(수강생/선생님) 저장 — 지갑 연결할 때 고른 역할
export function getRole() { try { return JSON.parse(localStorage.getItem('rw-mode')) || 'student' } catch { return 'student' } }
export function setRoleStore(r) { try { localStorage.setItem('rw-mode', JSON.stringify(r)) } catch { /* 무시 */ } }

// 데모 선생님들이 레슨비를 받을 지갑: '선생님'으로 연결한 지갑이 있으면 그 지갑, 없으면 팬텀 계정 2
// 데모 수강생 지갑(팬텀 계정 1)은 절대 선생님 지갑으로 저장하지 않아요 (역할이 뒤바뀌는 문제 방지)
export function demoTeacherWallet() {
  try {
    const v = localStorage.getItem('rw-teacher-wallet')
    return v && v !== 'BVxBSAjVXAfQzPh9LQfA1tmh6osxv8PepPL2Lb5cPm51' ? v : DEMO_TEACHER_WALLET
  } catch { return DEMO_TEACHER_WALLET }
}
export function setDemoTeacherWallet(addr) {
  try {
    if (!addr || addr === 'BVxBSAjVXAfQzPh9LQfA1tmh6osxv8PepPL2Lb5cPm51') { localStorage.removeItem('rw-teacher-wallet'); return }
    localStorage.setItem('rw-teacher-wallet', addr)
  } catch { /* 무시 */ }
}

// 데모 수강생 지갑: 마지막으로 '수강생'으로 연결한 지갑 (선생님 화면에서 이 주소를 보여줘요)
export const DEMO_STUDENT_WALLET = 'BVxBSAjVXAfQzPh9LQfA1tmh6osxv8PepPL2Lb5cPm51'
// 선생님 지갑(팬텀 계정 2)은 절대 수강생 지갑으로 저장하지 않아요
export function demoStudentWallet() {
  try {
    const v = localStorage.getItem('rw-student-wallet')
    return v && v !== DEMO_TEACHER_WALLET && v !== demoTeacherWallet() ? v : DEMO_STUDENT_WALLET
  } catch { return DEMO_STUDENT_WALLET }
}
export function setDemoStudentWallet(addr) {
  try {
    if (!addr || addr === DEMO_TEACHER_WALLET || addr === demoTeacherWallet()) return
    localStorage.setItem('rw-student-wallet', addr)
  } catch { /* 무시 */ }
}
