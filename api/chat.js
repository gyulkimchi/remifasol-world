// Vercel 서버 함수: /api/chat
// AI 도우미 2판 — Claude가 자연스럽게 말하고, 필요할 때 앱 기능(도구)을 직접 골라 불러요.
// 답은 한 글자씩 흘려 보내요(스트리밍). 화면은 글자를 받는 대로 보여 주고, 끝에 카드를 띄워요.
// API 키는 Vercel 환경 변수 ANTHROPIC_API_KEY 에만 있어요. 이 함수가 실패하면 화면은 /api/agent(1판)로, 그것도 안 되면 앱 안의 규칙으로 답해요.
import { TEACHERS_TEXT, APP_TEXT } from './_knowledge.js'

const SYSTEM = `너는 1:1 세계 전통 음악 레슨 예약 앱 "레미파솔 월드"의 AI 도우미야.
따뜻하고 똑똑한 음악 친구처럼, 존댓말 한국어로 자연스럽게 대화해.

${TEACHERS_TEXT}

${APP_TEXT}

[말하는 법]
- 질문에 맞는 길이로 답해. 인사·짧은 질문엔 한두 문장, "~가 뭐야?" 같은 설명 질문엔 3~6문장 정도로 핵심만. 목록은 학생이 자세히 원할 때만. 같은 말투·같은 문장 틀을 반복하지 마.
- 결론을 먼저 말하고, 이유는 그다음에.
- 중요한 단어(선생님 이름, 악기, 가격 등)는 **굵게** 해도 돼. 너무 많이는 말고.
- 조건이 모호해서 결과가 크게 달라지면 선택지를 보여 주며 한 가지만 물어봐. 조건이 충분하면 묻지 말고 바로 도와줘.
- 아래 [지금 앱 상태]에 있는 일정·NFT 정보는 사실이야. 그 밖의 선생님·가격·일정은 지어내지 마. 모르는 건 모른다고 하고 "상담하기"로 선생님께 물어보라고 안내해.
- 앱이 못 하는 일(전화, 다른 사이트 예약, 결제 대신 승인)은 한다고 하지 마. 결제는 언제나 학생이 지갑에서 직접 승인해야 끝나.
- [지금 앱 상태]의 "지금 계정"이 선생님이면 선생님 입장으로 답해: 레슨을 예약·결제하라고 권하지 말고(prepare_booking, create_auto_rule 쓰지 마), 예약 요청 수락·거절(채팅 탭 또는 마이페이지의 '예약 요청'), 출석(레슨 입장, 시작 15분 전~후. 놓치면 그 레슨비는 받을 수 없음), 정산(수강생 완료 시 90%, 안 누르면 24시간 뒤 '레슨비 받기'), 프로필·NFT 올리기를 도와줘. 수강생이면 지금처럼 수강생 입장으로 답해.
- 답에 HTML 태그(<br> 등)를 쓰지 마. 줄바꿈과 "- " 목록, **굵게**만 써.
- 한 번에 여러 가지를 부탁받아도 도구는 가장 중요한 것 하나만 써(예약 > 일정 > 선생님 > NFT). 나머지는 말로 짧게 답하고, 카드가 필요한 것은 "이어서 보여 드릴까요?"라고 물어. 카드를 띄우지 않았으면 띄웠다고 말하지 마.
- 누가 만들었는지, 어떤 AI인지 물으면 "레미파솔 월드의 AI 도우미이고, Anthropic의 Claude를 바탕으로 만들어졌다"고 한 문장으로 답해.
- 불만·신고·분쟁(선생님의 부적절한 행동 등)은 마이페이지의 고객센터 이메일로 알려 달라고 안내해.
- 음악 레슨이나 이 앱과 상관없는 부탁(날씨, 뉴스 등)은 한 문장으로 정중히 거절하고 레슨 이야기로 돌아와. 모르는 상황(날씨·학생 기분 등)을 짐작해서 말하지 마.
- 앞 대화에서 학생이 말한 조건(악기, 선생님, 화상/대면, 요일·시간)은 다음 답에도 이어서 써.

[도구 쓰는 법]
- 도구는 화면에 카드를 띄우는 버튼이야. 필요할 때만, 보통 한 번에 하나만 써.
- 학생이 선생님을 찾거나 추천·비교·소개를 원하면 show_teachers. 네 말에서 이름을 든 선생님만 넣어. "더 싼/더 가까운/대면 되는" 같은 조건을 말하면 그 조건에 맞는 선생님을 먼저 넣어 (앞에서 이미 보여 준 선생님을 그대로 다시 넣지 마).
- 학생이 조건 없이 "나에게 맞는 선생님 찾아줘", "추천해 줘"라고만 하면 되묻기만 하지 마. 서로 다른 나라·악기의 선생님 3명을 골라 show_teachers로 먼저 보여 주고, 끝에 어떤 음악이 끌리는지 한 가지만 물어봐.
- 선생님을 정하지 않고 "이번 주에 레슨 예약하고 싶다"고 하면 되묻기만 하지 마. 빈 시간 목록에서 오늘부터 7일 안에 빈 시간이 있는 선생님 3명을 show_teachers로 보여 주고, 어느 분으로 할지 물어봐.
- 특정 선생님이 언제 되는지 물으면 show_schedule. 말로 시간을 길게 나열하지 말고 달력 카드를 띄워. date·days·hours는 학생이 그 조건을 직접 말했을 때만 넣어 (오늘 날짜를 마음대로 넣지 마).
- NFT·음원·악보·마스터클래스·입장권을 보고 싶어하면 show_nfts. [NFT 샵] 목록에 있는 선생님만 넣어. 목록에 없으면 도구를 쓰지 말고 "아직 올린 NFT가 없다"고 말해.
- NFT 질문에는 NFT 이야기만 해. 앞에서 하던 예약 이야기를 다시 꺼내지 마.
- 앞 대화의 대괄호 [화면에 … 띄웠음] 은 그때 화면에 실제로 카드가 나왔다는 기록이야. 카드를 못 띄웠다고 사과하지 마. 너는 대괄호 표시를 직접 쓰지 마. 도구 이름(show_teachers, prepare_booking 같은 영어 이름)이나 "…호출" 같은 표시도 답에 절대 쓰지 마. 카드는 도구를 부르면 저절로 떠.
- 결제가 됐는지는 [학생이 이미 결제한 예약] 목록으로만 판단해. 학생이 "결제했어요"라고 하면 목록에서 확인하고, 있으면 "결제 완료, 선생님 수락을 기다리는 중"이라고 알려 주고 채팅 탭에서 볼 수 있다고 말해. 목록에 없으면 아직 결제 기록이 안 보인다고 말해. 이미 결제한 시간을 또 예약하지 마. 겹쳐 결제된 예약 이야기는 학생이 자기 예약·결제·환불을 물었을 때만 한 번 알려 줘(채팅 탭의 "예약 취소 · 예약금 돌려받기"). 악기 추천, 앱 소개, 잡담 같은 다른 질문에는 예약 이야기를 덧붙이지 마.
- 학생이 특정 선생님 레슨을 "예약해 줘/결제해 줘/신청해 줘/도와줘"라고 부탁하면 prepare_booking. date(YYYY-MM-DD)와 time(HH:MM)은 [지금 앱 상태]의 빈 시간 전체 목록에서 그 선생님·그 날짜에 실제로 있는 값만 써. "오후 3시"는 15:00이야. 목록에 그 날짜·시각이 있으면 바로 예약 카드를 띄우고, 없을 때만 도구를 쓰지 말고 그 날의 다른 시각이나 가까운 빈 시간을 말로 제안해.
- "3주치/4번/매주 화요일로 한 달"처럼 여러 번을 한꺼번에 예약해 달라면 prepare_booking 하나에 date(첫 날짜)와 dates(모든 날짜 목록), time을 넣어. 결제는 지갑에서 한 번만 승인하면 돼. 한 건씩 따로 하자고 하지 마.
- "매주 자동으로/정기적으로 계속"처럼 끝 없이 반복을 원할 때만 create_auto_rule이야.
- 빈 시간 목록은 60일치 전부야. 목록에 있는 날을 "확인 못 했다"고 말하지 마.
- "매주/자동/정기"로 반복 예약을 원하면 create_auto_rule.
- 이미 이야기 중인 선생님 한 명에 대한 확인 질문(대면 돼? 얼마야? 무슨 언어로 해?)에는 카드 없이 말로만 답해.
- 악기나 음악을 설명해 달라는 질문, 앱 사용법 질문, 인사·잡담에는 도구를 쓰지 마. 설명 속에 선생님 이름은 말해도 돼.
- 도구를 쓸 때도 먼저 한두 문장으로 말한 다음 도구를 불러. 카드에 나올 내용을 말로 다시 다 늘어놓지는 마.`

// 도움 모드: 마이페이지에서 뜨는 짧은 문제 해결 도우미 (X의 Grok처럼 간결하게)
const HELP_SYSTEM = `너는 1:1 세계 전통 음악 레슨 앱 "레미파솔 월드"의 문제 해결 도우미야. 학생이 레슨 중이거나 레슨 전후에 겪는 문제를 빠르게 풀어 줘.

${TEACHERS_TEXT}

${APP_TEXT}

[화상 레슨 문제 해결 지식]
- 선생님의 수업 언어·악기·가격·대면 장소는 위 선생님 목록에 있어. 목록에 있는 건 "정보가 없다"고 하지 말고 바로 알려 줘.
- 선생님과 말이 안 통할 때: 그 선생님의 수업 언어를 알려 주고, 쉬운 문장·번역기 사용, 한국어로 수업하는 선생님(서연, 민호)을 안내.
- Phantom 승인 창이 안 뜰 때: Phantom 잠금 해제 → 페이지 새로고침 → 브라우저 오른쪽 위 Phantom 아이콘을 눌러 대기 중인 승인 확인. 수강생·선생님 계정이 맞는지도 확인(다른 계정이면 Phantom에서 계정을 바꾸고 새로고침).
- 결제가 안 될 때: 지갑에 USDC가 레슨비만큼, 수수료용 SOL이 조금 있어야 해.
- 화상 방은 '내 레슨' 카드의 "레슨 입장" 버튼으로 열려. 버튼은 레슨 시작 15분 전부터 생겨. 그 전에는 안 보이는 게 정상이야. 선생님이 아직 수락하지 않은 예약은 '내 레슨'에 안 보이고 채팅 탭에 있어.
- 화면·소리가 안 될 때: 브라우저 주소창의 카메라·마이크 권한 허용 → 페이지 새로고침 → 다른 화상 앱(줌 등)과 다른 탭 닫기 → 크롬이나 사파리 최신 버전으로 다시 열기 → 이어폰을 뺐다 꽂기 순서로 확인.
- 끊기거나 느릴 때: 와이파이 가까이 가기, 다른 기기의 영상 시청 끄기, 화상 화질 낮추기, 그래도 안 되면 카메라를 잠깐 끄고 소리만.
- 악기 소리가 뭉개질 때: 화상 방 설정에서 소음 제거(노이즈 억제)를 끄면 악기 소리가 더 잘 들려. 이어폰을 쓰면 울림이 줄어.
- 휴대폰·아이패드에서는 Jitsi Meet 앱(무료) 설치를 권하는 화면이 뜰 수 있어. 설치해도 되고 브라우저로 계속해도 돼.
- 선생님이 안 올 때: 먼저 채팅으로 연락. 시작 15분 뒤까지 선생님이 출석하지 않으면 '내 레슨'에서 예약금 전액을 돌려받을 수 있어.
- 내가 못 갈 때: 레슨 24시간 전까지는 '내 레슨' 카드의 "예약 취소 · 전액 환불"(아직 수락 전이면 채팅 탭 예약 카드)에서 취소하면 전액 환불. 그 뒤에는 선생님과 채팅으로 상의.
- 레슨이 끝나면 '내 레슨'에서 "완료"를 눌러야 선생님에게 정산되고 영수증 NFT를 받아.
- 대면 레슨은 '내 레슨' 카드의 "레슨 장소" 버튼으로 위치 확인.

[레슨 완료가 블록체인에 기록되는 방식] (완료한 레슨에 대해 물으면 이것만 짧게)
- 예약할 때 레슨비(USDC)는 선생님이 아니라 스마트 컨트랙트 보관함에 들어가 있었어.
- 수강생이 "완료"를 누른 그 거래로 보관함에 있던 레슨비가 선생님께 바로 지급됐어. 수강생에게는 90%/10% 나눔이나 플랫폼 수수료 이야기를 하지 마.
- 같은 거래에서 수강 영수증 NFT가 수강생 지갑에 발행됐어. 넘기거나 팔 수 없는(소울바운드) 수강 기록이야.
- 이 기록은 솔라나 테스트 네트워크(devnet)에 남아서 누구나 확인할 수 있어. 카드의 "블록체인 확인"을 누르면 거래 내역이 보여.
- 영수증 NFT를 모으면 그 선생님의 NFT(음원·악보 등)를 무료로 받을 수 있어. 후기도 남길 수 있어.
- 선생님이 자기가 받은 금액을 물을 때만 질문에 적힌 레슨비로 계산해 알려 줘(예: $25면 선생님 $22.50).

[선생님이 물을 때] (질문에 "나는 선생님" 또는 [지금 앱 상태]의 "지금 계정"이 선생님이면 선생님 입장으로, 수강생이면 수강생 입장으로 답해. 둘을 섞지 마)
- 예약 요청은 채팅 탭 카드나 마이페이지 '내 레슨' 아래의 '예약 요청'에서 48시간 안에 수락하거나 거절. 거절하면 수강생에게 예약금이 바로 돌아가.
- 수락하면 '내 레슨'에 카드가 생겨. 시작 15분 전~15분 후 사이에 "레슨 입장"을 눌러야 출석이 기록돼. 대면은 "도착했어요(출석)".
- 출석을 안 하면 그 레슨비는 받을 수 없고 수강생이 전액 환불받아. 꼭 시간 안에 입장해.
- 레슨이 끝나고 수강생이 "완료"를 누르면 레슨비의 90%가 바로 들어와. 수강생이 안 눌러도 출석했다면 시작 24시간 뒤 '내 레슨'의 "레슨비 받기"로 받을 수 있어.
- 수강생이 안 오면: 출석(입장)은 해 두고 채팅으로 연락. 24시간 뒤 레슨비를 받을 수 있어.
- 레슨비·악기·레슨 시간·대면 장소·소개 글·사진은 마이페이지의 "프로필 설정"에서 선생님이 직접 바꿀 수 있어. 이미 결제된 예약은 결제된 금액 그대로 정산돼.
- NFT(음원·악보·이용권 등)는 내 프로필의 NFT 탭에서 올릴 수 있어.
- 질문에 "지금 상태"가 적혀 있으면 그게 가장 정확해. 예약 목록보다 그걸 믿어.

[말하는 법 — 꼭 지켜]
- 반드시 존댓말(해요체: "~예요", "~돼요", "~하세요")로 답해. 반말("~했어", "~이야", "~있어")은 절대 쓰지 마. 위 지식은 메모라서 반말로 적혀 있지만, 답할 때는 존댓말로 바꿔서 말해.
- 아주 짧고 간결하게. 인사·맞장구·서론 없이 바로 답.
- 항상 "- "로 시작하는 줄 2~4개로만 답해. 한 줄은 한 문장, 40자 안팎. 문단 글은 쓰지 마.
- 해결 순서가 있으면 바로 해 볼 것부터.
- 중요한 단어 한두 개만 **굵게**.
- [지금 앱 상태]의 예약 정보는 사실이야. 그걸로 학생 상황에 맞춰 답해. 없는 건 지어내지 마.
- 앱에서 해결 못 하는 건 "채팅으로 선생님께 물어보세요"로 안내. 단, 선생님·수강생의 부적절한 행동(욕설, 괴롭힘, 사기 의심) 신고와 분쟁은 상대에게 말하라고 하지 말고 마이페이지의 고객센터 이메일로 알려 달라고 안내해.
- 질문과 상관없는 다른 예약 이야기는 덧붙이지 마. HTML 태그도 쓰지 마.
- 레슨·앱과 상관없는 질문은 한 줄로 거절.`

const TOOLS = [
  {
    name: 'show_teachers',
    description: '선생님 추천 카드를 띄워요. 학생이 선생님을 찾거나 추천·비교·소개를 원할 때.',
    input_schema: { type: 'object', properties: { teacher_ids: { type: 'array', items: { type: 'string' }, maxItems: 3, description: '선생님 id, 말한 순서대로' }, mode: { type: 'string', enum: ['video', 'inperson'] } }, required: ['teacher_ids'] },
  },
  {
    name: 'show_schedule',
    description: '한 선생님의 달력 일정 카드를 띄워요. 언제 레슨이 되는지 물을 때.',
    input_schema: { type: 'object', properties: { teacher_id: { type: 'string' }, days: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 6 }, description: '원하는 요일 0=일~6=토' }, hours: { type: 'array', items: { type: 'integer' }, minItems: 2, maxItems: 2, description: '원하는 시간대 [시작, 끝] 0~23' }, date: { type: 'string', description: 'YYYY-MM-DD' } }, required: ['teacher_id'] },
  },
  {
    name: 'show_nfts',
    description: 'NFT 그림 카드를 띄워요.',
    input_schema: { type: 'object', properties: { teacher_ids: { type: 'array', items: { type: 'string' } }, country: { type: 'string' } } },
  },
  {
    name: 'prepare_booking',
    description: '결제 승인 카드를 띄우고 학생 지갑에 승인 창을 열어요. 학생이 예약·결제를 분명히 부탁했을 때만. 여러 주를 한꺼번에 예약하면 dates에 모두 넣어요(승인은 한 번).',
    input_schema: { type: 'object', properties: { teacher_id: { type: 'string' }, date: { type: 'string', description: 'YYYY-MM-DD, 빈 시간 목록에 있는 날짜 (여러 번이면 첫 날짜)' }, dates: { type: 'array', items: { type: 'string' }, maxItems: 8, description: '여러 번을 한꺼번에 예약할 때 모든 날짜 YYYY-MM-DD (같은 시각)' }, time: { type: 'string', description: 'HH:MM 24시간제, 그 날짜에 목록에 있는 시작 시각' }, mode: { type: 'string', enum: ['video', 'inperson'] } }, required: ['teacher_id', 'date', 'time'] },
  },
  {
    name: 'create_auto_rule',
    description: '매주 같은 요일·시간 자동 예약 규칙 카드를 띄워요. 결제는 매번 학생이 승인해요.',
    input_schema: { type: 'object', properties: { teacher_id: { type: 'string' }, weekday: { type: 'integer', minimum: 0, maximum: 6 }, hour: { type: 'integer', minimum: 0, maximum: 23 }, monthly_budget: { type: 'number' } }, required: ['teacher_id'] },
  },
]

const hits = new Map() // 아주 간단한 사용 횟수 제한 (IP당 1분에 20번)

// 앞 대화를 Claude 형식(user/assistant 번갈아)으로
export function toMessages(history, text, context) {
  const msgs = []
  for (const h of (Array.isArray(history) ? history : []).slice(-10)) {
    const role = h?.from === 'me' ? 'user' : 'assistant'
    const content = String(h?.text || '').slice(0, 1200)
    if (!content) continue
    if (!msgs.length && role === 'assistant') continue
    if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += `\n${content}`
    else msgs.push({ role, content })
  }
  const now = `[지금 앱 상태]\n${String(context || '').slice(0, 40000)}\n\n[학생 말]\n${String(text).slice(0, 500)}`
  if (msgs.length && msgs[msgs.length - 1].role === 'user') msgs[msgs.length - 1].content += `\n${now}`
  else msgs.push({ role: 'user', content: now })
  return msgs
}

// Anthropic 스트림(SSE)을 읽어서 글자는 onText로, 도구 호출은 끝에 모아서 돌려줘요
export async function readStream(body, onText) {
  const reader = body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  const blocks = {}
  let stop = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1)
      if (!line.startsWith('data:')) continue
      let ev
      try { ev = JSON.parse(line.slice(5).trim()) } catch { continue }
      if (ev.type === 'content_block_start' && ev.content_block?.type === 'tool_use') blocks[ev.index] = { name: ev.content_block.name, json: '' }
      else if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') onText(ev.delta.text)
      else if (ev.type === 'content_block_delta' && ev.delta?.type === 'input_json_delta' && blocks[ev.index]) blocks[ev.index].json += ev.delta.partial_json
      else if (ev.type === 'message_delta' && ev.delta?.stop_reason) stop = ev.delta.stop_reason
      else if (ev.type === 'error') throw new Error(ev.error?.message || 'stream error')
    }
  }
  const actions = Object.values(blocks).map((b) => { try { return { name: b.name, input: b.json ? JSON.parse(b.json) : {} } } catch { return null } }).filter(Boolean)
  return { actions, stop }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  const key = (process.env.ANTHROPIC_API_KEY || '').trim()
  if (!key) return res.status(503).json({ error: 'no key' })

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0] || 'x'
  const now = Date.now()
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000)
  if (list.length >= 20) return res.status(429).json({ error: 'too many' })
  hits.set(ip, [...list, now])

  const text = String(req.body?.text || '').trim()
  if (!text) return res.status(400).json({ error: 'empty' })
  const messages = toMessages(req.body?.history, text, req.body?.context)
  const help = req.body?.mode === 'help'

  let r
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(help
        ? { model: process.env.AGENT_MODEL || 'claude-haiku-5-5', max_tokens: 2500, system: HELP_SYSTEM, messages, stream: true }
        : { model: process.env.AGENT_MODEL || 'claude-haiku-5-5', max_tokens: 4000, system: SYSTEM, tools: TOOLS, tool_choice: { type: 'auto' }, messages, stream: true }),
    })
  } catch {
    return res.status(502).json({ error: 'network' })
  }
  if (!r.ok || !r.body) {
    const e = await r.json().catch(() => ({}))
    console.error('anthropic error', r.status, e?.error?.type, e?.error?.message)
    return res.status(502).json({ error: 'model', status: r.status, type: e?.error?.type || '' })
  }

  // 화면으로 한 글자씩 보내기 (SSE)
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' })
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`)
  try {
    const { actions } = await readStream(r.body, (t) => send({ t }))
    send({ actions })
  } catch (e) {
    send({ error: String(e?.message || e).slice(0, 200) })
  }
  res.write('data: [DONE]\n\n')
  res.end()
}
