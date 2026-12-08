// 옛 프로그램(7Hz4…)을 닫고 보관돼 있던 SOL을 돌려받기 (새 버전을 올릴 SOL 마련)
const OLD = new web3.PublicKey("7Hz4J6q3ytJ3BH1bbtva3tZRHhpgZzU6TiEQWyF7h9g1");
const LOADER = new web3.PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const [programData] = web3.PublicKey.findProgramAddressSync([OLD.toBuffer()], LOADER);
const me = pg.wallet;
const ix = new web3.TransactionInstruction({
  programId: LOADER,
  keys: [
    { pubkey: programData, isSigner: false, isWritable: true },
    { pubkey: me.publicKey, isSigner: false, isWritable: true },
    { pubkey: me.publicKey, isSigner: true, isWritable: false },
    { pubkey: OLD, isSigner: false, isWritable: true },
  ],
  data: Buffer.from([5, 0, 0, 0]), // Close
});
console.log("닫기:", await web3.sendAndConfirmTransaction(pg.connection, new web3.Transaction().add(ix), [me.keypair]));
console.log("잔액:", (await pg.connection.getBalance(me.publicKey)) / web3.LAMPORTS_PER_SOL, "SOL");
