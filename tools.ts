import { z } from 'zod'
import {
  pageHost,
  toolError,
  toolLocale,
  type HostedMailUse,
  type Locale,
  type HostingStatus,
  type ModuleHosting,
  type ToolDescriptor,
} from 'eigen-sdk/official'
import { hostnameSchema } from 'eigen-sdk/official/hostname'
import type {
  BoughtDomain,
  HostedAddressUse,
  HttpsChange,
  ShowsTarget,
  TargetChange,
} from './published/domains'
export type { HostedAddressUse } from './published/domains'
import { cachedResolver, nodeResolver, observe, type CachedResolver } from './dns'
import { DOMAINS_MODULE_ID } from './manifest'
import { serverMessages as sm } from './server-messages'
import {
  groupDomains,
  hostedView,
  planHosts,
  type DomainsList,
  type DomainsSourceError,
  type HostView,
  type MailDomain,
  type PlannedHost,
} from './view'

/**
 * The domains module's hands (plan/domains-one-claim.md D2). Reads are open to
 * the agent; changing what a host shows, removing it and retrying its
 * certificate change the server, so they are a human's own act (D11,
 * requireHuman) — exactly the rule `substrate.*` keeps.
 */

export type DomainsToolDeps = {
  /** The company's server (ctx.hosting): ee's status, the hostname-target rule, requireHuman. */
  hosting: ModuleHosting
  /** The email platform's mail domains (wired by the composition root: modules never import each other). */
  mail: () => Promise<MailDomain[]>
  /** The domains bought through eigenEnterprise (state, renewal); [] when this box has no domains service. */
  bought: () => Promise<BoughtDomain[]>
  resolver?: CachedResolver
  /**
   * The email platform's "use the free address" (EmailPlatform.useHostedDomain,
   * wired by the composition root): adds the mail domain, and hello@ on it as
   * the default sender once Amazon has verified it.
   */
  hostedMail: (mailDomain: string, by: string) => Promise<HostedMailUse>
}

/** What the email platform did with the hosted mail domain (port email.mail-domains). */
export type { HostedMailUse } from 'eigen-sdk/official'


/** One minute: "Check now" (domains.recheck) forgets a host's answers before that. */
const DNS_TTL_MS = 60_000
let sharedResolver: CachedResolver | null = null
const liveResolver = () => (sharedResolver ??= cachedResolver(nodeResolver(), DNS_TTL_MS, Date.now))

const WHERE = 'Settings › Domains'

const showsSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('console') }).strict(),
  z.object({ kind: z.literal('site') }).strict(),
  z
    .object({
      kind: z.literal('app'),
      app: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/, 'an app name'),
    })
    .strict(),
  z.object({ kind: z.literal('nothing') }).strict(),
])
const setTargetInput = z.object({ host: hostnameSchema, shows: showsSchema }).strict()
const setHttpsOnlyInput = z.object({ host: hostnameSchema, httpsOnly: z.boolean() }).strict()
const hostInput = z.object({ host: hostnameSchema }).strict()

/** The host's target failures and ee failures as the plain sentence the person reads. */
async function plain<T>(
  hosting: ModuleHosting,
  locale: Locale,
  what: string,
  call: () => Promise<T>,
): Promise<T> {
  try {
    return await call()
  } catch (err) {
    const failure = hosting.failureOf(err)
    if (failure?.kind === 'target') throw err
    if (failure?.kind === 'unavailable') {
      throw hosting.targetError(sm.t('needs_ee', locale), { cause: err })
    }
    if (failure?.kind === 'server') {
      const message = (err as Error).message
      console.error(`[domains] ee could not ${what}: ${failure.status} ${message}`)
      throw hosting.targetError(
        failure.status < 500
          ? sm.t('server_refused', locale, { what, message })
          : sm.t('server_failed', locale, { what }),
        { cause: err },
      )
    }
    throw err
  }
}

export function createDomainsTools(deps: DomainsToolDeps): ToolDescriptor[] {
  const { hosting } = deps
  const resolver = () => deps.resolver ?? liveResolver()

  /** ee's status, or the explicit "not under ee" state (only that becomes managed:false). */
  async function eeStatus(locale: Locale): Promise<{ status: HostingStatus | null; reason: string | null }> {
    try {
      return { status: await hosting.status(), reason: null }
    } catch (err) {
      if (hosting.failureOf(err)?.kind === 'unavailable') return { status: null, reason: (err as Error).message }
      return plain(hosting, locale, sm.t('what_status', locale), () => Promise.reject(err))
    }
  }

  async function planned(locale: Locale): Promise<{
    hosts: PlannedHost[]
    managed: boolean
    reason: string | null
  }> {
    const [{ status, reason }, mail] = await Promise.all([eeStatus(locale), deps.mail()])
    return { hosts: planHosts({ status, mail, hosting, locale }), managed: status !== null, reason }
  }

  /** A source that failed, as the one error shape: its plain sentence, and what an agent needs. */
  function sourceError(
    source: DomainsSourceError['source'],
    err: unknown,
    attempted: string,
    plainSentence: string,
    nextSteps: string[],
  ): DomainsSourceError {
    console.error(
      `[domains] ${attempted} failed: ${err instanceof Error ? err.message : String(err)}`,
    )
    return {
      source,
      ...pageHost().errorReport(err, {
        attempted,
        tool: 'domains.list',
        input: {},
        plain: () => plainSentence,
        nextSteps,
      }),
    }
  }

  /** Each source on its own: a failed one becomes an entry in `errors`, the rest is still listed. */
  async function listSources(locale: Locale): Promise<{
    status: HostingStatus | null
    reason: string | null
    mail: MailDomain[]
    bought: BoughtDomain[]
    errors: DomainsSourceError[]
  }> {
    const errors: DomainsSourceError[] = []
    const [server, mail, bought] = await Promise.all([
      eeStatus(locale).catch((err: unknown) => {
        errors.push(
          sourceError(
            'server',
            err,
            "Reading the server's hostnames and certificates (ee status)",
            hosting.failureOf(err)?.kind === 'target'
              ? (err as Error).message
              : sm.t('source_server', locale),
            [
              "ee's GET /v1/status failed (src/lib/server/ee/client.ts). On the box: `systemctl status ee` and `journalctl -u ee` at the time above.",
            ],
          ),
        )
        return { status: null, reason: null }
      }),
      deps.mail().catch((err: unknown) => {
        errors.push(
          sourceError(
            'mail',
            err,
            'Reading the mail domains (the email platform)',
            sm.t('source_mail', locale),
            [
              'emailPlatform().listDomains() failed (src/lib/core-modules/email/platform/service.ts); check the database and the email platform logs.',
            ],
          ),
        )
        return [] as MailDomain[]
      }),
      deps.bought().catch((err: unknown) => {
        errors.push(
          sourceError(
            'bought',
            err,
            'Listing the domains bought through eigenEnterprise (the control plane)',
            hosting.failureOf(err)?.kind === 'registrar'
              ? (err as Error).message
              : sm.t('source_bought', locale),
            [
              'The list comes from the control plane (EE_DOMAINS_API_BASE); check its health and its logs for this box’s token at the time above.',
            ],
          ),
        )
        return [] as BoughtDomain[]
      }),
    ])
    return { ...server, mail, bought, errors }
  }

  const observed = async (h: PlannedHost): Promise<HostView> => {
    const { expected, ...rest } = h
    return { ...rest, records: await observe(expected, resolver()) }
  }

  return [
    {
      name: 'domains.list',
      module: DOMAINS_MODULE_ID,
      summary:
        "The company's domains: each domain (bought or connected) with its hostnames, what each shows (console, company website, an app, calls or nothing), its email use, the DNS records it needs with what live DNS returns (ok, missing, wrong, lookup_failed), its claim on a managed box, its certificate and whether it is HTTPS only (httpsOnly); the apps a host can show. managed:false when not running under ee. A source that cannot be read (bought domains, ee status, mail domains) is reported in errors[] and the rest is still listed.",
      auditClass: 'read',
      inputSchema: z.object({}).strict(),
      permission: { roles: ['admin', 'agent'] },
      handler: async (ctx): Promise<DomainsList> => {
        const locale = await toolLocale(ctx)
        const { status, reason, mail, bought, errors } = await listSources(locale)
        const views = await Promise.all(planHosts({ status, mail, hosting, locale }).map(observed))
        return {
          managed: status !== null,
          reason,
          domains: groupDomains(views, bought, status?.hostedAddress ?? null),
          hosted: hostedView(status, mail),
          apps: status
            ? status.workloads
                .filter((w) => w.tier === 'app')
                .map((w) => w.name)
                .sort()
            : [],
          errors,
        }
      },
    },
    {
      name: 'domains.use_hosted_address',
      module: DOMAINS_MODULE_ID,
      summary:
        "Use the company's free <slug>.eigenenterprise.app address for email (hosted companies only; refused without one): adds it as a mail domain (eigenEnterprise writes its DNS records), and hello@ on it becomes the default sender once Amazon has verified it (now, if it already is). Idempotent. The website at www.<slug>.eigenenterprise.app comes on its own while no own domain shows the website. Marketing mail (flows) can't go out from it.",
      auditClass: 'mutate',
      approvalRisk: 'internal',
      activity: (_input: unknown, output: unknown) =>
        `Used the free address ${(output as HostedAddressUse).mailDomain} for email`,
      inputSchema: z.object({}).strict(),
      permission: { roles: ['admin'] },
      handler: async (ctx): Promise<HostedAddressUse> => {
        const locale = await toolLocale(ctx)
        const { status } = await eeStatus(locale)
        const hosted = status?.hostedAddress ?? null
        if (!hosted) throw toolError('not_configured', sm.t('no_hosted_address', locale))
        const used = await deps.hostedMail(hosted.mailDomain, ctx.principal.id)
        const hello = `hello@${hosted.mailDomain}`
        return {
          ...hosted,
          added: used.added,
          mail: used.ready ? 'ready' : 'verifying',
          sender: used.sender?.address ?? null,
          message: used.sender
            ? used.sender.isDefault
              ? sm.t('hosted_default', locale, { address: used.sender.address })
              : sm.t('hosted_ready', locale, { address: used.sender.address })
            : sm.t('hosted_setting_up', locale, { domain: hosted.mailDomain, hello }),
        }
      },
    },
    {
      name: 'domains.set_target',
      module: DOMAINS_MODULE_ID,
      summary:
        'Set what a hostname shows on this server (human only): the console, the company website (site), an app, or nothing. The host switches from whatever it showed before; the answer says what that was.',
      auditClass: 'mutate',
      activity: (input: z.infer<typeof setTargetInput>, output: unknown) =>
        (output as TargetChange | undefined)?.message ?? `Changed what ${input.host} shows`,
      inputSchema: setTargetInput,
      permission: { roles: ['admin'] },
      handler: async (ctx, input) => {
        const author = hosting.requireHuman(ctx, 'domains.set_target', WHERE)
        const i = setTargetInput.parse(input)
        return hosting.setTarget({ host: i.host, shows: i.shows as ShowsTarget, author })
      },
    },
    {
      name: 'domains.set_https_only',
      module: DOMAINS_MODULE_ID,
      summary:
        'Set whether a hostname answers on HTTPS only (the default: HTTP redirects to HTTPS) or on HTTP as well, without encryption (human only). For the company website and apps; the console and calls are always HTTPS only. A hostname that starts to show something else is HTTPS only again.',
      auditClass: 'mutate',
      activity: (input: z.infer<typeof setHttpsOnlyInput>, output: unknown) =>
        (output as HttpsChange | undefined)?.message ?? `Changed the encryption of ${input.host}`,
      inputSchema: setHttpsOnlyInput,
      permission: { roles: ['admin'] },
      handler: async (ctx, input): Promise<HttpsChange> => {
        const author = hosting.requireHuman(ctx, 'domains.set_https_only', WHERE)
        return hosting.setHttpsOnly({ ...setHttpsOnlyInput.parse(input), author })
      },
    },
    {
      name: 'domains.remove',
      module: DOMAINS_MODULE_ID,
      summary:
        'Take a hostname off this server (human only); the answer says what it no longer shows. The console and calls addresses cannot be removed.',
      auditClass: 'mutate',
      activity: (input: z.infer<typeof hostInput>, output: unknown) =>
        (output as TargetChange | undefined)?.message ?? `Removed ${input.host} from this server`,
      inputSchema: hostInput,
      permission: { roles: ['admin'] },
      handler: async (ctx, input) => {
        const author = hosting.requireHuman(ctx, 'domains.remove', WHERE)
        return hosting.removeTarget({ host: hostInput.parse(input).host, author })
      },
    },
    {
      name: 'domains.recheck',
      module: DOMAINS_MODULE_ID,
      summary:
        'Look up a hostname\'s DNS records again now ("Check now"), past the one-minute cache; returns that host as domains.list shows it.',
      auditClass: 'read',
      inputSchema: hostInput,
      permission: { roles: ['admin', 'agent'] },
      handler: async (ctx, input): Promise<{ host: HostView }> => {
        const { host } = hostInput.parse(input)
        const locale = await toolLocale(ctx)
        const found = (await planned(locale)).hosts.find((h) => h.host === host)
        if (!found) throw hosting.targetError(sm.t('not_a_hostname', locale, { host }))
        const r = resolver()
        for (const name of new Set([host, ...found.expected.map((e) => e.name)])) r.forget(name)
        return { host: await observed(found) }
      },
    },
    {
      name: 'domains.retry_certificate',
      module: DOMAINS_MODULE_ID,
      summary:
        "Ask the server to try a hostname's certificate again now (human only), ending a waiting period after a failed attempt.",
      auditClass: 'mutate',
      activity: (input: z.infer<typeof hostInput>) =>
        `Asked for a new certificate for ${input.host}`,
      inputSchema: hostInput,
      permission: { roles: ['admin'] },
      handler: async (ctx, input) => {
        const author = hosting.requireHuman(ctx, 'domains.retry_certificate', WHERE)
        const { host } = hostInput.parse(input)
        const locale = await toolLocale(ctx)
        return plain(hosting, locale, sm.t('what_retry', locale, { host }), () =>
          hosting.retryCertificate(host, author),
        )
      },
    },
  ]
}
