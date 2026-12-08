// 끝까지 테스트: 예약 → 선생님 출석 → 수강생 출석 → 완료(정산 + 영수증 NFT)
// 수강생 = Playground 지갑, 선생님 = 테스트용 새 지갑
import * as token from "@solana/spl-token";
const MINT = new web3.PublicKey("BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt");
const TOKEN = new web3.PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const ATA = new web3.PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const TM = new web3.PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
const conn = pg.connection, me = pg.wallet, P = pg.PROGRAM_ID;
const pda = (seeds, prog = P) => web3.PublicKey.findProgramAddressSync(seeds, prog)[0];
const ataOf = (o, m = MINT) => pda([o.toBuffer(), TOKEN.toBuffer(), m.toBuffer()], ATA);

const teacher = web3.Keypair.generate();
await web3.sendAndConfirmTransaction(conn, new web3.Transaction().add(
  web3.SystemProgram.transfer({ fromPubkey: me.publicKey, toPubkey: teacher.publicKey, lamports: 0.02 * web3.LAMPORTS_PER_SOL })), [me.keypair]);
await token.mintTo(conn, me.keypair, MINT, ataOf(me.publicKey), me.keypair, 100 * 1_000_000);
await token.getOrCreateAssociatedTokenAccount(conn, me.keypair, MINT, teacher.publicKey);
console.log("준비 완료 · 선생님(테스트):", teacher.publicKey.toBase58());

const id = new BN(Date.now());
const start = new BN(Math.floor(Date.now() / 1000) + 60);
const booking = pda([Buffer.from("booking"), me.publicKey.toBuffer(), teacher.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)]);
const vault = pda([Buffer.from("vault"), booking.toBuffer()]);
const config = pda([Buffer.from("config")]);

console.log("1) 예약:", await pg.program.methods.createBooking(id, new BN(25_000_000), start).accounts({
  booking, vault, student: me.publicKey, teacher: teacher.publicKey, mint: MINT, studentToken: ataOf(me.publicKey),
  tokenProgram: TOKEN, systemProgram: web3.SystemProgram.programId, rent: web3.SYSVAR_RENT_PUBKEY,
}).rpc());

console.log("2) 선생님 출석:", await pg.program.methods.checkIn().accounts({ booking, teacher: teacher.publicKey }).signers([teacher]).rpc());
console.log("3) 수강생 출석:", await pg.program.methods.studentCheckIn().accounts({ booking, student: me.publicKey }).rpc());

const receiptMint = pda([Buffer.from("receipt"), booking.toBuffer()]);
const metadata = pda([Buffer.from("metadata"), TM.toBuffer(), receiptMint.toBuffer()], TM);
const sig = await pg.program.methods.complete("Lesson Receipt #1 2026.11.27", "https://remifasol-world.vercel.app/nft/ravi.json").accounts({
  booking, vault, student: me.publicKey, teacher: teacher.publicKey, mint: MINT,
  teacherToken: ataOf(teacher.publicKey), config, treasuryToken: ataOf(me.publicKey),
  receiptMint, studentReceipt: ataOf(me.publicKey, receiptMint), receiptMetadata: metadata,
  tokenMetadataProgram: TM, tokenProgram: TOKEN, associatedTokenProgram: ATA,
  systemProgram: web3.SystemProgram.programId, rent: web3.SYSVAR_RENT_PUBKEY,
}).preInstructions([web3.ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 })]).rpc();
console.log("4) 완료 + NFT:", sig);

const r = await token.getAccount(conn, ataOf(me.publicKey, receiptMint));
const t = await token.getAccount(conn, ataOf(teacher.publicKey));
console.log("영수증 NFT:", receiptMint.toBase58(), "개수", r.amount.toString(), "얼림", r.isFrozen);
console.log("선생님이 받은 USDC:", Number(t.amount) / 1e6);
