import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Bot,
  BriefcaseBusiness,
  GraduationCap,
  Landmark,
  MapPin,
  Mic,
  MicOff,
  Send,
  UserRoundPlus,
  X,
  ClipboardCheck,
} from 'lucide-react'
import { fetchApplications } from '../../features/youth/api'
import { fetchOpportunities } from '../../features/opportunities/api'
import { fetchSchemes, fetchStudentApplications } from '../../features/schemes/api'

const topics = [
  {
    id: 'registration',
    label: 'Registration',
    icon: UserRoundPlus,
    path: '/register',
    keywords: ['register', 'registration', 'sign up', 'account', 'నమోదు', 'రిజిస్ట్రేషన్', 'ఖాతా'],
  },
  {
    id: 'schemes',
    label: 'Government Schemes',
    icon: Landmark,
    path: '/schemes',
    keywords: ['scheme', 'schemes', 'government'],
  },
  {
    id: 'training',
    label: 'Training',
    icon: GraduationCap,
    path: '/trainings',
    keywords: ['training', 'trainings', 'course', 'skill'],
  },
  {
    id: 'jobs',
    label: 'Jobs',
    icon: BriefcaseBusiness,
    path: '/jobs',
    keywords: ['job', 'jobs', 'employment', 'work'],
  },
  {
    id: 'applications',
    label: 'Application Status',
    icon: ClipboardCheck,
    path: '/applications',
    keywords: ['application', 'applications', 'status', 'tracking', 'track'],
  },
  {
    id: 'opportunities',
    label: 'Nearby Opportunities',
    icon: MapPin,
    path: '/opportunities',
    keywords: ['nearby', 'opportunit', 'location', 'district'],
  },
]

function getTopic(text) {
  const normalized = text.toLowerCase()
  return topics.find((item) => item.keywords.some((keyword) => normalized.includes(keyword)))
}

async function getAnswer(text) {
  const topic = getTopic(text)
  if (!topic)
    return {
      text: 'I can help with registration, government schemes, training, jobs, application status, and nearby opportunities. Please choose one of those topics or ask about it.',
      path: null,
      label: null,
    }

  if (topic.id === 'registration') {
    return {
      text: 'Create your YUVATHA account or sign in to complete your youth profile.',
      path: topic.path,
      label: 'Open registration',
    }
  }

  if (topic.id === 'applications') {
    const results = await Promise.allSettled([fetchApplications(), fetchStudentApplications()])
    const opportunityApps = results[0].status === 'fulfilled' ? results[0].value?.items || [] : []
    const schemeApps = results[1].status === 'fulfilled' ? results[1].value || [] : []
    const items = [
      ...opportunityApps.map((item) => ({
        ...item,
        displayTitle: item.title || item.opportunityTitle || 'Opportunity application',
        href: `/applications/${encodeURIComponent(item.id)}`,
      })),
      ...schemeApps.map((item) => ({
        ...item,
        displayTitle: item.scheme?.title || 'Scheme application',
        href: `/student/applications/${encodeURIComponent(item.id)}`,
      })),
    ].slice(0, 5)
    if (!items.length && results.every((result) => result.status === 'rejected')) {
      return {
        text: 'Sign in to view your application statuses and tracking timelines.',
        path: '/student/login',
        label: 'Sign in',
      }
    }
    return {
      text: items.length
        ? 'Here are your latest application statuses. Open an item to view its tracking timeline.'
        : 'You do not have any applications yet. Browse schemes or opportunities to get started.',
      path: items.length ? null : '/opportunities',
      label: items.length ? null : 'Browse opportunities',
      suggestions: items.map((item) => ({
        label: `${item.displayTitle} — ${String(item.status || 'submitted').replaceAll('_', ' ')}`,
        path: item.href,
      })),
    }
  }

  if (topic.id === 'schemes') {
    const items = (await fetchSchemes({ page: 1, limit: 3 })).slice(0, 3)
    return {
      text: items.length
        ? 'These schemes are currently listed in the portal:'
        : 'There are no schemes listed right now. Check the schemes page again later.',
      path: '/schemes',
      label: 'View all schemes',
      suggestions: items.map((item) => ({
        label: item.title,
        path: `/schemes/${encodeURIComponent(item.id)}`,
      })),
    }
  }

  const params = { page: 1, limit: 3 }
  if (topic.id === 'training') params.type = 'training'
  if (topic.id === 'jobs') params.type = 'job'
  const items = (await fetchOpportunities(params)).items || []
  const visibleItems = items.slice(0, 3)
  const labels = {
    training: 'training programs',
    jobs: 'job opportunities',
    opportunities: 'opportunities',
  }
  return {
    text: visibleItems.length
      ? `Here are some ${labels[topic.id]} currently listed in the portal:`
      : `No ${labels[topic.id]} are listed right now. Please check again later.`,
    path: topic.path,
    label: `Browse ${labels[topic.id]}`,
    suggestions: visibleItems.map((item) => ({
      label: item.title,
      path: `/opportunities/${encodeURIComponent(item.id)}`,
    })),
  }
}

export default function YuvathaAssistant() {
  const { i18n } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [listening, setListening] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const [messages, setMessages] = useState([])
  const [sending, setSending] = useState(false)
  const recognitionRef = useRef(null)
  const messageListRef = useRef(null)

  useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages])

  useEffect(() => () => recognitionRef.current?.stop(), [])

  const answerQuestion = async (question) => {
    const cleaned = question.trim()
    if (!cleaned) return null
    const messageId = `${Date.now()}-${Math.random()}`
    setMessages((current) => [...current, { id: `${messageId}-q`, from: 'user', text: cleaned }])
    setSending(true)
    try {
      const answer = await getAnswer(cleaned)
      setMessages((current) => [...current, { id: `${messageId}-a`, from: 'assistant', ...answer }])
      return answer
    } catch {
      const answer = {
        text: 'I could not load portal information just now. Please check your connection and try again.',
        path: null,
        label: null,
      }
      setMessages((current) => [...current, { id: `${messageId}-a`, from: 'assistant', ...answer }])
      return answer
    } finally {
      setSending(false)
    }
  }

  const sendMessage = (event) => {
    event.preventDefault()
    if (!input.trim()) return
    answerQuestion(input)
    setInput('')
  }

  const askByVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setVoiceError('Voice input is not supported in this browser. Please type your question.')
      return
    }
    setVoiceError('')
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    const recognition = new SpeechRecognition()
    recognition.lang = i18n.language === 'te' ? 'te-IN' : 'en-IN'
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = async (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || ''
      setInput(transcript)
      const answer = await answerQuestion(transcript)
      if (getTopic(transcript)?.id === 'registration' && answer?.path) {
        setOpen(false)
        navigate(answer.path)
      }
      if (answer && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(answer.text))
      }
    }
    recognition.onerror = () =>
      setVoiceError('We could not hear that. Please try again or type your question.')
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
    try {
      recognition.start()
      setListening(true)
    } catch {
      setVoiceError('Voice input could not start. Please try again or type your question.')
      setListening(false)
    }
  }

  const chooseTopic = (topic) => {
    setVoiceError('')
    if (topic.id === 'registration') {
      setOpen(false)
      navigate(topic.path)
      return
    }
    answerQuestion(topic.label)
  }

  // Below lg the bottom navigation fills the last 66px: sit above it, not on its Profile tab.
  return (
    <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-[60] flex flex-col items-end gap-3 lg:bottom-6 lg:right-6">
      {open && (
        <section
          aria-label="YUVATHA AI Assistant"
          className="flex h-[min(680px,calc(100dvh-11.5rem))] lg:h-[min(680px,calc(100dvh-7rem))] w-[min(760px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-slate-700 bg-[#080b09] text-white shadow-2xl"
        >
          <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest-600 text-white">
              <Bot className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">YUVATHA AI Assistant</h2>
              <p className="mt-0.5 text-xs font-semibold text-emerald-400">Voice + Text Support</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="grid h-10 w-10 place-items-center rounded-xl text-slate-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          <div ref={messageListRef} className="min-h-0 flex-1 overflow-y-auto p-4">
            <h3 className="text-lg font-bold">Namaskaram! Welcome to YUVATHA 👋</h3>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              I can help with registration, government schemes, training, jobs, and applications.
            </p>

            <div className="mt-5 border-t border-white/10 pt-4">
              <h3 className="text-sm font-semibold">How can I help you?</h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {topics.map(({ id, label, icon: Icon, ...topic }) => (
                  <button
                    key={id}
                    type="button"
                    disabled={sending}
                    onClick={() => chooseTopic({ id, label, ...topic })}
                    className="flex min-h-[66px] flex-col items-start justify-center gap-1 rounded-xl border border-white/15 px-3 py-2 text-left text-sm font-semibold hover:border-emerald-500 hover:bg-emerald-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-wait disabled:opacity-50"
                  >
                    <Icon className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {messages.length > 0 && (
              <ol aria-live="polite" className="mt-4 space-y-3 border-t border-white/10 pt-4">
                {messages.map((message) => (
                  <li
                    key={message.id}
                    className={`max-w-[90%] rounded-2xl px-3 py-2 text-sm leading-5 ${message.from === 'user' ? 'ml-auto bg-forest-700 text-white' : 'border border-white/10 bg-white/5 text-slate-100'}`}
                  >
                    <p>{message.text}</p>
                    {message.path && (
                      <Link
                        to={message.path}
                        onClick={() => setOpen(false)}
                        className="mt-2 inline-flex min-h-8 items-center font-semibold text-emerald-300 underline underline-offset-2"
                      >
                        {message.label}
                        <span className="sr-only">: open page</span>
                      </Link>
                    )}
                    {message.suggestions?.map((suggestion) => (
                      <Link
                        key={suggestion.path}
                        to={suggestion.path}
                        onClick={() => setOpen(false)}
                        className="mt-2 block font-semibold text-emerald-300 underline underline-offset-2"
                      >
                        {suggestion.label}
                      </Link>
                    ))}
                  </li>
                ))}
                {sending && (
                  <li role="status" className="text-sm text-slate-400">
                    Checking portal information...
                  </li>
                )}
              </ol>
            )}
          </div>

          <div className="border-t border-white/10 p-3">
            <p className="mb-2 text-xs font-semibold text-slate-300">
              Ask using your voice or type a message
            </p>
            <form onSubmit={sendMessage} className="flex items-center gap-2">
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                aria-label="Ask YUVATHA Assistant"
                placeholder="Type your question..."
                className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white outline-none placeholder:text-slate-400 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400"
              />
              <button
                type="button"
                onClick={askByVoice}
                aria-label={listening ? 'Stop voice input' : 'Ask using your voice'}
                aria-pressed={listening}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${listening ? 'bg-red-600 text-white' : 'bg-forest-600 text-white hover:bg-forest-500'}`}
              >
                {listening ? (
                  <MicOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Mic className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
              <button
                type="submit"
                disabled={!input.trim() || sending}
                aria-label="Send message"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-5 w-5" aria-hidden="true" />
              </button>
            </form>
            {voiceError && (
              <p role="status" className="mt-2 text-xs text-amber-300">
                {voiceError}
              </p>
            )}
          </div>
        </section>
      )}
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? 'Close YUVATHA Assistant' : 'Open YUVATHA Assistant'}
        aria-expanded={open}
        className="grid h-14 w-14 place-items-center rounded-full bg-forest-600 text-white shadow-lg transition hover:scale-105 hover:bg-forest-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600 focus-visible:ring-offset-2"
      >
        {open ? (
          <X className="h-6 w-6" aria-hidden="true" />
        ) : (
          <Bot className="h-6 w-6" aria-hidden="true" />
        )}
      </button>
    </div>
  )
}
