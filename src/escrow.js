// 예약금 보관함 프로그램과 대화하는 코드
// (Anchor 클라이언트 없이 @solana/web3.js 만으로 명령을 만들어요)
import {
  ComputeBudgetProgram, PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY, Transaction, TransactionInstruction,
} from '@solana/web3.js'
import { Buffer } from 'buffer'
import { PROGRAM_ID, USDC_MINT, TREASURY, USDC_DECIMALS } from './config.js'

export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')
export const ATA_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL')
export const TOKEN_METADATA_ID = new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')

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

// 글자(이름·주소)를 Anchor 방식으로: 길이 4바이트 + 내용
function str(text) {
  const b = enc.encode(text)
  const len = new Uint8Array(4)
  new DataView(len.buffer).setUint32(0, b.length, true)
  return concat(len, b)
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

// 지갑의 토큰 주머니(연관 토큰 계정) 주소
export function tokenAccountOf(owner, mint) {
  return PublicKey.findProgramAddressSync(
    [owner.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
    ATA_PROGRAM_ID,
  )[0]
}
export function usdcAccountOf(owner) {
  return tokenAccountOf(owner, mintKey())
}

// 수강 영수증 NFT 주소 (예약마다 하나)
export function receiptMintPda(booking) {
  return PublicKey.findProgramAddressSync([enc.encode('receipt'), booking.toBuffer()], programId())[0]
}
export function metadataPda(mint) {
  return PublicKey.findProgramAddressSync(
    [enc.encode('metadata'), TOKEN_METADATA_ID.toBuffer(), mint.toBuffer()],
    TOKEN_METADATA_ID,
  )[0]
}

const meta = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable })

// 토큰 주머니가 없으면 만들고, 있으면 그냥 넘어가는 명령 (payer가 보관료를 냄)
export function ensureTokenAccount(payer, owner, mint = mintKey()) {
  return new TransactionInstruction({
    programId: ATA_PROGRAM_ID,
    keys: [
      meta(payer, true, true),
      meta(tokenAccountOf(owner, mint), false, true),
      meta(owner, false, false),
      meta(mint, false, false),
      meta(SystemProgram.programId, false, false),
      meta(TOKEN_PROGRAM_ID, false, false),
    ],
    data: Buffer.from([1]), // CreateIdempotent
  })
}

// 블록체인 오류를 쉬운 말로
export function friendlyError(e) {
  const m = String(e?.message || e)
  if (/reject|denied|cancel/i.test(m)) return '지갑에서 취소했어요'
  if (/insufficient funds|0x1\b|InsufficientFunds/i.test(m)) return 'USDC 잔액이 부족해요'
  if (/AccountNotInitialized|3012/.test(m)) return '지갑에 USDC 주머니가 없어요 (시험용 USDC를 먼저 받아 주세요)'
  if (/debit an account but found no record|no record of a prior credit|lamports/i.test(m)) return '수수료로 쓸 SOL이 부족해요'
  if (/SameParty|0x1772/.test(m)) return '선생님과 수강생이 같은 지갑이에요'
  if (/NotUsdc|0x177e/i.test(m)) return 'USDC로만 예약할 수 있어요'
  if (/OutsideCheckInWindow/.test(m)) return '출석은 레슨 시작 15분 전부터 15분 후까지만 할 수 있어요'
  if (/RefundNotAllowed/.test(m)) return '지금은 환불할 수 없어요 (레슨 24시간 전 또는 선생님 미출석일 때만)'
  if (/TeacherNotCheckedIn/.test(m)) return '선생님이 아직 출석하지 않았어요'
  if (/blockhash|timeout|Timed out|429/i.test(m)) return '네트워크가 혼잡해요. 잠시 후 다시 시도해 주세요'
  return m
}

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

// ── 2-1) 수강생 출석 ──
export async function buildStudentCheckIn({ booking, student }) {
  const ix = new TransactionInstruction({
    programId: programId(),
    keys: [meta(booking, false, true), meta(student, true, false)],
    data: Buffer.from(await discriminator('student_check_in')),
  })
  return new Transaction().add(ix)
}

// ── 3) 완료하기 (수강생): 정산 + 수강 영수증 NFT 발행 ──
// name: NFT 이름(32바이트 이하), uri: NFT 정보(그림 주소가 담긴 JSON) 주소
export async function buildComplete({ booking, student, teacher, name, uri }) {
  const receiptMint = receiptMintPda(booking)
  const data = concat(await discriminator('complete'), str(name), str(uri))
  const ix = new TransactionInstruction({
    programId: programId(),
    keys: [
      meta(booking, false, true),
      meta(vaultPda(booking), false, true),
      meta(student, true, true),
      meta(teacher, false, false),
      meta(mintKey(), false, false),
      meta(usdcAccountOf(teacher), false, true),
      meta(configPda(), false, false),
      meta(usdcAccountOf(new PublicKey(TREASURY)), false, true),
      meta(receiptMint, false, true),
      meta(tokenAccountOf(student, receiptMint), false, true),
      meta(metadataPda(receiptMint), false, true),
      meta(TOKEN_METADATA_ID, false, false),
      meta(TOKEN_PROGRAM_ID, false, false),
      meta(ATA_PROGRAM_ID, false, false),
      meta(SystemProgram.programId, false, false),
      meta(SYSVAR_RENT_PUBKEY, false, false),
    ],
    data: Buffer.from(data),
  })
  // NFT까지 만드느라 계산이 많아서 한도를 넉넉히 올려요
  const tx = new Transaction()
    .add(ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }))
    .add(ensureTokenAccount(student, teacher)) // 선생님 USDC 주머니가 없으면 만들기
    .add(ensureTokenAccount(student, new PublicKey(TREASURY)))
    .add(ix)
  return { tx, receiptMint }
}

// ── 3-1) 시간 경과 후 선생님이 받아가기 ──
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
    data: Buffer.from(await discriminator(name)), // 'claim_after_timeout'
  })
  return new Transaction().add(ensureTokenAccount(caller, teacher)).add(ensureTokenAccount(caller, new PublicKey(TREASURY))).add(ix)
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

// ── 5) 거절 (선생님): 수강생에게 예약금 전액 바로 돌려주기 ──
export async function buildDecline({ booking, teacher, student }) {
  const ix = new TransactionInstruction({
    programId: programId(),
    keys: [
      meta(booking, false, true),
      meta(vaultPda(booking), false, true),
      meta(teacher, true, false),
      meta(student, false, true),
      meta(mintKey(), false, false),
      meta(usdcAccountOf(student), false, true),
      meta(TOKEN_PROGRAM_ID, false, false),
    ],
    data: Buffer.from(await discriminator('decline')),
  })
  return new Transaction().add(ix)
}

// 예약 하나 읽기 (없으면 null)
export async function fetchBooking(connection, booking) {
  const info = await connection.getAccountInfo(booking)
  return info ? decodeBooking(booking, info.data) : null
}

// ── 블록체인에 저장된 예약 읽기 ──
// Booking: 판별자8 + student32 + teacher32 + mint32 + booking_id8 + amount8 + start_ts8 + checked_in1 + bump1 + student_checked_in1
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
    checkedIn: data[128] === 1, // 선생님 출석
    studentCheckedIn: data[130] === 1, // 수강생 출석
  }
}

// 내가 수강생(offset 8)이거나 선생님(offset 40)인 예약을 모두 가져와요
export async function fetchMyBookings(connection, me) {
  const pid = programId()
  const size = 8 + 32 * 3 + 8 + 8 + 8 + 1 + 1 + 1
  const query = (offset) => connection.getProgramAccounts(pid, {
    filters: [{ dataSize: size }, { memcmp: { offset, bytes: me.toBase58() } }],
  })
  const [asStudent, asTeacher] = await Promise.all([query(8), query(40)])
  // 시험용 USDC가 아닌 '가짜 토큰'으로 만든 예약은 보여 주지 않아요 (가짜 돈으로 레슨 예약하는 것 방지)
  const all = [...asStudent, ...asTeacher].map((a) => decodeBooking(a.pubkey, a.account.data)).filter((b) => b.mint.equals(mintKey()))
  const seen = new Set()
  return all.filter((b) => !seen.has(b.pubkey.toBase58()) && seen.add(b.pubkey.toBase58()))
    .sort((a, b) => a.startTs - b.startTs)
}

export function explorerTx(sig) {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`
}
