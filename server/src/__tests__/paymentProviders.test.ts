import { describe, expect, it } from 'vitest'
import { normalizeRwandaPhone } from '../services/paymentProviders'

describe('Rwanda mobile numbers', () => {
  it('normalizes local and international mobile formats', () => {
    expect(normalizeRwandaPhone('078 123 4567')).toBe('250781234567')
    expect(normalizeRwandaPhone('+250 78 123 4567')).toBe('250781234567')
  })

  it('rejects malformed or non-Rwandan numbers', () => {
    expect(() => normalizeRwandaPhone('078123456')).toThrow('valid Rwandan mobile number')
    expect(() => normalizeRwandaPhone('+256 78 123 4567')).toThrow('valid Rwandan mobile number')
  })
})
