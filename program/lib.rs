// 레미파솔 월드 — 레슨 예약금 보관함 프로그램 (Anchor)
// 규칙
//  1) 예약하기: 수강생의 USDC를 보관함(vault)으로 옮긴다
//  2) 선생님 출석: 레슨 시작 15분 전 ~ 15분 후 사이에 선생님이 "레슨 입장"을 누른다
//  3) 완료하기: 선생님이 출석했으면 수강생이 레슨 후 완료를 눌러(= 레슨 받았다는 확인)
//     선생님 90%, 플랫폼 10%로 나눠 바로 보내고,
//     수강생 지갑에 '수강 영수증 NFT'를 1개 발행한다 (얼려 둬서 남에게 보낼 수 없음 = 본인 이력)
//     (수강생이 끝까지 안 누르면, 레슨 24시간 뒤 선생님이 직접 받아갈 수 있다)
//  4) 취소·환불: 레슨 24시간 전 취소, 또는 선생님 미출석이면 수강생에게 전액 돌려준다
//  5) 거절: 선생님이 예약 요청을 거절하면 그 자리에서 수강생에게 전액 돌려준다
use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::spl_token::instruction::AuthorityType;
use anchor_spl::token::{
    self, CloseAccount, FreezeAccount, Mint, MintTo, SetAuthority, Token, TokenAccount, Transfer,
};
use mpl_token_metadata::instructions::CreateMetadataAccountV3CpiBuilder;
use mpl_token_metadata::types::DataV2;

declare_id!("FzMrbTpmPPTrAEGf7cmuvRPDnxwxLg9xXtCpVGA8nEut");

const CHECK_IN_WINDOW: i64 = 15 * 60; // 출석 가능 시간: 시작 전후 15분
const CANCEL_DEADLINE: i64 = 24 * 60 * 60; // 레슨 24시간 전까지 취소 가능
const CLAIM_AFTER: i64 = 24 * 60 * 60; // 레슨 24시간 뒤 선생님이 받아갈 수 있음
const PLATFORM_FEE_BPS: u64 = 1_000; // 10% (10000 = 100%)
// Metaplex 토큰 메타데이터 프로그램 (NFT 이름·그림 주소를 붙이는 곳)
// 예약금으로 받을 수 있는 토큰: USDC 하나만 (devnet은 테스트용 USDC)
// 메인넷에서는 Circle USDC(EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v)로 바꿔서 배포
const USDC_MINT: Pubkey = anchor_lang::solana_program::pubkey!("BtBgUZJ4pPYzj2kxzNkbDXRJpgXoNJaQSZSS2UeHsPTt");
const TOKEN_METADATA_ID: Pubkey = anchor_lang::solana_program::pubkey!("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");

#[program]
pub mod remifasol_world {
    use super::*;

    /// 운영자가 한 번만 실행: 플랫폼 수수료를 받을 지갑을 정한다
    pub fn init_config(ctx: Context<InitConfig>) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.treasury = ctx.accounts.treasury.key();
        config.bump = ctx.bumps.config;
        Ok(())
    }

    /// 1) 예약하기: 수강생 USDC → 보관함
    pub fn create_booking(
        ctx: Context<CreateBooking>,
        booking_id: u64,
        amount: u64,
        start_ts: i64,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(amount > 0, LessonError::InvalidAmount);
        require!(start_ts > now, LessonError::StartInPast);
        require_keys_neq!(
            ctx.accounts.student.key(),
            ctx.accounts.teacher.key(),
            LessonError::SameParty
        );

        let booking = &mut ctx.accounts.booking;
        booking.student = ctx.accounts.student.key();
        booking.teacher = ctx.accounts.teacher.key();
        booking.mint = ctx.accounts.mint.key();
        booking.booking_id = booking_id;
        booking.amount = amount;
        booking.start_ts = start_ts;
        booking.checked_in = false;
        booking.student_checked_in = false;
        booking.bump = ctx.bumps.booking;

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.student_token.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.student.to_account_info(),
                },
            ),
            amount,
        )?;
        Ok(())
    }

    /// 2) 선생님 출석
    pub fn check_in(ctx: Context<CheckIn>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let booking = &mut ctx.accounts.booking;
        require!(!booking.checked_in, LessonError::AlreadyCheckedIn);
        require!(
            now >= booking.start_ts - CHECK_IN_WINDOW && now <= booking.start_ts + CHECK_IN_WINDOW,
            LessonError::OutsideCheckInWindow
        );
        booking.checked_in = true;
        Ok(())
    }

    /// 2-1) 수강생 출석
    pub fn student_check_in(ctx: Context<StudentCheckIn>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let booking = &mut ctx.accounts.booking;
        require!(!booking.student_checked_in, LessonError::AlreadyCheckedIn);
        require!(
            now >= booking.start_ts - CHECK_IN_WINDOW && now <= booking.start_ts + CHECK_IN_WINDOW,
            LessonError::OutsideCheckInWindow
        );
        booking.student_checked_in = true;
        Ok(())
    }

    /// 3) 완료하기 (수강생): 선생님이 출석했을 때만 (수강생의 완료 서명 = 레슨 받았다는 확인)
    ///    선생님 90% · 플랫폼 10% 즉시 지급 + 수강 영수증 NFT 발행(얼림)
    pub fn complete(ctx: Context<Complete>, name: String, uri: String) -> Result<()> {
        require!(ctx.accounts.booking.checked_in, LessonError::TeacherNotCheckedIn);
        require!(name.len() <= 32 && uri.len() <= 200, LessonError::BadReceiptInfo);

        let a = &ctx.accounts;
        pay_out(
            &a.booking,
            &a.vault,
            a.teacher_token.to_account_info(),
            a.treasury_token.to_account_info(),
            a.student.to_account_info(),
            a.token_program.to_account_info(),
        )?;

        // ── 수강 영수증 NFT: 1개만 찍고, 더 못 찍게 막고, 얼린다 ──
        let bump = [a.config.bump];
        let cfg_seeds: &[&[u8]] = &[b"config", &bump];
        let signer: &[&[&[u8]]] = &[cfg_seeds];
        let tp = a.token_program.to_account_info();
        let cfg = a.config.to_account_info();
        let rmint = a.receipt_mint.to_account_info();
        let rtoken = a.student_receipt.to_account_info();
        let student = a.student.to_account_info();
        let md = a.receipt_metadata.to_account_info();
        let tm = a.token_metadata_program.to_account_info();
        let sys = a.system_program.to_account_info();
        let rent = a.rent.to_account_info();

        token::mint_to(
            CpiContext::new_with_signer(
                tp.clone(),
                MintTo { mint: rmint.clone(), to: rtoken.clone(), authority: cfg.clone() },
                signer,
            ),
            1,
        )?;

        CreateMetadataAccountV3CpiBuilder::new(&tm)
            .metadata(&md)
            .mint(&rmint)
            .mint_authority(&cfg)
            .payer(&student)
            .update_authority(&cfg, true)
            .system_program(&sys)
            .rent(Some(&rent))
            .data(DataV2 {
                name,
                symbol: "RMFS".to_string(),
                uri,
                seller_fee_basis_points: 0,
                creators: None,
                collection: None,
                uses: None,
            })
            .is_mutable(false)
            .invoke_signed(signer)?;

        token::set_authority(
            CpiContext::new_with_signer(
                tp.clone(),
                SetAuthority { current_authority: cfg.clone(), account_or_mint: rmint.clone() },
                signer,
            ),
            AuthorityType::MintTokens,
            None,
        )?;

        token::freeze_account(CpiContext::new_with_signer(
            tp,
            FreezeAccount { account: rtoken, mint: rmint, authority: cfg },
            signer,
        ))?;
        Ok(())
    }

    /// 3-1) 시간 경과 후 선생님이 받아가기 (수강생 노쇼·미확인 대비)
    pub fn claim_after_timeout(ctx: Context<Settle>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require_keys_eq!(
            ctx.accounts.caller.key(),
            ctx.accounts.booking.teacher,
            LessonError::NotTeacher
        );
        require!(ctx.accounts.booking.checked_in, LessonError::TeacherNotCheckedIn);
        require!(
            now >= ctx.accounts.booking.start_ts + CLAIM_AFTER,
            LessonError::TooEarlyToClaim
        );
        let a = &ctx.accounts;
        pay_out(
            &a.booking,
            &a.vault,
            a.teacher_token.to_account_info(),
            a.treasury_token.to_account_info(),
            a.student.to_account_info(),
            a.token_program.to_account_info(),
        )
    }

    /// 4) 취소·환불 (수강생): 24시간 전 취소, 또는 선생님 미출석
    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let booking = &ctx.accounts.booking;
        let early_cancel = now <= booking.start_ts - CANCEL_DEADLINE;
        let teacher_no_show = !booking.checked_in && now > booking.start_ts + CHECK_IN_WINDOW;
        require!(early_cancel || teacher_no_show, LessonError::RefundNotAllowed);
        require!(!booking.checked_in || early_cancel, LessonError::RefundNotAllowed);

        let seeds = booking_seeds(booking);
        let sref = seeds_ref(&seeds);
        let signer: &[&[&[u8]]] = &[&sref[..]];
        let amount = ctx.accounts.vault.amount;

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.student_token.to_account_info(),
                    authority: ctx.accounts.booking.to_account_info(),
                },
                signer,
            ),
            amount,
        )?;
        token::close_account(CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            CloseAccount {
                account: ctx.accounts.vault.to_account_info(),
                destination: ctx.accounts.student.to_account_info(),
                authority: ctx.accounts.booking.to_account_info(),
            },
            signer,
        ))?;
        Ok(())
    }

    /// 5) 거절 (선생님): 예약 요청을 거절하면 바로 수강생에게 전액 환불
    pub fn decline(ctx: Context<Decline>) -> Result<()> {
        require!(!ctx.accounts.booking.checked_in, LessonError::AlreadyCheckedIn);
        let a = &ctx.accounts;
        return_to_student(
            &a.booking,
            &a.vault,
            a.student_token.to_account_info(),
            a.student.to_account_info(),
            a.token_program.to_account_info(),
        )
    }
}

// 예약금 전액을 수강생에게 돌려주고 보관함을 닫는다 (환불·거절 공통)
fn return_to_student<'info>(
    booking: &Account<'info, Booking>,
    vault: &Account<'info, TokenAccount>,
    student_token: AccountInfo<'info>,
    student: AccountInfo<'info>,
    tp: AccountInfo<'info>,
) -> Result<()> {
    let seeds = booking_seeds(booking);
    let sref = seeds_ref(&seeds);
    let signer: &[&[&[u8]]] = &[&sref[..]];
    token::transfer(
        CpiContext::new_with_signer(
            tp.clone(),
            Transfer { from: vault.to_account_info(), to: student_token, authority: booking.to_account_info() },
            signer,
        ),
        vault.amount,
    )?;
    token::close_account(CpiContext::new_with_signer(
        tp,
        CloseAccount { account: vault.to_account_info(), destination: student, authority: booking.to_account_info() },
        signer,
    ))?;
    Ok(())
}

// 보관함에서 선생님 90% · 플랫폼 10%로 나눠 보내고 보관함을 닫는다
fn pay_out<'info>(
    booking: &Account<'info, Booking>,
    vault: &Account<'info, TokenAccount>,
    teacher_token: AccountInfo<'info>,
    treasury_token: AccountInfo<'info>,
    student: AccountInfo<'info>,
    tp: AccountInfo<'info>,
) -> Result<()> {
    let total = vault.amount;
    let fee = total
        .checked_mul(PLATFORM_FEE_BPS)
        .ok_or(LessonError::MathOverflow)?
        / 10_000;
    let to_teacher = total.checked_sub(fee).ok_or(LessonError::MathOverflow)?;

    let seeds = booking_seeds(booking);
    let sref = seeds_ref(&seeds);
    let signer: &[&[&[u8]]] = &[&sref[..]];

    token::transfer(
        CpiContext::new_with_signer(
            tp.clone(),
            Transfer {
                from: vault.to_account_info(),
                to: teacher_token,
                authority: booking.to_account_info(),
            },
            signer,
        ),
        to_teacher,
    )?;
    if fee > 0 {
        token::transfer(
            CpiContext::new_with_signer(
                tp.clone(),
                Transfer {
                    from: vault.to_account_info(),
                    to: treasury_token,
                    authority: booking.to_account_info(),
                },
                signer,
            ),
            fee,
        )?;
    }
    token::close_account(CpiContext::new_with_signer(
        tp,
        CloseAccount {
            account: vault.to_account_info(),
            destination: student,
            authority: booking.to_account_info(),
        },
        signer,
    ))?;
    Ok(())
}

struct BookingSeeds {
    student: Pubkey,
    teacher: Pubkey,
    id: [u8; 8],
    bump: [u8; 1],
}

fn booking_seeds(b: &Booking) -> BookingSeeds {
    BookingSeeds {
        student: b.student,
        teacher: b.teacher,
        id: b.booking_id.to_le_bytes(),
        bump: [b.bump],
    }
}

fn seeds_ref(s: &BookingSeeds) -> [&[u8]; 5] {
    [b"booking", s.student.as_ref(), s.teacher.as_ref(), &s.id, &s.bump]
}

// ───────── 계정 구조 ─────────

#[account]
pub struct Config {
    pub admin: Pubkey,
    pub treasury: Pubkey,
    pub bump: u8,
}

#[account]
pub struct Booking {
    pub student: Pubkey,
    pub teacher: Pubkey,
    pub mint: Pubkey,
    pub booking_id: u64,
    pub amount: u64,
    pub start_ts: i64,
    pub checked_in: bool,
    pub bump: u8,
    pub student_checked_in: bool, // 수강생 출석 (새로 추가)
}

impl Booking {
    pub const SIZE: usize = 8 + 32 * 3 + 8 + 8 + 8 + 1 + 1 + 1;
}

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(init, payer = admin, space = 8 + 32 + 32 + 1, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub admin: Signer<'info>,
    /// CHECK: 플랫폼 수수료를 받을 지갑 주소 (저장만 함)
    pub treasury: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(booking_id: u64)]
pub struct CreateBooking<'info> {
    #[account(
        init,
        payer = student,
        space = Booking::SIZE,
        seeds = [b"booking", student.key().as_ref(), teacher.key().as_ref(), &booking_id.to_le_bytes()],
        bump
    )]
    pub booking: Account<'info, Booking>,
    #[account(
        init,
        payer = student,
        seeds = [b"vault", booking.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = booking
    )]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut)]
    pub student: Signer<'info>,
    /// CHECK: 선생님 지갑 주소 (저장만 함)
    pub teacher: UncheckedAccount<'info>,
    // USDC가 아닌 토큰(가짜 토큰 포함)으로는 예약할 수 없어요
    #[account(address = USDC_MINT @ LessonError::NotUsdc)]
    pub mint: Account<'info, Mint>,
    #[account(mut, token::mint = mint, token::authority = student)]
    pub student_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct CheckIn<'info> {
    #[account(mut, has_one = teacher)]
    pub booking: Account<'info, Booking>,
    pub teacher: Signer<'info>,
}

#[derive(Accounts)]
pub struct StudentCheckIn<'info> {
    #[account(mut, has_one = student)]
    pub booking: Account<'info, Booking>,
    pub student: Signer<'info>,
}

#[derive(Accounts)]
pub struct Complete<'info> {
    #[account(mut, has_one = student, has_one = teacher, has_one = mint, close = student)]
    pub booking: Box<Account<'info, Booking>>,
    #[account(mut, seeds = [b"vault", booking.key().as_ref()], bump)]
    pub vault: Box<Account<'info, TokenAccount>>,
    #[account(mut)]
    pub student: Signer<'info>,
    /// CHECK: booking.teacher 와 같은지 has_one 으로 확인
    pub teacher: UncheckedAccount<'info>,
    pub mint: Box<Account<'info, Mint>>,
    #[account(mut, token::mint = mint, token::authority = teacher)]
    pub teacher_token: Box<Account<'info, TokenAccount>>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut, token::mint = mint, constraint = treasury_token.owner == config.treasury @ LessonError::WrongTreasury)]
    pub treasury_token: Box<Account<'info, TokenAccount>>,
    // 수강 영수증 NFT (예약마다 하나)
    #[account(
        init,
        payer = student,
        seeds = [b"receipt", booking.key().as_ref()],
        bump,
        mint::decimals = 0,
        mint::authority = config,
        mint::freeze_authority = config
    )]
    pub receipt_mint: Box<Account<'info, Mint>>,
    #[account(
        init,
        payer = student,
        associated_token::mint = receipt_mint,
        associated_token::authority = student
    )]
    pub student_receipt: Box<Account<'info, TokenAccount>>,
    /// CHECK: Metaplex 메타데이터 계정 (Metaplex 프로그램이 주소를 확인함)
    #[account(mut)]
    pub receipt_metadata: UncheckedAccount<'info>,
    /// CHECK: Metaplex 토큰 메타데이터 프로그램
    #[account(address = TOKEN_METADATA_ID)]
    pub token_metadata_program: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(mut, has_one = student, has_one = teacher, has_one = mint, close = student)]
    pub booking: Account<'info, Booking>,
    #[account(mut, seeds = [b"vault", booking.key().as_ref()], bump)]
    pub vault: Account<'info, TokenAccount>,
    /// 완료(수강생) 또는 시간 경과 수령(선생님)을 누른 사람
    pub caller: Signer<'info>,
    /// CHECK: booking.student 와 같은지 has_one 으로 확인
    #[account(mut)]
    pub student: UncheckedAccount<'info>,
    /// CHECK: booking.teacher 와 같은지 has_one 으로 확인
    pub teacher: UncheckedAccount<'info>,
    pub mint: Account<'info, Mint>,
    #[account(mut, token::mint = mint, token::authority = teacher)]
    pub teacher_token: Account<'info, TokenAccount>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, token::mint = mint, constraint = treasury_token.owner == config.treasury @ LessonError::WrongTreasury)]
    pub treasury_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Decline<'info> {
    #[account(mut, has_one = student, has_one = teacher, has_one = mint, close = student)]
    pub booking: Account<'info, Booking>,
    #[account(mut, seeds = [b"vault", booking.key().as_ref()], bump)]
    pub vault: Account<'info, TokenAccount>,
    pub teacher: Signer<'info>,
    /// CHECK: booking.student 와 같은지 has_one 으로 확인 (돌려받는 사람)
    #[account(mut)]
    pub student: UncheckedAccount<'info>,
    pub mint: Account<'info, Mint>,
    #[account(mut, token::mint = mint, token::authority = student)]
    pub student_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(mut, has_one = student, has_one = mint, close = student)]
    pub booking: Account<'info, Booking>,
    #[account(mut, seeds = [b"vault", booking.key().as_ref()], bump)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut)]
    pub student: Signer<'info>,
    pub mint: Account<'info, Mint>,
    #[account(mut, token::mint = mint, token::authority = student)]
    pub student_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[error_code]
pub enum LessonError {
    #[msg("레슨비는 0보다 커야 해요")]
    InvalidAmount,
    #[msg("레슨 시작 시간이 이미 지났어요")]
    StartInPast,
    #[msg("선생님과 수강생이 같은 지갑이에요")]
    SameParty,
    #[msg("이미 출석했어요")]
    AlreadyCheckedIn,
    #[msg("출석은 레슨 시작 15분 전부터 15분 후까지만 가능해요")]
    OutsideCheckInWindow,
    #[msg("수강생만 완료할 수 있어요")]
    NotStudent,
    #[msg("선생님만 받아갈 수 있어요")]
    NotTeacher,
    #[msg("선생님이 아직 출석하지 않았어요")]
    TeacherNotCheckedIn,
    #[msg("레슨 24시간 뒤부터 받아갈 수 있어요")]
    TooEarlyToClaim,
    #[msg("지금은 환불할 수 없어요 (24시간 전 취소 또는 선생님 미출석일 때만 가능)")]
    RefundNotAllowed,
    #[msg("플랫폼 수수료 지갑이 맞지 않아요")]
    WrongTreasury,
    #[msg("계산 범위를 넘었어요")]
    MathOverflow,
    #[msg("수강생이 아직 출석하지 않았어요")]
    StudentNotCheckedIn,
    #[msg("영수증 NFT 이름(32바이트) 또는 주소(200자)가 너무 길어요")]
    BadReceiptInfo,
    #[msg("USDC로만 예약할 수 있어요")]
    NotUsdc,
}
