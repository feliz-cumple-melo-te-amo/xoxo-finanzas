import { useCallback, useEffect, useRef, useState } from 'react'
import { Bot, Send } from 'lucide-react'
import type { ChatMsg } from '@/types'

const unavailableText =
  'Actualmente esta sección no está disponible. Continuamos trabajando en ella.'

export default function AIChat({ initialMsg = '', visible = true }: {
  initialMsg?: string
  visible?: boolean
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: 0, from: 'ai', text: `¡Hola usuario! ${unavailableText}` },
  ])
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const lastMsgRef = useRef('')

  const sendMessage = useCallback((text: string) => {
    const userMsg: ChatMsg = { id: Date.now(), from: 'user', text }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setTyping(true)

    setTimeout(() => {
      setTyping(false)
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        from: 'ai',
        text: unavailableText,
      }])
    }, 1200)
  }, [])

  useEffect(() => {
    if (initialMsg && initialMsg !== lastMsgRef.current) {
      lastMsgRef.current = initialMsg
      sendMessage(initialMsg)
    }
  }, [initialMsg, sendMessage])

  useEffect(() => {
    if (visible) bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typing, visible])

  return (
    <div
      className="glass rounded-2xl flex-col overflow-hidden w-full chat-view"
      style={{
        display: visible ? 'flex' : 'none',
        border: '1px solid rgba(124,58,237,0.3)',
      }}
    >
      <div className="flex items-center gap-3 p-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7C3AED,#5B21B6)' }}>
          <Bot size={18} color="white" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold">Asistente Financiero IA</p>
          <p className="text-xs" style={{ color: 'var(--text-3)' }}>● Sección no disponible</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {messages.map(msg => (
            <div key={msg.id} className={`flex gap-2 ${msg.from === 'user' ? 'flex-row-reverse' : ''}`}>
              {msg.from === 'ai' && (
                <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: 'linear-gradient(135deg,#7C3AED,#5B21B6)' }}>
                  <Bot size={14} color="white" />
                </div>
              )}
              <div className="flex flex-col gap-2 max-w-[80%]">
                <div
                  className="px-3 py-2.5 rounded-2xl text-sm"
                  style={msg.from === 'user'
                    ? { background: 'linear-gradient(135deg,#7C3AED,#5B21B6)', color: '#FFFFFF', borderBottomRightRadius: 4 }
                    : { background: 'var(--input-bg)', color: 'var(--text-1)', borderBottomLeftRadius: 4 }
                  }
                >
                  {msg.text}
                </div>
              </div>
            </div>
          ))}
          {typing && (
            <div className="flex gap-2">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#7C3AED,#5B21B6)' }}>
                <Bot size={14} color="white" />
              </div>
              <div className="px-3 py-3 rounded-2xl" style={{ background: 'var(--input-bg)' }}>
                <div className="flex gap-1">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ background: '#7C3AED', animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="p-3" style={{ borderTop: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && input.trim()) sendMessage(input) }}
              placeholder="Escribe un mensaje..."
              className="flex-1 px-3 py-2 rounded-xl text-sm"
              style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', color: 'var(--text-1)' }}
            />
            <button
              onClick={() => input.trim() && sendMessage(input)}
              className="btn-primary p-2 rounded-xl"
              style={{ opacity: input.trim() ? 1 : 0.5 }}
            >
              <Send size={15} color="white" />
            </button>
          </div>
        </div>
    </div>
  )
}