# 레미파솔 월드 · RemiFaSol World

> **국경을 넘는 1:1 음악 레슨을 위한 USDC 예약금 보관·자동 정산 + 수강 영수증 NFT**
> Busan Blockchain Hackathon 2026 · **Solana Venture** track

인도 바라나시의 시타르 선생님, 세비야의 플라멩코 기타 선생님에게 배우고 싶어도
**결제(해외 송금 수수료·환전)**, **신뢰(돈만 받고 안 나타나면?)**, **시차** 때문에 시작하기 어렵습니다.
레미파솔 월드는 예약금을 **솔라나 스마트 컨트랙트 보관함**에 맡겨 두고, 레슨이 끝나면 **선생님 90% · 플랫폼 10%로 자동 정산**하며,
수강생에게는 **보낼 수 없는(soulbound) 수강 영수증 NFT**를 발행합니다.

- 🌐 라이브 데모: https://remifasol-world.vercel.app (Solana **devnet**, Phantom 지갑)
- 📜 프로그램(스마트 컨트랙트): [`FzMrbTpmPPTrAEGf7cmuvRPDnxwxLg9xXtCpVGA8nEut`](https://explorer.solana.com/address/FzMrbTpmPPTrAEGf7cmuvRPDnxwxLg9xXtCpVGA8nEut?cluster=devnet) (devnet)
- 💵 테스트 USDC 민트: [`BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt`](https://explorer.solana.com/address/BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt?cluster=devnet) (6 decimals)

> **직접 결제까지 해 보고 싶으신가요?**
> 예약 결제에는 devnet SOL(수수료) 외에 이 프로젝트의 **테스트 USDC**가 필요합니다. Phantom 지갑 주소를 **defgclef@gmail.com** 으로 보내 주시면 테스트 USDC를 보내 드립니다.
> 예약 → 출석 → 완료 → 정산 → 영수증 NFT까지의 전체 흐름은 제출한 데모 영상에서도 볼 수 있습니다.

---

## 무엇이 온체인에서 동작하나요? (What runs on-chain)

| 기능 | 온체인 | 설명 |
|---|---|---|
| 예약금 보관 (escrow) | ✅ | 수강생 USDC → 예약별 PDA 보관함(vault) |
| 선생님 출석 | ✅ | 레슨 시작 ±15분 안에서만 가능 (`Clock` 검사) |
| 완료 → 자동 정산 | ✅ | 수강생이 완료 확인 시 선생님 90% / 플랫폼 10% 즉시 송금 |
| 수강 영수증 NFT | ✅ | 컨트랙트가 직접 발행(Metaplex Token Metadata) → 민트 권한 제거 → 계정 동결(soulbound) |
| 거절 → 즉시 환불 | ✅ | 선생님이 거절하면 전액 반환 |
| 취소·미출석 환불 | ✅ | 레슨 24시간 전 취소, 또는 선생님이 시작+15분까지 미출석이면 전액 반환 |
| 미확인 시 선생님 수령 | ✅ | 수강생이 완료를 안 누르면 레슨 24시간 뒤 선생님이 직접 정산 |
| USDC 전용 | ✅* | `create_booking`에서 USDC 민트만 허용 (*아래 "배포 상태" 참고) |
| 채팅·수락 표시, 후기, 선생님 NFT 상점 | ❌ 데모 | 브라우저 저장소(localStorage) — 다음 단계에서 온체인/백엔드로 이전 |

## 구조 (Architecture)

```
[수강생 Phantom] ──create_booking(USDC)──▶ [Booking PDA] + [Vault PDA (USDC)]
                                              │
[선생님 Phantom] ──check_in (±15분)──────────▶│ checked_in = true
                                              │
[수강생 Phantom] ──complete(name, uri)───────▶│──▶ 선생님 USDC 90%
                                              │──▶ 플랫폼(treasury) USDC 10%
                                              │──▶ 영수증 민트 PDA → 수강생 ATA 1개 (동결)
                                              └──▶ Booking/Vault 계정 정리(close)

   decline (선생님) / refund (24h 전·미출석) ──▶ 수강생에게 전액 반환
   claim_after_timeout (선생님, +24h)        ──▶ 90/10 정산
```

### PDA (Program Derived Address)

| 계정 | 시드 |
|---|---|
| Config | `["config"]` |
| Booking | `["booking", student, teacher, booking_id(u64 LE)]` |
| Vault (USDC 토큰 계정) | `["vault", booking]` |
| 영수증 민트 | `["receipt", booking]` (decimals 0, mint/freeze authority = Config PDA) |

### 인스트럭션 (Instructions)

| 이름 | 서명자 | 규칙 |
|---|---|---|
| `init_config` | 운영자 | 수수료 지갑(treasury) 지정, 1회 |
| `create_booking(id, amount, start_ts)` | 수강생 | amount > 0, 시작 시간이 미래, 수강생 ≠ 선생님, **USDC만** |
| `check_in` | 선생님 | 시작 ±15분 |
| `complete(name, uri)` | 수강생 | 선생님 출석 후, 90/10 정산 + 영수증 NFT (이름 ≤32B, URI ≤200) |
| `claim_after_timeout` | 선생님 | 출석 후 레슨 시작 +24시간 |
| `refund` | 수강생 | 24시간 전 취소 또는 선생님 미출석(시작 +15분 경과) |
| `decline` | 선생님 | 출석 전, 즉시 전액 반환 |

## 보안 메모 (Security notes)

- 모든 금액 이동은 PDA 서명으로만 가능하며, 계정 관계는 `has_one`(student/teacher/mint)과 시드로 검증합니다.
- 수수료 계산은 `checked_mul/checked_div`로 오버플로를 막습니다(`MathOverflow`).
- 정산 받는 플랫폼 계좌는 `treasury_token.owner == config.treasury`로 검증합니다(`WrongTreasury`).
- 영수증 NFT는 발행 직후 **민트 권한을 제거**하고 **토큰 계정을 동결**해 추가 발행·양도를 막습니다.
- 정산/환불 후 Booking·Vault 계정을 닫아 같은 예약으로 두 번 정산할 수 없습니다.

## 배포 상태 (Deployment status)

- 현재 devnet 배포본(v3)은 예약·출석·완료·정산·영수증 NFT·거절·환불이 모두 실제로 검증되었습니다.
- `program/lib.rs`의 **USDC 전용 제약(`NotUsdc`)**은 빌드 확인을 마쳤고, devnet 재배포(upgrade)를 진행 중입니다.
  재배포 전까지는 웹앱에서 USDC 민트만 사용하도록 막고 있습니다.

## 테스트 (Tests)

`program/tests/remifasol.test.ts` — Solana Playground에서 실행(`test`)하는 통합 테스트입니다.

- 예약 시 레슨비가 보관함으로 이동
- USDC가 아닌 토큰은 거절(`NotUsdc`)
- 시작 15분 전보다 이른 출석 거절(`OutsideCheckInWindow`)
- 출석 전 완료 거절(`TeacherNotCheckedIn`)
- 출석 → 완료: 선생님 +22.5 USDC(90%), 영수증 1개, **동결됨**, **민트 권한 없음**, 예약 계정 정리
- 거절 → 전액 반환
- 24시간 전 취소 → 전액 반환 / 24시간 안쪽 취소 거절(`RefundNotAllowed`)

devnet에서 실제 지갑(Phantom)으로도 예약 → 출석 → 완료 → 영수증 NFT 수령, 거절 → 즉시 환불 흐름을 확인했습니다.

## 폴더 (Repository layout)

```
program/lib.rs                 Anchor 프로그램 (Rust)
program/tests/remifasol.test.ts 통합 테스트 (Solana Playground)
src/escrow.js                  트랜잭션 구성(Anchor discriminator + Borsh), 에러 메시지
src/Lessons.jsx                내 레슨: 출석·완료·환불·정산 버튼
src/ChatTab.jsx                예약 요청 수락/거절(거절 = 온체인 환불)
src/receiptNft.js              영수증 NFT 이름·메타데이터 주소
public/nft/*.json, *.png       선생님별 영수증 NFT 메타데이터와 우표 그림
src/availability.js            선생님 현지 시간 → 내 시간 변환(시차 계산)
```

## 실행하기 (Run locally)

```bash
npm install
npm run dev      # http://localhost:3000
```

Phantom을 **Devnet**으로 바꾸고 "지갑 연결"을 누르세요. 테스트 USDC가 필요하면 지갑 주소를 defgclef@gmail.com 으로 보내 주세요.

## 알려진 한계와 다음 계획 (Known limitations & roadmap)

| 한계 | 다음 계획 |
|---|---|
| 프로그램 업그레이드 권한이 지갑 1개 | Squads 멀티시그로 이전 |
| 영수증 NFT 메타데이터가 Vercel에 있음 | Arweave/IPFS 영구 저장 + Metaplex 컬렉션 지정 |
| 채팅·수락·후기·NFT 상점이 브라우저 저장 | 백엔드 + 온체인 기록(영수증 사용 카운터 PDA로 중복 교환 방지) |
| 분쟁(레슨 품질 이의) 처리 없음 | 분쟁 기간 + 중재 인스트럭션 |
| 같은 시간대 중복 예약을 막지 않음 | 선생님 시간표 PDA |
| 공용 devnet RPC | 전용 RPC(Helius 등) |
| USDC만 지원 | 예약별 민트 기록 구조를 활용해 USDT 등 허용 목록 확장 |
| devnet | 감사(audit) 후 mainnet (Circle USDC) |

## 만든 사람 (Team)

조창호 (Fclef) — 베이스 연주자·강사, 1:1 레슨 예약 앱 '레미파솔' 운영.
개발자가 아닌 강사가 AI와 함께 기획·디자인·프로그램·프론트엔드를 직접 만들었습니다.
