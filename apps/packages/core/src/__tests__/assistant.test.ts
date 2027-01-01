import { describe, expect, it } from 'vitest'
import {
  assistantGuides,
  assistantGuidesForSubject,
  assistantGuideContent,
  assistantSearchUrl,
  assistantVideoThumbnail,
  assistantVideoUrl,
  matchAssistantGuides,
} from '../assistant'

describe('lab assistant guides', () => {
  it('matches a plain English neutralisation request', () => {
    const matches = matchAssistantGuides('how can I make neutralization?', assistantGuides)
    expect(matches.length).toBeGreaterThan(0)
    expect(matches[0].guide.id).toBe('neutralisation')
  })

  it('accepts misspellings, French and Kinyarwanda requests', () => {
    expect(matchAssistantGuides('neutralisation acide base', assistantGuides)[0].guide.id).toBe('neutralisation')
    expect(matchAssistantGuides('kurenganura', assistantGuides)[0].guide.id).toBe('neutralisation')
    expect(matchAssistantGuides('neutralize hcl with naoh', assistantGuides)[0].guide.id).toBe('neutralisation')
  })

  it('finds chemistry, physics and biology guides from student phrasing', () => {
    expect(matchAssistantGuides('how do I do a titration', assistantGuides)[0].guide.id).toBe('titration')
    expect(matchAssistantGuides('separate two liquids by boiling point', assistantGuides)[0].guide.id).toBe(
      'fractional-distillation',
    )
    expect(matchAssistantGuides('hooke law with a spring', assistantGuides)[0].guide.id).toBe('hookes-law')
    expect(matchAssistantGuides('build an electric circuit', assistantGuides)[0].guide.id).toBe('ohms-law')
    expect(matchAssistantGuides('time a pendulum swing', assistantGuides)[0].guide.id).toBe('pendulum')
    expect(matchAssistantGuides('observe onion cells', assistantGuides)[0].guide.id).toBe('microscope')
  })

  it('prefers the current subject when scores are close', () => {
    const physicsFirst = matchAssistantGuides('circuit', assistantGuides, 'physics')
    expect(physicsFirst[0].guide.subject).toBe('physics')
  })

  it('returns nothing for an unrelated request', () => {
    expect(matchAssistantGuides('what is the weather today', assistantGuides)).toEqual([])
    expect(matchAssistantGuides('   ', assistantGuides)).toEqual([])
  })

  it('ships localised content and a verified video for every guide', () => {
    for (const guide of assistantGuides) {
      expect(guide.keywords.length).toBeGreaterThan(0)
      expect(guide.content.en.steps.length).toBeGreaterThanOrEqual(5)
      expect(guide.content.fr.steps.length).toBe(guide.content.en.steps.length)
      expect(guide.content.rw.steps.length).toBe(guide.content.en.steps.length)
      expect(assistantGuideContent(guide, 'fr')).toBe(guide.content.fr)
      expect(assistantGuideContent(guide, 'rw')).toBe(guide.content.rw)
      expect(assistantGuideContent(guide, 'en')).toBe(guide.content.en)
      expect(guide.video.youtubeId).toMatch(/^[\w-]{11}$/)
      expect(assistantVideoUrl(guide)).toContain(guide.video.youtubeId)
      expect(assistantVideoThumbnail(guide)).toContain(guide.video.youtubeId)
      expect(assistantSearchUrl(guide)).toContain('youtube.com/results')
    }
    expect(assistantGuidesForSubject(assistantGuides, 'chemistry').every((g) => g.subject === 'chemistry')).toBe(true)
    expect(assistantGuidesForSubject(assistantGuides, 'biology').length).toBeGreaterThan(0)
    expect(assistantGuidesForSubject(assistantGuides, 'physics').length).toBeGreaterThan(0)
  })
})
