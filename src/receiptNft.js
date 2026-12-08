// 수강 영수증 NFT 정보: 팬텀 수집품에 보일 이름과 그림 정보(JSON) 주소
// 그림 정보는 사이트에 올려 둔 파일이에요: /nft/<선생님id>.json (나라 색 우표 그림)
export const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://remifasol-world.vercel.app'

export function receiptNftInfo({ teacher, n, startTs }) {
  const d = new Date(startTs * 1000)
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
  // 이름은 32바이트까지라 영어로 짧게 (예: "Lesson Receipt #3 2026.11.26")
  const name = `Lesson Receipt #${n} ${date}`.slice(0, 32)
  const uri = `${SITE_URL}/nft/${teacher?.id || 'lesson'}.json`
  return { name, uri }
}
