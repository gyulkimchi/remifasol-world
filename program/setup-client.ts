// 레미파솔 월드 devnet 준비 스크립트 (Solana Playground 'Client'에서 Run)
// 1) 수수료 지갑 설정(init_config)  2) 시험용 USDC 만들기  3) 팬텀 지갑 2개에 USDC·SOL 보내기
import * as token from "@solana/spl-token";

const STUDENT = new web3.PublicKey("BVxBSAjVXAfQzPh9LQfA1tmh6osxv8PepPL2Lb5cPm51"); // 팬텀 계정1 (수강생)
const TEACHER = new web3.PublicKey("6VK2PA8BLfcvrAviV8fBoRUnhS4iZn1ytiopvWDFFyWh"); // 팬텀 계정2 (선생님)
const conn = pg.connection;
const me = pg.wallet;

// 1) 플랫폼 수수료(10%)를 받을 지갑 = 이 Playground 지갑
const [config] = web3.PublicKey.findProgramAddressSync([Buffer.from("config")], pg.PROGRAM_ID);
if (!(await conn.getAccountInfo(config))) {
  const sig = await pg.program.methods
    .initConfig()
    .accounts({ config, admin: me.publicKey, treasury: me.publicKey, systemProgram: web3.SystemProgram.programId })
    .rpc();
  console.log("init_config 완료:", sig);
} else {
  console.log("init_config 이미 되어 있음");
}

// 2) 시험용 USDC (소수점 6자리, 진짜 USDC와 같은 방식)
const mint = await token.createMint(conn, me.keypair, me.publicKey, null, 6);
console.log("USDC_MINT =", mint.toBase58());

// 3) 지갑마다 USDC 주머니 만들기 + 수강생에게 1000 USDC
const atas = {};
for (const [label, owner] of [["student", STUDENT], ["teacher", TEACHER], ["treasury", me.publicKey]]) {
  const a = await token.getOrCreateAssociatedTokenAccount(conn, me.keypair, mint, owner);
  atas[label] = a.address;
  console.log(label, "USDC 주머니:", a.address.toBase58());
}
await token.mintTo(conn, me.keypair, mint, atas.student, me.keypair, 1000 * 1_000_000);
console.log("수강생에게 시험용 1000 USDC 보냄");

// 4) 수수료용 SOL 조금씩
const tx = new web3.Transaction()
  .add(web3.SystemProgram.transfer({ fromPubkey: me.publicKey, toPubkey: STUDENT, lamports: 0.3 * web3.LAMPORTS_PER_SOL }))
  .add(web3.SystemProgram.transfer({ fromPubkey: me.publicKey, toPubkey: TEACHER, lamports: 0.2 * web3.LAMPORTS_PER_SOL }));
console.log("SOL 보냄:", await web3.sendAndConfirmTransaction(conn, tx, [me.keypair]));
console.log("끝! USDC_MINT 주소를 config.js 에 넣으면 돼요");
