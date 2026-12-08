// SNS(솔라나 네임 서비스): 지갑 주소 → 대표 이름(예: changho.sns)
// 이름은 실제 네트워크(메인넷)에 등록돼 있어서, 이름 조회만 메인넷에서 해요. 거래는 그대로 devnet.
import { useEffect, useState } from 'react'
import { Connection, PublicKey } from '@solana/web3.js'
import { getPrimaryDomain } from '@bonfida/spl-name-service'

// 솔라나 기본 메인넷 주소는 브라우저 요청을 막아서(403), 브라우저에서 쓸 수 있는 무료 공개 RPC를 써요
// 더 안정적인 RPC(예: Helius 무료 키)가 있으면 .env 에 VITE_MAINNET_RPC=주소 로 넣으면 그걸 써요
const MAINNET_RPC = import.meta.env.VITE_MAINNET_RPC || 'https://solana-rpc.publicnode.com'
// 너무 많은 요청(429)이면 web3가 자동으로 계속 재시도하지 않게 막아요 (우리가 직접 몇 번만 다시 물어봐요)
const mainnet = new Connection(MAINNET_RPC, { commitment: 'confirmed', disableRetryOnRateLimit: true })
const memo = new Map()
const KEY = 'rw-sns-cache'
const readCache = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
const writeCache = (c) => { try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* 무시 */ } }

export async function lookupSnsName(address) {
  if (!address) return null
  if (memo.has(address)) return memo.get(address)
  const cache = readCache()
  const hit = cache[address]
  if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000) { memo.set(address, hit.name); return hit.name }
  // 최근 10분 안에 조회가 막혔던 주소는 잠시 쉬어요 (새로고침할 때마다 다시 묻지 않게)
  if (hit?.fail && Date.now() - hit.fail < 10 * 60 * 1000) return null
  const p = (async () => {
    // 무료 공개 RPC는 가끔 '너무 많은 요청(429)'을 돌려줘서 몇 번 쉬었다가 다시 물어봐요
    for (let i = 0; i < 2; i++) {
      try {
        const r = await getPrimaryDomain(mainnet, new PublicKey(address))
        return { name: r && !r.stale && r.reverse ? `${r.reverse}.sns` : null, sure: true }
      } catch (e) {
        const msg = String(e?.message || e)
        if (/does not exist|could not find|Invalid name account/i.test(msg)) return { name: null, sure: true } // 이름이 없는 지갑
        await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)))
      }
    }
    return { name: null, sure: false } // 조회 실패: 다음에 다시 시도
  })()
  memo.set(address, p.then((x) => x.name))
  const { name, sure } = await p
  if (sure) { memo.set(address, name); writeCache({ ...readCache(), [address]: { name, at: Date.now() } }) } else { memo.delete(address); writeCache({ ...readCache(), [address]: { ...(readCache()[address] || {}), fail: Date.now() } }) }
  return name
}

// 화면에서 쓰는 훅: 이름이 있으면 이름, 없으면 null
export function useSnsName(address) {
  const [name, setName] = useState(() => { const v = memo.get(address); return typeof v === 'string' ? v : null })
  useEffect(() => {
    let alive = true
    setName(null)
    lookupSnsName(address).then((n) => alive && setName(n))
    return () => { alive = false }
  }, [address])
  return name
}
