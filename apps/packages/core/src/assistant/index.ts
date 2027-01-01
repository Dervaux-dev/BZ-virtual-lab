import type { Subject } from '../types'

export type AssistantLocale = 'en' | 'fr' | 'rw'

export interface AssistantStep {
  title: string
  body: string
}

export interface AssistantGuideContent {
  title: string
  summary: string
  materials: string[]
  steps: AssistantStep[]
  tip: string
}

export interface AssistantVideo {
  /** Verified YouTube video id. */
  youtubeId: string
  title: string
  channel: string
  /** Search query used for the "more short videos" fallback link. */
  searchQuery: string
}

export interface AssistantGuide {
  id: string
  subject: Subject
  /** Words and phrases (English, French, Kinyarwanda, common synonyms) used to match a student's request. */
  keywords: string[]
  /** Bench action the assistant can offer alongside the steps. */
  demo?: 'neutralisation'
  content: Record<AssistantLocale, AssistantGuideContent>
  video: AssistantVideo
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function containsPhrase(haystack: string, phrase: string): boolean {
  if (!phrase) return false
  return ` ${haystack} `.includes(` ${phrase} `)
}

export interface AssistantMatch {
  guide: AssistantGuide
  score: number
}

/**
 * Ranks guides against a free-text request such as "how do I make
 * neutralization?" or "kurenganura". Pure function, no network call.
 */
export function matchAssistantGuides(
  query: string,
  guides: readonly AssistantGuide[],
  subject?: Subject,
): AssistantMatch[] {
  const normalized = normalize(query)
  if (!normalized) return []
  const queryTokens = normalized.split(' ').filter((token) => token.length >= 3)

  const matches: AssistantMatch[] = []
  for (const guide of guides) {
    let score = 0
    for (const keyword of guide.keywords) {
      const phrase = normalize(keyword)
      if (!phrase) continue
      if (containsPhrase(normalized, phrase)) {
        // Longer phrases are more specific than single words.
        score += phrase.split(' ').length * 3
      }
    }
    // Also match individual significant words from the title, so a plain
    // "titration" or "microscope" request finds the guide even without a
    // keyword entry.
    const titleWords = normalize(guide.content.en.title).split(' ')
    for (const token of queryTokens) {
      if (titleWords.includes(token) && token.length >= 4) score += 2
    }
    if (score > 0) {
      if (subject && guide.subject === subject) score += 1
      matches.push({ guide, score })
    }
  }

  return matches.sort((a, b) => b.score - a.score || a.guide.id.localeCompare(b.guide.id))
}

export function assistantGuideContent(guide: AssistantGuide, locale: string): AssistantGuideContent {
  if (locale === 'fr' || locale === 'rw') return guide.content[locale]
  return guide.content.en
}

export function assistantVideoUrl(guide: AssistantGuide): string {
  return `https://www.youtube.com/watch?v=${guide.video.youtubeId}`
}

export function assistantVideoThumbnail(guide: AssistantGuide): string {
  return `https://i.ytimg.com/vi/${guide.video.youtubeId}/hqdefault.jpg`
}

export function assistantSearchUrl(guide: AssistantGuide): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(guide.video.searchQuery)}`
}

export function assistantGuidesForSubject(
  guides: readonly AssistantGuide[],
  subject: Subject,
): AssistantGuide[] {
  return guides.filter((guide) => guide.subject === subject)
}

export * from './guides'
