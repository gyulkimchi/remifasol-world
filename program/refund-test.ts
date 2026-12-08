// 환불 테스트: 이틀 뒤 레슨 예약 → (응답 없음/취소) 수강생이 '예약금 돌려받기' → 잔액 확인
import * as token from "@solana/spl-token";
const MINT = new web3.PublicKey("BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt");
const TOKEN = new web3.PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const ATA = new web3.PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const conn = pg.connection, me = pg.wallet, P = pg.PROGRAM_ID;
const pda = (s, p = P) => web3.PublicKey.findProgramAddressSync(s, p)[0];
const ataOf = (o) => pda([o.toBuffer(), TOKEN.toBuffer(), MINT.toBuffer()], ATA);
const bal = async () => Number((await token.getAccount(conn, ataOf(me.publicKey), "confirmed")).amount) / 1e6;
const teacher = new web3.PublicKey("6VK2PA8BLfcvrAviV8fBoRUnhS4iZn1ytiopvWDFFyWh");
const id = new BN(Date.now());
const start = new BN(Math.floor(Date.now() / 1000) + 2 * 86400); // 이틀 뒤 레슨
const booking = pda([Buffer.from("booking"), me.publicKey.toBuffer(), teacher.toBuffer(), id.toArrayLike(Buffer, "le", 8)]);
const vault = pda([Buffer.from("vault"), booking.toBuffer()]);
console.log("① 예약 전 USDC:", await bal());
await pg.program.methods.createBooking(id, new BN(25_000_000), start).accounts({
  booking, vault, student: me.publicKey, teacher, mint: MINT, studentToken: ataOf(me.publicKey),
  tokenProgram: TOKEN, systemProgram: web3.SystemProgram.programId, rent: web3.SYSVAR_RENT_PUBKEY,
}).rpc({ commitment: "confirmed" });
console.log("② 예약 후 USDC:", await bal(), "(25 보관함으로)");
const sig = await pg.program.methods.refund().accounts({
  booking, vault, student: me.publicKey, mint: MINT, studentToken: ataOf(me.publicKey), tokenProgram: TOKEN,
}).rpc({ commitment: "confirmed" });
console.log("③ [예약금 돌려받기] 누름 →", sig.slice(0, 12) + "…");
console.log("④ 돌려받은 뒤 USDC:", await bal());
