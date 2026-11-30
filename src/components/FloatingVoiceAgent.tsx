import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  Gauge,
  HeartHandshake,
  Loader2,
  Mic,
  Repeat2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { agentUiCopy } from '../lib/agentCopy'
import { useAgent } from '../lib/agentContext'
import { useLanguage } from '../lib/languageContext'

const statusCopyKey = {
  idle: 'idle',
  listening: 'listening',
  processing: 'processing',
  speaking: 'speaking',
  error: 'error',
} as const

export function FloatingVoiceAgent() {
  const { language } = useLanguage()
  const ui = agentUiCopy[language]
  const agent = useAgent()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  // The guided form screen has its own big microphone; a second floating one would confuse people.
  const hidden = useLocation().pathname.includes('/fill')

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [agent.messages, agent.phase, open])

  const latestIssues = [...agent.messages]
    .reverse()
    .find((item) => item.role === 'assistant')?.validationIssues

  const totalFields = agent.form?.template?.fields.length ?? 0
  const filledCount = agent.form?.template
    ? agent.form.template.fields.filter((field) => agent.form?.values[field.id]?.trim()).length
    : 0
  const progressPercent = totalFields ? Math.round((filledCount * 100) / totalFields) : 0
  const hasAssistantMessage = agent.messages.some((item) => item.role === 'assistant')
  const emotionLabel = ui.emotionLabels[agent.emotion] ?? ui.emotionLabels.neutral

  const handleMic = () => {
    if (agent.phase === 'speaking') {
      agent.interrupt()
      return
    }
    agent.toggleListening()
  }

  const send = () => {
    const value = input.trim()
    if (!value) return
    setInput('')
    void agent.sendMessage(value, { speak: true })
  }

  if (hidden) return null
  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 print:hidden">
      {open && (
        <section
          aria-label={ui.title}
          className="flex max-h-[min(88vh,48rem)] w-[min(96vw,34rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line bg-canvas p-4">
            <div className="flex items-start gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-ink">{ui.title}</h2>
                <p className="mt-0.5 text-[11px] leading-4 text-muted">{ui.subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={ui.closeLabel}
              className="rounded-md p-1 text-muted hover:bg-surface hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                agent.phase === 'error'
                  ? 'bg-red-50 text-danger'
                  : agent.phase === 'listening'
                    ? 'bg-brand-soft text-brand'
                    : agent.phase === 'processing'
                      ? 'bg-amber-50 text-warning'
                      : 'bg-emerald-50 text-success'
              }`}
              role="status"
            >
              {agent.phase === 'processing' ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              ) : agent.phase === 'speaking' ? (
                <Sparkles className="h-3 w-3" aria-hidden="true" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              )}
              {ui[statusCopyKey[agent.phase]]}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${
                agent.connected ? 'bg-emerald-50 text-success' : 'bg-red-50 text-danger'
              }`}
              role="status"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              {agent.connected ? ui.connected : ui.disconnected}
            </span>
            {agent.emotion !== 'neutral' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] text-brand">
                <HeartHandshake className="h-3 w-3" aria-hidden="true" /> {emotionLabel}
              </span>
            )}
            {agent.form?.template && (
              <span className="rounded-full bg-canvas px-2.5 py-1 text-[11px] text-muted">
                {ui.context}: {agent.form.template.title[language === 'Telugu' ? 'te' : language === 'Hindi' ? 'hi' : 'en'] ?? agent.form.template.title.en}
              </span>
            )}
          </div>

          {agent.form?.template && (
            <div className="border-b border-line px-4 py-2">
              <div className="flex items-center justify-between text-[10px] text-muted">
                <span>{ui.progressLabel}</span>
                <span>{filledCount}/{totalFields} · {progressPercent}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-canvas">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {agent.messages.length === 0 ? (
              <p className="rounded-xl bg-canvas p-3 text-xs leading-5 text-muted">{ui.noForm}</p>
            ) : (
              agent.messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    lang={message.language}
                    className={`max-w-full break-words [overflow-wrap:anywhere] rounded-2xl px-3 py-2 text-sm leading-6 ${
                      message.role === 'user'
                        ? 'rounded-br-sm bg-brand text-white'
                        : 'rounded-bl-sm border border-line bg-canvas text-ink'
                    }`}
                  >
                    {message.text}
                    {message.role === 'assistant' && message.reply?.model && (
                      <span className="mt-1 block text-[10px] text-muted">Model: {message.reply.model}</span>
                    )}
                    {message.role === 'assistant' && message.intent === 'field_update' && (
                      <span className="mt-1 flex items-center gap-1 text-[10px] text-success">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> {ui.filled}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
            {latestIssues && latestIssues.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="flex items-center gap-1 text-[11px] font-medium text-warning">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" /> {ui.issues}
                </p>
                <ul className="mt-1 space-y-1 text-[11px] leading-4 text-muted">
                  {latestIssues.map((issue) => (
                    <li key={`${issue.field}-${issue.type}`}>{issue.label}: {issue.message}</li>
                  ))}
                </ul>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {agent.notice && (
            <p className="border-t border-line px-4 py-2 text-[11px] text-muted" role="status">
              {agent.notice}
            </p>
          )}

          <div className="border-t border-line p-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={agent.explainField}
                disabled={!agent.form?.template}
                className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] text-muted hover:border-brand/40 hover:text-ink disabled:opacity-50"
              >
                <BookOpen className="h-3 w-3" aria-hidden="true" /> {ui.explainLabel}
              </button>
              <button
                type="button"
                onClick={agent.repeatLast}
                disabled={!hasAssistantMessage}
                className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] text-muted hover:border-brand/40 hover:text-ink disabled:opacity-50"
              >
                <Repeat2 className="h-3 w-3" aria-hidden="true" /> {ui.repeatLabel}
              </button>
              <button
                type="button"
                onClick={() => agent.setSpeechRate(Math.max(0.7, Math.round((agent.speechRate - 0.1) * 100) / 100))}
                className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted hover:border-brand/40 hover:text-ink"
              >
                {ui.slowLabel}
              </button>
              <button
                type="button"
                onClick={() => agent.setSpeechRate(Math.min(1.3, Math.round((agent.speechRate + 0.1) * 100) / 100))}
                className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted hover:border-brand/40 hover:text-ink"
              >
                {ui.fasterLabel}
              </button>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-[10px] text-muted">
                {ui.modelLabel}
                <select
                  value={agent.model ?? ''}
                  onChange={(event) => agent.setModel(event.target.value || null)}
                  className="mt-1 w-full rounded-md border border-line bg-canvas px-2 py-1 text-[11px] text-ink"
                >
                  <option value="">{ui.modelAuto}</option>
                  {agent.model && !agent.availableModels.includes(agent.model) && (
                    <option value={agent.model}>{agent.model}</option>
                  )}
                  {agent.availableModels.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label className="text-[10px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <Gauge className="h-3 w-3" aria-hidden="true" /> {ui.speedLabel} {agent.speechRate.toFixed(2)}x
                </span>
                <input
                  type="range"
                  min={0.7}
                  max={1.3}
                  step={0.05}
                  value={agent.speechRate}
                  onChange={(event) => agent.setSpeechRate(Number(event.target.value))}
                  aria-label={ui.speedLabel}
                  className="mt-2 w-full accent-brand"
                />
              </label>
            </div>

            <div className="mt-2 flex items-end gap-2">
              <button
                type="button"
                onClick={handleMic}
                aria-label={
                  agent.phase === 'speaking'
                    ? ui.interruptLabel
                    : agent.phase === 'listening'
                      ? ui.micStopLabel
                      : ui.micLabel
                }
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg border transition-colors ${
                  agent.phase === 'listening'
                    ? 'border-danger/30 bg-red-50 text-danger'
                    : agent.phase === 'speaking'
                      ? 'border-brand/30 bg-brand-soft text-brand'
                      : 'border-line text-muted hover:border-brand/40 hover:text-ink'
                }`}
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    send()
                  }
                }}
                placeholder={ui.placeholder}
                aria-label={ui.placeholder}
                className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-brand"
              />
              <button
                type="button"
                onClick={send}
                aria-label={ui.sendLabel}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand text-white hover:bg-brand-hover"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={agent.requestReview}
                disabled={!agent.form?.template}
                className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted hover:border-brand/40 hover:text-ink disabled:opacity-50"
              >
                {ui.reviewLabel}
              </button>
              <button
                type="button"
                onClick={agent.confirmReview}
                disabled={!agent.reviewRequested}
                className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] text-success disabled:opacity-50"
              >
                {ui.confirmLabel}
              </button>
              <button
                type="button"
                onClick={agent.resetConversation}
                aria-label={ui.clearLabel}
                className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] text-muted hover:bg-canvas hover:text-ink"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" /> {ui.clearLabel}
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-4 text-muted">{ui.privacy}</p>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? ui.closeLabel : ui.openLabel}
        aria-expanded={open}
        className="relative grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-lg shadow-brand/25 transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-brand/40 focus:ring-offset-2"
      >
        <Mic className="h-5 w-5" aria-hidden="true" />
        <span
          className={`absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
            agent.phase === 'error'
              ? 'bg-danger'
              : agent.phase === 'listening' || agent.phase === 'speaking'
                ? 'bg-warning'
                : 'bg-success'
          }`}
          aria-hidden="true"
        />
      </button>
    </div>
  )
}
