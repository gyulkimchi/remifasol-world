// v3 준비 + 끝까지 테스트: init_config → (예약→선생님 출석→완료+NFT) → (예약→거절=즉시 환불)
import * as token from "@solana/spl-token";
const MINT = new web3.PublicKey("BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt");
const TOKEN = new web3.PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const ATA = new web3.PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const TM = new web3.PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
const conn = pg.connection, me = pg.wallet, P = pg.PROGRAM_ID;
const pda = (seeds, prog = P) => web3.PublicKey.findProgramAddressSync(seeds, prog)[0];
const ataOf = (o, m = MINT) => pda([o.toBuffer(), TOKEN.toBuffer(), m.toBuffer()], ATA);
const config = pda([Buffer.from("config")]);
console.log("프로그램:", P.toBase58());

if (!(await conn.getAccountInfo(config))) {
  console.log("init_config:", await pg.program.methods.initConfig()
    .accounts({ config, admin: me.publicKey, treasury: me.publicKey, systemProgram: web3.SystemProgram.programId }).rpc());
}

const teacher = web3.Keypair.generate();
await web3.sendAndConfirmTransaction(conn, new web3.Transaction().add(
  web3.SystemProgram.transfer({ fromPubkey: me.publicKey, toPubkey: teacher.publicKey, lamports: 0.02 * web3.LAMPORTS_PER_SOL })), [me.keypair]);
await token.mintTo(conn, me.keypair, MINT, ataOf(me.publicKey), me.keypair, 100 * 1_000_000);
await token.getOrCreateAssociatedTokenAccount(conn, me.keypair, MINT, teacher.publicKey);
const usdc = async (o) => Number((await token.getAccount(conn, ataOf(o))).amount) / 1e6;

async function book() {
  const id = new BN(Date.now());
  const start = new BN(Math.floor(Date.now() / 1000) + 60);
  const booking = pda([Buffer.from("booking"), me.publicKey.toBuffer(), teacher.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)]);
  const vault = pda([Buffer.from("vault"), booking.toBuffer()]);
  await pg.program.methods.createBooking(id, new BN(25_000_000), start).accounts({
    booking, vault, student: me.publicKey, teacher: teacher.publicKey, mint: MINT, studentToken: ataOf(me.publicKey),
    tokenProgram: TOKEN, systemProgram: web3.SystemProgram.programId, rent: web3.SYSVAR_RENT_PUBKEY,
  }).rpc();
  return { booking, vault };
}

// A) 선생님 출석 → 수강생 완료 (수강생 출석 없이)
const a = await book();
await pg.program.methods.checkIn().accounts({ booking: a.booking, teacher: teacher.publicKey }).signers([teacher]).rpc();
const receiptMint = pda([Buffer.from("receipt"), a.booking.toBuffer()]);
await pg.program.methods.complete("Lesson Receipt #1 v3 test", "https://remifasol-world.vercel.app/nft/ravi.json").accounts({
  booking: a.booking, vault: a.vault, student: me.publicKey, teacher: teacher.publicKey, mint: MINT,
  teacherToken: ataOf(teacher.publicKey), config, treasuryToken: ataOf(me.publicKey),
  receiptMint, studentReceipt: ataOf(me.publicKey, receiptMint),
  receiptMetadata: pda([Buffer.from("metadata"), TM.toBuffer(), receiptMint.toBuffer()], TM),
  tokenMetadataProgram: TM, tokenProgram: TOKEN, associatedTokenProgram: ATA,
  systemProgram: web3.SystemProgram.programId, rent: web3.SYSVAR_RENT_PUBKEY,
}).preInstructions([web3.ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 })]).rpc();
console.log("A) 완료 OK · 선생님 USDC:", await usdc(teacher.publicKey), "(22.5 기대)");

// B) 거절 → 즉시 환불
const before = await usdc(me.publicKey);
const b = await book();
const mid = await usdc(me.publicKey);
await pg.program.methods.decline().accounts({
  booking: b.booking, vault: b.vault, teacher: teacher.publicKey, student: me.publicKey, mint: MINT,
  studentToken: ataOf(me.publicKey), tokenProgram: TOKEN,
}).signers([teacher]).rpc();
console.log("B) 거절 OK · 예약 전", before, "→ 예약 후", mid, "→ 거절 후", await usdc(me.publicKey));
