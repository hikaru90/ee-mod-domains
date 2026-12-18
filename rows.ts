import type { Locale } from 'eigen-sdk/official'
import { MAIL_READY_STATES, type DomainState } from './published/domains'
import { serverMessages as sm } from './server-messages'

/**
 * Plain words for a bought domain that isn't a mail domain (yet), as
 * Settings › Domains shows them under the domain; null when there is nothing
 * to say (a failed purchase shows its own error).
 */
export function mailNote(state: DomainState, mode: 'own' | 'managed' | null, locale: Locale): string | null {
  if (state === 'failed') return null
  if (mode === 'own')
    return sm.t('mail_own', locale)
  if (mode === null) return sm.t('mail_not_set_up', locale)
  return state === 'configuring' || MAIL_READY_STATES.includes(state)
    ? sm.t('mail_becoming', locale)
    : null
}
