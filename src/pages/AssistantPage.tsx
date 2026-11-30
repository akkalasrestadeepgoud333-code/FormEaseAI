import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  AlertTriangle,
  ExternalLink,
  FileAudio,
  FileText,
  Loader2,
  Mic,
  Send,
  Sparkles,
  UploadCloud,
  Volume2,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CameraCapture } from '../components/CameraCapture'
import { LanguageSelect } from '../components/LanguageSelect'
import { useAgent } from '../lib/agentContext'
import { assistantUiCopy } from '../lib/assistant'
import { analyzeForm, savePendingForm } from '../lib/forms'
import { useLanguage } from '../lib/languageContext'
import { findTemplate, mentionedForm } from '../../shared/forms/templates'
import { pick, toLang } from '../../shared/forms/i18n'

const fillWithMe: Record<string, string> = {
  English: 'Fill the {form} with me',
  Telugu: '{form} నాతో కలిసి నింపండి',
  Hindi: '{form} मेरे साथ भरें',
}
import { getSpeechVolume, setSpeechVolume, transcribeAudioFile } from '../lib/speech'

export function AssistantPage() {
  const { language } = useLanguage()
  const ui = assistantUiCopy[language]
  const agent = useAgent()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialQuery = searchParams.get('q') ?? ''
  const [input, setInput] = useState('')
  const [attachedFile, setAttachedFile] = useState('')
  const [transcribing, setTranscribing] = useState(false)
  const [volume, setVolume] = useState(getSpeechVolume)
  const [notice, setNotice] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const processedRef = useRef('')
  const messages = agent.messages
  const thinking = agent.phase === 'processing'
  const listening = agent.phase === 'listening'

  useEffect(() => {
    if (initialQuery && processedRef.current !== initialQuery) {
      processedRef.current = initialQuery
      setInput(initialQuery)
      void agent.sendMessage(initialQuery, { speak: false })
    }
  }, [agent, initialQuery])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, thinking])

  const submit = () => {
    void agent.sendMessage(input, { speak: false })
    setInput('')
    setAttachedFile('')
  }

  const handleVoice = () => {
    agent.toggleListening()
    setNotice(ui.listening)
  }

  const analyzeFormFile = async (file: File) => {
    setAttachedFile(file.name)
    setNotice(ui.scanning)
    try {
      const result = await analyzeForm({ file, language })
      savePendingForm(result)
      setNotice(ui.formScanned)
      navigate('/forms')
    } catch {
      setNotice(ui.scanFailed)
    }
  }

  const handleFormFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void analyzeFormFile(file)
  }

  const handleCapturedPhoto = (blob: Blob, fileName: string) => {
    void analyzeFormFile(new File([blob], fileName, { type: blob.type || 'image/jpeg' }))
  }

  const handleAudioFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setTranscribing(true)
    setNotice(ui.transcribing)
    try {
      const transcript = await transcribeAudioFile(file, language.toLowerCase())
      setInput(transcript)
      setNotice(ui.voiceTranscribed)
    } catch {
      setNotice(ui.voiceFailed)
    } finally {
      setTranscribing(false)
      event.target.value = ''
    }
  }

  const speakReply = (text: string) => {
    agent.speakText(text)
    setNotice(ui.speaking)
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <h1 className="text-lg font-semibold tracking-tight text-ink">{ui.title}</h1>
          </div>
          <p className="mt-1 text-xs text-muted">{ui.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
              agent.connected ? 'bg-emerald-50 text-success' : 'bg-red-50 text-danger'
            }`}
            role="status"
          >
            {agent.connected ? ui.connected : ui.disconnected}
          </span>
          <LanguageSelect compact />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-6" aria-live="polite">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-2xl pt-10 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-brand-soft text-brand">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-ink">{ui.emptyTitle}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">{ui.emptyBody}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {ui.examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => void agent.sendMessage(example, { speak: false })}
                  className="rounded-full border border-line bg-surface px-3 py-2 text-xs text-muted hover:border-brand/40 hover:text-ink"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-5">
            {messages.map((message) => (
              <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {message.role === 'user' ? (
                  <div lang={message.language} className="max-w-[90%] break-words [overflow-wrap:anywhere] rounded-2xl rounded-br-sm bg-brand px-4 py-3 text-[15px] leading-7 text-white">
                    {message.text}
                    <span className="mt-1 block text-[10px] text-white/70">{message.language}</span>
                  </div>
                ) : (
                  <div lang={message.language} className="w-full rounded-2xl rounded-bl-sm border border-line bg-surface p-5 text-[15px] leading-7 [overflow-wrap:anywhere]">
                    <div className="flex items-center justify-between gap-3">
                      <span />
                      <button
                        type="button"
                        onClick={() =>
                          speakReply(
                            message.reply
                              ? [
                                  message.reply.intro,
                                  ...message.reply.sections.flatMap((section) => [section.title, ...section.items]),
                                  message.reply.note,
                                ]
                                  .filter(Boolean)
                                  .join('. ')
                              : message.text,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted hover:bg-brand-soft hover:text-brand"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> {ui.speak}
                      </button>
                    </div>
                    {message.reply && (
                      <>
                        <p className="mt-3 text-[15px] leading-7 text-ink">{message.reply.intro}</p>
                        <div className="mt-4 space-y-4">
                          {message.reply.sections.map((section) => (
                            <div key={section.title}>
                              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">{section.title}</h4>
                              <ul className="mt-2 space-y-1.5">
                                {section.items.map((item) => (
                                  <li key={item} className="flex gap-2 text-[15px] leading-7 text-ink">
                                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand" aria-hidden="true" />
                                    {item.startsWith('http') ? (
                                      <a href={item} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
                                        {item} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                      </a>
                                    ) : (
                                      <span>{item}</span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                        {message.reply.note?.trim() && <p className="mt-4 rounded-lg bg-canvas p-3 text-sm leading-6 text-muted">{message.reply.note}</p>}
                        {(() => {
                          // The person talked about a form: offer to fill it together, one question at a time.
                          const index = messages.findIndex((item) => item.id === message.id)
                          const asked = [...messages.slice(0, index)].reverse().find((item) => item.role === 'user')
                          const key = asked ? mentionedForm(asked.text) : null
                          const template = key ? findTemplate(key) : null
                          if (!template) return null
                          return (
                            <button
                              type="button"
                              onClick={() => navigate(`/fill/${key}`)}
                              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-base font-semibold text-white hover:bg-brand/90 sm:w-auto"
                            >
                              {fillWithMe[language].replace('{form}', pick(template.title, toLang(language)))}
                            </button>
                          )
                        })()}
                        {message.reply?.refusal_receipt && (
                          <p className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-warning">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {message.reply.refusal_receipt}
                          </p>
                        )}
                        {message.reply?.sources && message.reply.sources.length > 0 && (
                          <details className="mt-3 rounded-lg border border-line bg-canvas p-3">
                            <summary className="cursor-pointer text-xs font-medium text-ink">{ui.sourceSidebar}</summary>
                            <div className="mt-3 space-y-2">
                              {message.reply.sources.map((source) => (
                                <div key={`${source.title}-${source.url}`} className="rounded-lg border border-line bg-surface p-2">
                                  <p className="text-[11px] font-semibold text-ink">{source.title}</p>
                                  <a href={source.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 break-all text-[11px] text-brand hover:underline">
                                    {source.url} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                  {source.last_checked && <p className="mt-1 text-[10px] text-muted">{ui.lastChecked}: {source.last_checked}</p>}
                                  <p className="mt-1 text-[11px] leading-5 text-muted">{source.excerpt}</p>
                                </div>
                              ))}
                            </div>
                          </details>
                        )}
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                          {message.reply.suggested.map((suggestion) => (
                            <button
                              key={suggestion}
                              type="button"
                              onClick={() => void agent.sendMessage(suggestion, { speak: false })}
                              className="rounded-full border border-line px-3 py-1.5 text-xs text-muted hover:border-brand/40 hover:text-ink"
                            >
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
            {thinking && (
              <div className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" /> {ui.preparing}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="border-t border-line pt-4">
        {(agent.notice || notice) && <p className="mb-2 text-xs text-muted" role="status">{agent.notice || notice}</p>}
        <div className="surface rounded-xl p-3">
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={handleVoice}
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg border transition-colors ${
                listening ? 'border-danger/30 bg-red-50 text-danger' : 'border-line text-muted hover:border-brand/40 hover:text-ink'
              }`}
              aria-label={listening ? ui.voiceStopLabel : ui.voiceStartLabel}
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  submit()
                }
              }}
              rows={1}
              placeholder={ui.placeholder}
              aria-label={ui.messageLabel}
              className="max-h-44 min-h-14 flex-1 resize-none bg-transparent py-2 text-[15px] leading-6 text-ink outline-none placeholder:text-muted/70"
            />
            <button
              type="button"
              onClick={submit}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand text-white hover:bg-brand-hover"
              aria-label={ui.sendLabel}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted hover:text-ink">
              {transcribing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileAudio className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {transcribing ? ui.transcribing : ui.uploadVoice}
              <input
                type="file"
                accept="audio/*"
                aria-label={ui.uploadVoice}
                className="sr-only"
                disabled={transcribing}
                onChange={handleAudioFile}
              />
            </label>
            <CameraCapture
              buttonLabel="Take form photo"
              className="inline-flex items-center gap-2 text-xs text-muted hover:text-ink"
              onCapture={handleCapturedPhoto}
            />
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted hover:text-ink">
              <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
              {attachedFile || ui.attach}
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                aria-label={ui.attach}
                className="sr-only"
                onChange={(event) => void handleFormFile(event)}
              />
            </label>
            <span className="flex items-center gap-1.5 text-[11px] text-muted">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              {ui.filesNotice}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-3 border-t border-line pt-2">
            <label className="flex items-center gap-2 text-[11px] text-muted">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              {ui.voiceVolume}
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  setVolume(next)
                  setSpeechVolume(next)
                }}
                aria-label={ui.voiceVolume}
                className="h-1.5 w-28 accent-[var(--color-brand)]"
              />
              <span className="w-9 text-right">{Math.round(volume * 100)}%</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}
