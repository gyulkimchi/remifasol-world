// 예약금 보관함 프로그램과 대화하는 코드
// (Anchor 클라이언트 없이 @solana/web3.js 만으로 명령을 만들어요)
import {
  PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY, Transaction, TransactionInstruction,
} from '@solana/web3.js'
import { Buffer } from 'buffer'
import { PROGRAM_ID, USDC_MINT, TREASURY, USDC_DECIMALS } from './config.js'

export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')
export const ATA_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hGZbsiqW5xWH25efTNsLJA8knL')

const programId = () => new PublicKey(PROGRAM_ID)
const mintKey = () => new PublicKey(USDC_MINT)
const enc = new TextEncoder()

// ── 도우미 ──
async function discriminator(name) {
  const hash = await crypto.subtle.digest('SHA-256', enc.encode(`global:${name}`))
  return new Uint8Array(hash).slice(0, 8)
}

function u64le(n) {
  const b = new Uint8Array(8)
  new DataView(b.buffer).setBigUint64(0, BigInt(n), true)
  return b
}

function i64le(n) {
  const b = new Uint8Array(8)
  new DataView(b.buffer).setBigInt64(0, BigInt(n), true)
  return b
}

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0))
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}

export function toUnits(dollars) {
  return Math.round(dollars * 10 ** USDC_DECIMALS)
}

export function fromUnits(units) {
  return Number(units) / 10 ** USDC_DECIMALS
}

// ── 주소 계산 (PDA) ──
export function configPda() {
  return PublicKey.findProgramAddressSync([enc.encode('config')], programId())[0]
}

export function bookingPda(student, teacher, bookingId) {
  return PublicKey.findProgramAddressSync(
    [enc.encode('booking'), student.toBuffer(), teacher.toBuffer(), u64le(bookingId)],
    programId(),
  )[0]
}

export function vaultPda(booking) {
  return PublicKey.findProgramAddressSync([enc.encode('vault'), booking.toBuffer()], programId())[0]
}

// 지갑의 USDC 주머니(연관 토큰 계정) 주소
export function usdcAccountOf(owner) {
  return PublicKey.findProgramAddressSync(
    [owner.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mintKey().toBuffer()],
    ATA_PROGRAM_ID,
  )[0]
}

const meta = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable })

// ── 1) 예약하기 ──
export async function buildCreateBooking({ student, teacher, bookingId, amountUnits, startTs }) {
  const booking = bookingPda(student, teacher, bookingId)
  const data = concat(await discriminator('create_booking'), u64le(bookingId), u64le(amountUnits), i64le(startTs))
  const ix = new TransactionInstruction({
    programId: programId(),
    keys: [
      meta(booking, false, true),
      meta(vaultPda(booking), false, true),
      meta(student, true, true),
      meta(teacher, false, false),
      meta(mintKey(), false, false),
      meta(usdcAccountOf(student), false, true),
      meta(TOKEN_PROGRAM_ID, false, false),
      meta(SystemProgram.programId, false, false),
      meta(SYSVAR_RENT_PUBKEY, false, false),
    ],
    data: Buffer.from(data),
  })
  return { tx: new Transaction().add(ix), booking }
}

// ── 2) 선생님 출석 ──
export async function buildCheckIn({ booking, teacher }) {
  const ix = new TransactionInstruction({
    programId: programId(),
    keys: [meta(booking, false, true), meta(teacher, true, false)],
    data: Buffer.from(await discriminator('check_in')),
  })
  return new Transaction().add(ix)
}

// ── 3) 완료하기 / 시간 경과 수령 ──
export async function buildSettle({ name, booking, caller, student, teacher }) {
  const ix = new TransactionInstruction({
    programId: programId(),
    keys: [
      meta(booking, false, true),
      meta(vaultPda(booking), false, true),
      meta(caller, true, false),
      meta(student, false, true),
      meta(teacher, false, false),
      meta(mintKey(), false, false),
      meta(usdcAccountOf(teacher), false, true),
      meta(configPda(), false, false),
      meta(usdcAccountOf(new PublicKey(TREASURY)), false, true),
      meta(TOKEN_PROGRAM_ID, false, false),
    ],
    data: Buffer.from(await discriminator(name)), // 'complete' 또는 'claim_after_timeout'
  })
  return new Transaction().add(ix)
}

// ── 4) 취소·환불 ──
export async function buildRefund({ booking, student }) {
  const ix = new TransactionInstruction({
    programId: programId(),
    keys: [
      meta(booking, false, true),
      meta(vaultPda(booking), false, true),
      meta(student, true, true),
      meta(mintKey(), false, false),
      meta(usdcAccountOf(student), false, true),
      meta(TOKEN_PROGRAM_ID, false, false),
    ],
    data: Buffer.from(await discriminator('refund')),
  })
  return new Transaction().add(ix)
}

// ── 블록체인에 저장된 예약 읽기 ──
// Booking: 판별자8 + student32 + teacher32 + mint32 + booking_id8 + amount8 + start_ts8 + checked_in1 + bump1
export function decodeBooking(pubkey, data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  return {
    pubkey,
    student: new PublicKey(data.slice(8, 40)),
    teacher: new PublicKey(data.slice(40, 72)),
    mint: new PublicKey(data.slice(72, 104)),
    bookingId: view.getBigUint64(104, true),
    amount: view.getBigUint64(112, true),
    startTs: Number(view.getBigInt64(120, true)),
    checkedIn: data[128] === 1,
  }
}

// 내가 수강생(offset 8)이거나 선생님(offset 40)인 예약을 모두 가져와요
export async function fetchMyBookings(connection, me) {
  const pid = programId()
  const size = 8 + 32 * 3 + 8 + 8 + 8 + 1 + 1
  const query = (offset) => connection.getProgramAccounts(pid, {
    filters: [{ dataSize: size }, { memcmp: { offset, bytes: me.toBase58() } }],
  })
  const [asStudent, asTeacher] = await Promise.all([query(8), query(40)])
  const all = [...asStudent, ...asTeacher].map((a) => decodeBooking(a.pubkey, a.account.data))
  const seen = new Set()
  return all.filter((b) => !seen.has(b.pubkey.toBase58()) && seen.add(b.pubkey.toBase58()))
    .sort((a, b) => a.startTs - b.startTs)
}

export function explorerTx(sig) {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`
}
