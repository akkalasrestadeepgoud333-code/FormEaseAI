import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { detectFormRequest } from '../../shared/forms/templates'
import { API_BASE } from './api'
import { agentExplainPrompt, agentReviewPrompt, agentUiCopy } from './agentCopy'
import {
  AgentContext,
  assistantReplyText,
  loadSession,
  STORAGE_KEY,
  type AgentContextValue,
  type AgentFormBridge,
  type AgentFormSnapshot,
  type AgentMessage,
  type AgentPhase,
} from './agentContext'
import { fallbackAssistantReply, languageLocale, requestAssistantReply, type AssistantReply } from './assistant'
import { converseWithForm, isFormExitRequest, isGeneralConversation, type AgentFieldUpdate, type AgentProgress, type AgentValidationIssue } from './forms'
import { useLanguage } from './languageContext'
import {
  cancelSpeech,
  getSpeechRate,
  setSpeechRate as persistSpeechRate,
  speak,
  startListening,
  stopListening,
} from './speech'

type HealthResponse = {
  llm_model?: string
  llm_models?: { active?: string; available?: string[] }
}

const MODEL_KEY = 'formease_agent_model'

function loadModel() {
  try {
    return localStorage.getItem(MODEL_KEY) || null
  } catch {
    return null
  }
}

export function AgentProvider({ children }: { children: ReactNode }) {
  const { language } = useLanguage()
  const ui = agentUiCopy[language]
  const locale = languageLocale[language]
  const initialSession = useMemo(() => loadSession(), [])
  const [messages, setMessages] = useState<AgentMessage[]>(initialSession.messages)
  const [phase, setPhase] = useState<AgentPhase>('idle')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState<AgentFormSnapshot | null>(initialSession.form)
  const [reviewRequested, setReviewRequested] = useState(initialSession.reviewRequested)
  const [confirmed, setConfirmed] = useState(initialSession.confirmed)
  const [emotion, setEmotion] = useState('neutral')
  const [progress, setProgress] = useState<AgentProgress>({ filled: 0, total: 0, percent: 0 })
  const [pace, setPace] = useState(1)
  const [availableModels, setAvailableModels] = useState<string[]>([])
  const [connected, setConnected] = useState(false)
  const [model, setModelState] = useState<string | null>(loadModel)
  const [speechRate, setSpeechRateState] = useState(getSpeechRate)
  const bridgeRef = useRef<AgentFormBridge | null>(null)
  const navigate = useNavigate()
  const listeningRef = useRef(false)

  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ messages, form, reviewRequested, confirmed }),
      )
    } catch {
      return
    }
  }, [messages, form, reviewRequested, confirmed])

  useEffect(() => {
    let active = true
    fetch(`${API_BASE}/api/health`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('health'))))
      .then((data: HealthResponse) => {
        if (!active) return
        const models = data.llm_models?.available ?? []
        setAvailableModels(models)
        setModelState((current) => current || data.llm_models?.active || data.llm_model || null)
        setConnected(true)
      })
      .catch(() => {
        if (!active) return
        setConnected(false)
        setNotice(ui.disconnected)
      })
    return () => {
      active = false
    }
  }, [ui.disconnected])

  const setModel = useCallback((next: string | null) => {
    setModelState(next)
    try {
      if (next) localStorage.setItem(MODEL_KEY, next)
      else localStorage.removeItem(MODEL_KEY)
    } catch {
      return
    }
  }, [])

  const setSpeechRate = useCallback((rate: number) => {
    persistSpeechRate(rate)
    setSpeechRateState(getSpeechRate())
  }, [])

  const speakText = useCallback(
    (text: string, rateMultiplier = 1) => {
      if (!text.trim()) return
      setPhase('speaking')
      const supported = speak(
        text,
        locale,
        {
          onStart: () => {
            if (!listeningRef.current) setPhase('speaking')
          },
          onEnd: () => {
            if (!listeningRef.current) setPhase('idle')
          },
          onError: (message) => {
            setNotice(message)
            if (!listeningRef.current) setPhase('idle')
          },
        },
        rateMultiplier,
      )
      if (!supported) {
        setNotice(ui.error)
        setPhase('idle')
      }
    },
    [locale, ui.error],
  )

  const mergeBridgeUpdates = useCallback((updates: AgentFieldUpdate[]) => {
    if (updates.length === 0) return {}
    const merged = Object.fromEntries(updates.map((update) => [update.field, update.value]))
    const currentBridge = bridgeRef.current
    if (currentBridge) {
      bridgeRef.current = {
        ...currentBridge,
        values: { ...currentBridge.values, ...merged },
      }
    }
    return merged
  }, [])

  const sendMessage = useCallback(
    async (raw: string, options: { speak?: boolean } = {}) => {
      const value = raw.trim()
      if (!value) return

      const formExit = isFormExitRequest(value)
      if (formExit) {
        bridgeRef.current = null
        setForm(null)
        setReviewRequested(false)
        setConfirmed(false)
        setProgress({ filled: 0, total: 0, percent: 0 })
      }

      const liveBridge = bridgeRef.current
      const savedBridge: AgentFormBridge | null = form
        ? {
            key: form.key,
            template: form.template,
            values: form.values,
            applyUpdates: (updates: AgentFieldUpdate[]) => {
              const merged = mergeBridgeUpdates(updates)
              setForm((current) =>
                current ? { ...current, values: { ...current.values, ...merged } } : current,
              )
            },
          }
        : null
      const bridge = formExit ? null : liveBridge ?? savedBridge
      const generalChat = !bridge && isGeneralConversation(value)

      const userMessage: AgentMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'user',
        text: value,
        language,
      }
      setMessages((items) => [...items, userMessage])
      setPhase('processing')
      setNotice('')

      // "I want to apply for Aadhaar" -> open the guided, one-question-at-a-time form screen.
      // A request for a different form than the one in progress also opens that form.
      const detectedKey = generalChat ? null : detectFormRequest(value)
      const asksToSwitch = /\b(apply|fill|form|start|open|i want|i need|new|kavali|chahiye)\b|దరఖాస్తు|నింప|కావాలి|आवेदन|भरना|चाहिए/iu.test(value)
      const startKey = detectedKey && (!bridge?.template || (bridge.key !== detectedKey && asksToSwitch)) ? detectedKey : null
      if (startKey) {
        const opening =
          language === 'Telugu'
            ? 'సరే! ఫారమ్ తెరుస్తున్నాను. నేను ఒక్కో ప్రశ్న అడుగుతాను.'
            : language === 'Hindi'
              ? 'ठीक है! फ़ॉर्म खोल रहा हूँ। मैं एक-एक सवाल पूछूँगा।'
              : 'Sure! Opening the form. I will ask one question at a time.'
        setMessages((items) => [
          ...items,
          { id: `assistant-${Date.now()}`, role: 'assistant', text: opening, language, intent: 'open_form', emotion: 'happy' },
        ])
        setPhase('idle')
        navigate(`/fill/${startKey}`)
        return
      }

      const history = messages.map((item) => ({
        role: item.role,
        text: item.text,
        intent: item.intent,
        asked_field: item.askedField,
        validation_issues: item.validationIssues ?? [],
      }))
      let localReply = null

      if (bridge?.template) {
        try {
          localReply = await converseWithForm({
            message: value,
            formKey: bridge.key,
            values: bridge.values,
            language,
            history,
            model,
          })
        } catch {
          localReply = null
        }
      }

      let replyText = ''
      let reply: AssistantReply | undefined
      let intent = 'assistant'
      let askedField: string | undefined
      let validationIssues: AgentValidationIssue[] | undefined
      let replyEmotion = 'neutral'
      let replyPace = 1
      let failed = false

      if (localReply && localReply.intent !== 'source_question') {
        setConnected(true)
        replyText = localReply.text
        intent = localReply.intent
        askedField = localReply.question?.asked_field
        validationIssues = localReply.validation_issues
        replyEmotion = localReply.emotion ?? 'neutral'
        replyPace = localReply.pace ?? 1
        if (localReply.progress) setProgress(localReply.progress)
        if (localReply.field_updates.length > 0) {
          const merged = mergeBridgeUpdates(localReply.field_updates)
          bridge?.applyUpdates(localReply.field_updates)
          setForm((current) =>
            current ? { ...current, values: { ...current.values, ...merged } } : current,
          )
        }
        if (localReply.requires_review) setReviewRequested(true)
      } else {
        try {
          reply = await requestAssistantReply(value, language, model, history)
          setConnected(true)
          replyText = assistantReplyText(reply)
          replyEmotion = reply.emotion ?? 'neutral'
        } catch {
          setConnected(false)
          reply = fallbackAssistantReply(value, language, history)
          replyText = assistantReplyText(reply)
          replyEmotion = reply.emotion ?? 'neutral'
          intent = 'assistant'
          setNotice(ui.backendError)
        }
      }

      setEmotion(replyEmotion)
      setPace(replyPace)
      setMessages((items) => [
        ...items,
        {
          id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: 'assistant',
          text: replyText,
          language,
          reply,
          intent,
          askedField,
          validationIssues,
          emotion: replyEmotion,
        },
      ])

      if (failed) {
        setPhase('error')
        return
      }
      if (options.speak === false) {
        setPhase('idle')
        return
      }
      speakText(replyText, replyPace)
    },
    [form, language, mergeBridgeUpdates, messages, model, navigate, speakText, ui.backendError],
  )

  const toggleListening = useCallback(() => {
    if (listeningRef.current) {
      listeningRef.current = false
      const transcribingNow = stopListening()
      if (transcribingNow) {
        setPhase('processing')
        setNotice(ui.transcribing)
      } else {
        setPhase('idle')
      }
      return
    }

    cancelSpeech()
    setNotice('Listening — speak naturally. Your words will be sent automatically when you stop.')
    listeningRef.current = true
    setPhase('listening')
    const handle = startListening(
      locale,
      (transcript) => {
        listeningRef.current = false
        void sendMessage(transcript, { speak: true })
      },
      (message) => {
        listeningRef.current = false
        setNotice(message)
        setPhase('error')
      },
      {
        onStart: () => setPhase('listening'),
        onPartial: (text) => setNotice(`I hear: ${text}`),
        onTranscribing: () => {
          setPhase('processing')
          setNotice(ui.transcribing)
        },
        onFallback: () => {
          if (listeningRef.current) setNotice(ui.fallback)
        },
        onEnd: () => {
          if (!listeningRef.current) return
          listeningRef.current = false
          setPhase('idle')
        },
      },
    )
    if (!handle) {
      listeningRef.current = false
      setNotice(ui.error)
      setPhase('error')
    }
  }, [locale, sendMessage, ui.error, ui.fallback, ui.transcribing])

  const interrupt = useCallback(() => {
    cancelSpeech()
    setPhase('listening')
    if (!listeningRef.current) toggleListening()
  }, [toggleListening])

  const repeatLast = useCallback(() => {
    const last = [...messages].reverse().find((item) => item.role === 'assistant')
    if (last) speakText(last.text, pace)
  }, [messages, pace, speakText])

  const explainField = useCallback(() => {
    void sendMessage(agentExplainPrompt(language), { speak: true })
  }, [language, sendMessage])

  const registerForm = useCallback((bridge: AgentFormBridge) => {
    bridgeRef.current = bridge
    const next: AgentFormSnapshot = {
      key: bridge.key,
      template: bridge.template,
      values: { ...bridge.values },
    }
    setForm((current) => {
      if (
        current?.key === next.key &&
        current?.template?.key === next.template?.key &&
        JSON.stringify(current.values) === JSON.stringify(next.values)
      ) {
        return current
      }
      return next
    })
  }, [])

  const clearForm = useCallback(() => {
    bridgeRef.current = null
    setForm(null)
    setConfirmed(false)
    setReviewRequested(false)
    setProgress({ filled: 0, total: 0, percent: 0 })
  }, [])

  const requestReview = useCallback(() => {
    void sendMessage(agentReviewPrompt(language), { speak: true })
  }, [language, sendMessage])

  const confirmReview = useCallback(() => {
    setConfirmed(true)
    setReviewRequested(false)
    speakText(ui.confirmation, pace)
  }, [pace, speakText, ui.confirmation])

  const invalidateReview = useCallback(() => {
    setConfirmed(false)
    setReviewRequested(false)
  }, [])

  const resetConversation = useCallback(() => {
    cancelSpeech()
    stopListening()
    listeningRef.current = false
    setMessages([])
    setNotice('')
    setPhase('idle')
    setReviewRequested(false)
    setConfirmed(false)
    setEmotion('neutral')
    setPace(1)
    setProgress({ filled: 0, total: 0, percent: 0 })
  }, [])

  const value = useMemo<AgentContextValue>(
    () => ({
      messages,
      phase,
      notice,
      form,
      reviewRequested,
      confirmed,
      emotion,
      progress,
      model,
      availableModels,
      connected,
      speechRate,
      setModel,
      setSpeechRate,
      explainField,
      repeatLast,
      sendMessage,
      toggleListening,
      interrupt,
      speakText,
      registerForm,
      clearForm,
      requestReview,
      confirmReview,
      invalidateReview,
      resetConversation,
    }),
    [
      messages,
      phase,
      notice,
      form,
      reviewRequested,
      confirmed,
      emotion,
      progress,
      model,
      availableModels,
      connected,
      speechRate,
      setModel,
      setSpeechRate,
      explainField,
      repeatLast,
      sendMessage,
      toggleListening,
      interrupt,
      speakText,
      registerForm,
      clearForm,
      requestReview,
      confirmReview,
      invalidateReview,
      resetConversation,
    ],
  )

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
}
