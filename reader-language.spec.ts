import { beforeEach, describe, expect, it } from 'vitest'
import type { HostingStatus, ModuleHosting } from 'eigen-sdk/official'
import { bindTestHost, bindTestReaderLocale } from 'eigen-sdk/official/test-kernel'
import { createDomainsTools } from './tools'

// A server without the free eigenenterprise.app address: domains.use_hosted_address refuses.
const hosting = {
  status: async () => ({ hostedAddress: null }) as unknown as HostingStatus,
  failureOf: () => null,
} as unknown as ModuleHosting

const useHosted = () => {
  const tool = createDomainsTools({
    hosting,
    mail: async () => [],
    bought: async () => [],
    hostedMail: async () => {
      throw new Error('not reached')
    },
  }).find((t) => t.name === 'domains.use_hosted_address')!
  return (principal: { kind: string; id: string }) =>
    tool.handler({ principal } as never, {} as never) as Promise<unknown>
}

describe('domains refusals in the reader’s language', () => {
  beforeEach(() => bindTestHost())

  it('a German person reads the refusal in German, an English one in English', async () => {
    bindTestReaderLocale('en', { people: { ana: 'de' } })
    await expect(useHosted()({ kind: 'human', id: 'ana' })).rejects.toThrow(
      'Diese Firma hat keine kostenlose eigenenterprise.app-Adresse',
    )
    await expect(useHosted()({ kind: 'human', id: 'bob' })).rejects.toThrow(
      'This company has no free eigenenterprise.app address',
    )
  })

  it("an agent reads the company's language", async () => {
    bindTestReaderLocale('en', { company: 'de' })
    await expect(useHosted()({ kind: 'agent', id: 'agent-1' })).rejects.toThrow('Diese Firma hat keine')
  })
})
