// 레미파솔 월드 프로그램 테스트 (Solana Playground의 Test 탭에서 실행: `test`)
// - pg, web3, BN, assert 는 Playground에서 전역으로 제공돼요
// - 시간 규칙(출석 ±15분, 24시간 전 취소)은 "지금 + 몇 분" 예약으로 확인해요
import * as token from "@solana/spl-token";

const USDC = new web3.PublicKey("BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt"); // devnet 테스트 USDC
const TOKEN = new web3.PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const ATA = new web3.PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const TM = new web3.PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
const conn = pg.connection;
const me = pg.wallet; // 수강생 역할 + 플랫폼 운영자(treasury)
const P = pg.PROGRAM_ID;
const pda = (seeds: Buffer[], prog = P) => web3.PublicKey.findProgramAddressSync(seeds, prog)[0];
const ataOf = (o: web3.PublicKey, m = USDC) => pda([o.toBuffer(), TOKEN.toBuffer(), m.toBuffer()], ATA);
const config = pda([Buffer.from("config")]);
const usdc = async (o: web3.PublicKey) =>
  Number((await token.getAccount(conn, ataOf(o), "confirmed")).amount) / 1e6;

// 레슨비 25 USDC (6자리)
const PRICE = new BN(25_000_000);
const teacher = web3.Keypair.generate();

async function book(startInSec: number, mint = USDC) {
  const id = new BN(Date.now() + Math.floor(Math.random() * 1000));
  const start = new BN(Math.floor(Date.now() / 1000) + startInSec);
  const booking = pda([Buffer.from("booking"), me.publicKey.toBuffer(), teacher.publicKey.toBuffer(), id.toArrayLike(Buffer, "le", 8)]);
  const vault = pda([Buffer.from("vault"), booking.toBuffer()]);
  await pg.program.methods.createBooking(id, PRICE, start).accounts({
    booking, vault, student: me.publicKey, teacher: teacher.publicKey, mint,
    studentToken: ataOf(me.publicKey, mint),
    tokenProgram: TOKEN, systemProgram: web3.SystemProgram.programId, rent: web3.SYSVAR_RENT_PUBKEY,
  }).rpc({ commitment: "confirmed" });
  return { booking, vault };
}

async function expectError(p: Promise<unknown>, name: string) {
  try {
    await p;
  } catch (e) {
    assert(String(e).includes(name), `${name} 에러를 기대했지만: ${e}`);
    return;
  }
  assert.fail(`${name} 에러가 나야 하는데 성공했어요`);
}

describe("레미파솔 월드 · 예약금 보관함", () => {
  before(async () => {
    if (!(await conn.getAccountInfo(config))) {
      await pg.program.methods.initConfig().accounts({
        config, admin: me.publicKey, treasury: me.publicKey, systemProgram: web3.SystemProgram.programId,
      }).rpc();
    }
    // 선생님 지갑에 수수료용 SOL 조금 + USDC 받을 계좌 준비
    await web3.sendAndConfirmTransaction(conn, new web3.Transaction().add(
      web3.SystemProgram.transfer({ fromPubkey: me.publicKey, toPubkey: teacher.publicKey, lamports: 0.02 * web3.LAMPORTS_PER_SOL }),
    ), [me.keypair]);
    await token.getOrCreateAssociatedTokenAccount(conn, me.keypair, USDC, teacher.publicKey);
    await token.mintTo(conn, me.keypair, USDC, ataOf(me.publicKey), me.keypair, 200 * 1_000_000);
  });

  it("예약하면 레슨비가 보관함(vault)으로 옮겨진다", async () => {
    const before = await usdc(me.publicKey);
    const { vault } = await book(2 * 86400);
    const v = await token.getAccount(conn, vault, "confirmed");
    assert.equal(Number(v.amount), PRICE.toNumber());
    assert.equal(await usdc(me.publicKey), before - 25);
  });

  it("USDC가 아닌 토큰(가짜 토큰)으로는 예약할 수 없다", async () => {
    const fake = await token.createMint(conn, me.keypair, me.publicKey, null, 6);
    await token.getOrCreateAssociatedTokenAccount(conn, me.keypair, fake, me.publicKey);
    await token.mintTo(conn, me.keypair, fake, ataOf(me.publicKey, fake), me.keypair, 100 * 1_000_000);
    await expectError(book(2 * 86400, fake), "NotUsdc");
  });

  it("레슨 시작 15분 전보다 이르면 선생님 출석이 거절된다", async () => {
    const { booking } = await book(2 * 86400);
    await expectError(
      pg.program.methods.checkIn().accounts({ booking, teacher: teacher.publicKey }).signers([teacher]).rpc(),
      "OutsideCheckInWindow",
    );
  });

  it("선생님이 출석하지 않았으면 완료(정산)할 수 없다", async () => {
    const { booking, vault } = await book(60);
    const receiptMint = pda([Buffer.from("receipt"), booking.toBuffer()]);
    await expectError(
      pg.program.methods.complete("Lesson Receipt test", "https://remifasol-world.vercel.app/nft/ravi.json").accounts({
        booking, vault, student: me.publicKey, teacher: teacher.publicKey, mint: USDC,
        teacherToken: ataOf(teacher.publicKey), config, treasuryToken: ataOf(me.publicKey),
        receiptMint, studentReceipt: ataOf(me.publicKey, receiptMint),
        receiptMetadata: pda([Buffer.from("metadata"), TM.toBuffer(), receiptMint.toBuffer()], TM),
        tokenMetadataProgram: TM, tokenProgram: TOKEN, associatedTokenProgram: ATA,
        systemProgram: web3.SystemProgram.programId, rent: web3.SYSVAR_RENT_PUBKEY,
      }).preInstructions([web3.ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 })]).rpc(),
      "TeacherNotCheckedIn",
    );
  });

  it("출석 → 완료: 선생님 90% · 플랫폼 10% 정산 + 보낼 수 없는 영수증 NFT 1개 발행", async () => {
    const { booking, vault } = await book(60); // 1분 뒤 시작 → 지금 출석 가능
    await pg.program.methods.checkIn().accounts({ booking, teacher: teacher.publicKey }).signers([teacher]).rpc({ commitment: "confirmed" });
    const tBefore = await usdc(teacher.publicKey);
    const receiptMint = pda([Buffer.from("receipt"), booking.toBuffer()]);
    const studentReceipt = ataOf(me.publicKey, receiptMint);
    await pg.program.methods.complete("Lesson Receipt test", "https://remifasol-world.vercel.app/nft/ravi.json").accounts({
      booking, vault, student: me.publicKey, teacher: teacher.publicKey, mint: USDC,
      teacherToken: ataOf(teacher.publicKey), config, treasuryToken: ataOf(me.publicKey),
      receiptMint, studentReceipt,
      receiptMetadata: pda([Buffer.from("metadata"), TM.toBuffer(), receiptMint.toBuffer()], TM),
      tokenMetadataProgram: TM, tokenProgram: TOKEN, associatedTokenProgram: ATA,
      systemProgram: web3.SystemProgram.programId, rent: web3.SYSVAR_RENT_PUBKEY,
    }).preInstructions([web3.ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 })]).rpc({ commitment: "confirmed" });

    assert.equal(await usdc(teacher.publicKey), tBefore + 22.5); // 90%
    const r = await token.getAccount(conn, studentReceipt, "confirmed");
    assert.equal(Number(r.amount), 1); // 영수증 1개
    assert.equal(r.isFrozen, true); // 얼려 둠 = 남에게 못 보냄(소울바운드)
    const m = await token.getMint(conn, receiptMint, "confirmed");
    assert.equal(m.mintAuthority, null); // 더 찍어낼 수 없음
    assert.equal(await conn.getAccountInfo(booking), null); // 예약 계정은 정리됨
  });

  it("선생님이 거절하면 수강생에게 전액이 바로 돌아온다", async () => {
    const before = await usdc(me.publicKey);
    const { booking, vault } = await book(2 * 86400);
    await pg.program.methods.decline().accounts({
      booking, vault, teacher: teacher.publicKey, student: me.publicKey, mint: USDC,
      studentToken: ataOf(me.publicKey), tokenProgram: TOKEN,
    }).signers([teacher]).rpc({ commitment: "confirmed" });
    assert.equal(await usdc(me.publicKey), before);
  });

  it("레슨 24시간 전이면 수강생이 직접 취소하고 전액 돌려받는다", async () => {
    const before = await usdc(me.publicKey);
    const { booking, vault } = await book(2 * 86400);
    await pg.program.methods.refund().accounts({
      booking, vault, student: me.publicKey, mint: USDC, studentToken: ataOf(me.publicKey), tokenProgram: TOKEN,
    }).rpc({ commitment: "confirmed" });
    assert.equal(await usdc(me.publicKey), before);
  });

  it("레슨 24시간 안쪽(선생님 출석 전)에는 수강생 취소가 거절된다", async () => {
    const { booking, vault } = await book(3600); // 1시간 뒤 레슨
    await expectError(
      pg.program.methods.refund().accounts({
        booking, vault, student: me.publicKey, mint: USDC, studentToken: ataOf(me.publicKey), tokenProgram: TOKEN,
      }).rpc(),
      "RefundNotAllowed",
    );
  });
});
