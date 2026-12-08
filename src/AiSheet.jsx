import { useEffect, useRef, useState } from 'react'
import { buildContext, chatStream, rich } from './AgentTab.jsx'

// 마이페이지에서 뜨는 짧은 문제 해결 도우미 (X의 Grok처럼 아래에서 올라오는 창)
const QUICK = ['화상 방이 안 열려요', '소리가 안 들려요', '화면이 끊겨요', '선생님이 안 와요', '취소·환불하고 싶어요']
const QUICK_T = ['화상 방이 안 열려요', '소리가 안 들려요', '수강생이 안 와요', '레슨비는 언제 받아요?', '예약을 거절하고 싶어요']

export default function AiSheet({ ask, walletConnected, role, onClose }) {
  const [msgs, setMsgs] = useState([]) // { from: 'me' | 'ai', text, live }
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)
  const started = useRef(false)

  async function send(q, shown) {
    const said = String(q || '').trim()
    if (!said || busy) return
    setText('')
    setBusy(true)
    const history = msgs.filter((m) => m.text && !m.hidden).slice(-6).map((m) => ({ from: m.from, text: m.text }))
    setMsgs((m) => [...m, { from: 'me', text: said, label: shown }, { from: 'ai', text: '', live: true }])
    const put = (t, live) => setMsgs((m) => m.map((x, i) => (i === m.length - 1 ? { ...x, text: t, live } : x)))
    const r = await chatStream({ text: role === 'teacher' && !/선생님\(|나는 이 레슨의 선생님/.test(said) ? `(나는 선생님이야) ${said}` : said, history, context: buildContext(walletConnected, [], { brief: true, role }), mode: 'help' }, (t) => put(t, true))
    put(r?.text || '- 지금은 답을 불러오지 못했어요\n- 잠시 후 다시 물어봐 주세요', false)
    setBusy(false)
  }

  useEffect(() => {
    if (started.current || !ask?.text) return
    started.current = true
    send(ask.text, ask.label)
  }, [ask]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [msgs])

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet ais" onClick={(e) => e.stopPropagation()}>
        <div className="ais-grab" />
        <div className="ais-head">
          <span className="ais-logo"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z" /></svg></span>
          <b>AI 도우미 <em className={`ais-role ${role === 'teacher' ? 't' : ''}`}>{role === 'teacher' ? '선생님' : '수강생'}</em></b>
          <button className="ais-x" aria-label="닫기" onClick={onClose}>✕</button>
        </div>
        <div className="ais-body">
          {msgs.map((m, i) => (m.from === 'me'
            ? <div key={i} className="ais-q">{m.label || m.text}</div>
            : <div key={i} className="ais-a ai-bubble">{m.text ? rich(m.text) : <span className="ais-dots"><i /><i /><i /></span>}</div>))}
          <div ref={endRef} />
        </div>
        <div className="ais-quick">
          {(role === 'teacher' ? QUICK_T : QUICK).map((q) => <button key={q} disabled={busy} onClick={() => send(q)}>{q}</button>)}
        </div>
        <form className="ais-input" onSubmit={(e) => { e.preventDefault(); send(text) }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="무엇이든 물어보세요" aria-label="AI 도우미에게 물어보기" />
          <button type="submit" disabled={busy || !text.trim()} aria-label="보내기">↑</button>
        </form>
      </div>
    </div>
  )
}
