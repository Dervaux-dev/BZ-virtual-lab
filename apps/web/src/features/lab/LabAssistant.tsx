import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
  assistantGuideContent,
  assistantGuides,
  assistantGuidesForSubject,
  assistantSearchUrl,
  assistantVideoThumbnail,
  assistantVideoUrl,
  matchAssistantGuides,
  type AssistantGuide,
} from '@bz/core'
import type { Subject } from '../../lib/types'
import { useExperiment } from '../../store/experiment'

type ChatMessage =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; guide: AssistantGuide | null; query: string }

function youtubeSearchFor(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${query} experiment`)}`
}

/**
 * Offline "ask the assistant" helper for the lab. A student types a request
 * such as "How do I make neutralisation?" and gets the step-by-step method
 * plus a short YouTube video. Everything except the video/thumbnail is local:
 * matching runs against the bundled guide list, so it also works offline.
 */
export function LabAssistant({ subject }: { subject: Subject }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const loadNeutralisationDemo = useExperiment((state) => state.loadNeutralisationDemo)

  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const nextIdRef = useRef(1)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const subjectGuides = useMemo(() => assistantGuidesForSubject(assistantGuides, subject), [subject])

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open])

  useEffect(() => {
    const node = scrollRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, open])

  const ask = (raw: string): void => {
    const query = raw.trim()
    if (!query) return
    const guide = matchAssistantGuides(query, assistantGuides, subject)[0]?.guide ?? null
    const userId = nextIdRef.current++
    const replyId = nextIdRef.current++
    setMessages((previous) => [
      ...previous,
      { id: userId, role: 'user', text: query },
      { id: replyId, role: 'assistant', guide, query },
    ])
    setInput('')
    inputRef.current?.focus()
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    ask(input)
  }

  const handleDemo = (name: string): void => {
    loadNeutralisationDemo(name)
    if (subject !== 'chemistry') navigate('/lab/chemistry')
    setOpen(false)
  }

  const renderGuide = (guide: AssistantGuide) => {
    const content = assistantGuideContent(guide, i18n.language)
    return (
      <article className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white p-3 text-xs text-slate-700 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900">{content.title}</h3>
        <p className="mt-1 leading-snug text-slate-600">{content.summary}</p>

        <h4 className="mt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">
          {t('assistant.materials')}
        </h4>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 leading-snug">
          {content.materials.map((material) => (
            <li key={material}>{material}</li>
          ))}
        </ul>

        <h4 className="mt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">
          {t('assistant.steps')}
        </h4>
        <ol className="mt-1.5 space-y-2">
          {content.steps.map((step, index) => (
            <li key={step.title} className="flex gap-2">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="font-semibold leading-snug text-slate-800">{step.title}</p>
                <p className="mt-0.5 leading-snug text-slate-600">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-900">
          <span className="font-bold">{t('assistant.tip')}: </span>
          {content.tip}
        </p>

        {guide.demo === 'neutralisation' && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => handleDemo(t('actions.neutralisationDemoName'))}
              className="w-full rounded-lg bg-[#2563eb] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#1d4ed8]"
            >
              {t('actions.neutralisationDemo')}
            </button>
            <p className="mt-1 text-[11px] leading-snug text-slate-500">{t('assistant.demoHint')}</p>
          </div>
        )}

        <h4 className="mt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">
          {t('assistant.video')}
        </h4>
        <a
          href={assistantVideoUrl(guide)}
          target="_blank"
          rel="noreferrer"
          className="mt-1.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 transition hover:border-red-300 hover:bg-red-50"
        >
          <img
            src={assistantVideoThumbnail(guide)}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-14 w-24 shrink-0 rounded-lg bg-slate-900 object-cover"
          />
          <span className="min-w-0">
            <span className="block truncate text-[11px] font-semibold text-slate-800">{guide.video.title}</span>
            <span className="block truncate text-[10px] text-slate-500">{guide.video.channel}</span>
            <span className="mt-0.5 block text-[10px] font-bold text-red-600">▶ {t('assistant.watch')}</span>
          </span>
        </a>
        <a
          href={assistantSearchUrl(guide)}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-block text-[11px] font-semibold text-blue-600 hover:underline"
        >
          {t('assistant.moreVideos')} ↗
        </a>
      </article>
    )
  }

  const renderSuggestions = () => (
    <div className="flex flex-wrap gap-1.5">
      {subjectGuides.map((guide) => (
        <button
          key={guide.id}
          type="button"
          onClick={() => ask(guide.content.en.title)}
          className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          {assistantGuideContent(guide, i18n.language).title}
        </button>
      ))}
    </div>
  )

  return (
    <div className="fixed right-3 bottom-4 z-50 flex flex-col items-end gap-2 sm:right-4 sm:bottom-6">
      {open && (
        <section
          role="dialog"
          aria-label={t('assistant.title')}
          className="flex max-h-[min(78dvh,44rem)] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <header className="flex shrink-0 items-start justify-between gap-2 bg-[#172554] px-3.5 py-2.5 text-white">
            <div className="min-w-0">
              <h2 className="text-sm font-bold">{t('assistant.title')}</h2>
              <p className="mt-0.5 text-[11px] leading-snug text-blue-200">{t('assistant.subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('assistant.close')}
              className="rounded-md px-1.5 py-0.5 text-sm leading-none text-blue-100 transition hover:bg-white/10"
            >
              ✕
            </button>
          </header>

          <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3" aria-live="polite">
            {messages.length === 0 && (
              <article className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white p-3 text-xs leading-snug text-slate-700 shadow-sm">
                <p>{t('assistant.greeting')}</p>
                <p className="mt-2.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  {t('assistant.suggestions')}
                </p>
                <div className="mt-1.5">{renderSuggestions()}</div>
              </article>
            )}

            {messages.map((message) => {
              if (message.role === 'user') {
                return (
                  <div key={message.id} className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#2563eb] px-3 py-2 text-xs font-medium text-white">
                      {message.text}
                    </p>
                  </div>
                )
              }
              if (message.guide) return <div key={message.id}>{renderGuide(message.guide)}</div>
              return (
                <article
                  key={message.id}
                  className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white p-3 text-xs leading-snug text-slate-700 shadow-sm"
                >
                  <p>{t('assistant.noMatch', { query: message.query })}</p>
                  <div className="mt-2.5">{renderSuggestions()}</div>
                  <a
                    href={youtubeSearchFor(message.query)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2.5 inline-block text-[11px] font-semibold text-red-600 hover:underline"
                  >
                    ▶ {t('assistant.searchYoutube', { query: message.query })} ↗
                  </a>
                </article>
              )
            })}
          </div>

          <form onSubmit={handleSubmit} className="flex shrink-0 items-center gap-2 border-t border-slate-200 bg-white p-2.5">
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t('assistant.placeholder')}
              aria-label={t('assistant.placeholder')}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="shrink-0 rounded-lg bg-[#2563eb] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t('assistant.send')}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full bg-[#172554] px-4 py-2.5 text-xs font-bold text-white shadow-xl transition hover:bg-[#1e3a8a]"
      >
        <span aria-hidden="true">💬</span>
        {t('assistant.open')}
      </button>
    </div>
  )
}
