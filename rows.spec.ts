import { describe, expect, it } from 'vitest'
import { mailNote } from './rows'

describe('mailNote (Settings › Domains: a bought domain not yet a mail domain)', () => {
  it('says why, in plain words', () => {
    expect(mailNote('configuring', 'managed', 'en')).toMatch(/Becoming a mail domain/)
    expect(mailNote('registering', 'managed', 'en')).toBeNull()
    expect(mailNote('active', 'own', 'en')).toMatch(/your own Amazon SES/)
    expect(mailNote('active', null, 'en')).toMatch(/Email isn’t set up/)
    expect(mailNote('active', null, 'de')).toBe('E-Mail ist auf diesem Server noch nicht eingerichtet.')
    expect(mailNote('failed', 'managed', 'en')).toBeNull()
  })
})
