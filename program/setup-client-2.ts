// 표준 USDC 주머니(연관 토큰 계정) 다시 만들기 + 수강생에게 1000 USDC
import * as token from "@solana/spl-token";
const MINT = new web3.PublicKey("BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt");
const TOKEN = new web3.PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const ATA = new web3.PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const STUDENT = new web3.PublicKey("BVxBSAjVXAfQzPh9LQfA1tmh6osxv8PepPL2Lb5cPm51");
const TEACHER = new web3.PublicKey("6VK2PA8BLfcvrAviV8fBoRUnhS4iZn1ytiopvWDFFyWh");
const me = pg.wallet;
const ataOf = (o) => web3.PublicKey.findProgramAddressSync([o.toBuffer(), TOKEN.toBuffer(), MINT.toBuffer()], ATA)[0];
const tx = new web3.Transaction();
for (const o of [STUDENT, TEACHER, me.publicKey]) {
  tx.add(new web3.TransactionInstruction({
    programId: ATA,
    keys: [
      { pubkey: me.publicKey, isSigner: true, isWritable: true },
      { pubkey: ataOf(o), isSigner: false, isWritable: true },
      { pubkey: o, isSigner: false, isWritable: false },
      { pubkey: MINT, isSigner: false, isWritable: false },
      { pubkey: web3.SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN, isSigner: false, isWritable: false },
    ],
    data: Buffer.from([1]), // CreateIdempotent
  }));
  console.log(o.toBase58().slice(0, 4), "→", ataOf(o).toBase58());
}
tx.add(token.createMintToInstruction(MINT, ataOf(STUDENT), me.publicKey, 1000 * 1_000_000, [], TOKEN));
console.log("완료:", await web3.sendAndConfirmTransaction(pg.connection, tx, [me.keypair]));
