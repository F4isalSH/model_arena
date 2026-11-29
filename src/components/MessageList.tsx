import { useEffect, useRef } from 'react'
import type { ModelInfo } from '../../shared/types.ts'
import { formatCost, modelColor, shortName } from '../format'
import type { Message } from '../types'

type Props = {
  messages: Message[]
  models: ModelInfo[]
  onRetry: (messageId: string) => void
}

export function MessageList({ messages, models, onRetry }: Props) {
  const endRef = useRef<HTMLDivElement>(null)
  const lastStatus = messages.at(-1)?.status

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, lastStatus])

  return (
    <div className="messages">
      <div className="messages-inner">
        {messages.map((m) => {
          if (m.role === 'user') {
            return (
              <div key={m.id} className="msg user">
                <div className="bubble">{m.content}</div>
              </div>
            )
          }
          const id = m.modelId ?? ''
          const model = models.find((x) => x.id === id)
          return (
            <div key={m.id} className="msg assistant">
              <div className="assistant-head">
                <span className="dot" style={{ background: modelColor(id) }} />
                <span>{shortName(model, id || 'Assistant')}</span>
                {m.status === undefined && m.latencyMs !== undefined && (
                  <span className="msg-meta">
                    {(m.latencyMs / 1000).toFixed(1)}s · {formatCost(m.costUsd)}
                  </span>
                )}
              </div>
              {m.status === 'pending' ? (
                <div className="assistant-body muted thinking">Thinking…</div>
              ) : m.status === 'error' ? (
                <div className="error-box">
                  <span>{m.content}</span>
                  <button className="ghost-btn small-btn" onClick={() => onRetry(m.id)}>
                    Retry
                  </button>
                </div>
              ) : (
                <div className="assistant-body">{m.content}</div>
              )}
            </div>
          )
        })}
        <div ref={endRef} />
      </div>
    </div>
  )
}
