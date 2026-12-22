<script lang="ts">
  import { messageFns } from 'eigen-sdk/official'
  import {
    Button,
    CopyButton,
    enhance,
    ErrorNotice,
    Heading,
    Input,
    Label,
    NativeSelect,
    StatusPill,
    Table,
    Text,
    uiLocale,
  } from 'eigen-sdk/official/ui'
  import { domainsMessages } from '../messages'
  import {
    dnsSummary,
    encodeShows,
    hostReadiness,
    recordsToFix,
    showsLabel,
    STATE_LABEL,
    targetChoices,
    type DomainView,
    type HostView,
    type ObservedRecord,
    type ShowsTarget,
  } from '../published/domains'

  // The module's own strings (messages.ts), in the page's UI language.
  const m = messageFns(domainsMessages, uiLocale)

  /**
   * One domain on Settings › Domains (plan/domains-one-claim.md): its
   * hostnames — what each shows (a picker, with a confirmation naming what it
   * shows now), email, DNS, claim, certificate — then "Records to add" (only
   * what is missing or wrong) and "Add a hostname". Every button is a form
   * action that runs a domains registry tool; the page shows its answer.
   */
  let {
    domain,
    managed,
    apps,
    mailNote = null,
  }: {
    domain: DomainView
    /** Under ee: what a host shows can be changed. */
    managed: boolean
    /** The apps a host can show. */
    apps: string[]
    mailNote?: string | null
  } = $props()

  /** A picked target waiting for its confirmation. */
  let pending = $state<{ host: string; to: ShowsTarget } | null>(null)
  let removing = $state<string | null>(null)
  /** A picked encryption waiting for its confirmation. */
  let encryption = $state<{ host: string; httpsOnly: boolean } | null>(null)

  const choices = $derived(targetChoices(apps))
  const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })
  const anyClaim = $derived(domain.hosts.some((h) => h.claim !== null))

  /** Records to add across the domain's hosts, each once. */
  const toAdd = $derived.by(() => {
    const seen: string[] = []
    const out: ObservedRecord[] = []
    for (const h of domain.hosts) {
      for (const r of recordsToFix(h.records)) {
        const key = `${r.type} ${r.name} ${r.value}`
        if (seen.includes(key)) continue
        seen.push(key)
        out.push(r)
      }
    }
    return out
  })

  const PURPOSE: Record<string, () => string> = {
    web: () => m.domains_purpose_web(),
    calls: () => m.domains_purpose_calls(),
    claim: () => m.domains_purpose_claim(),
    mail_dkim: () => m.domains_purpose_mail_dkim(),
    mail_mail_from_mx: () => m.domains_purpose_mail_from_mx(),
    mail_spf: () => m.domains_purpose_mail_spf(),
    mail_dmarc: () => m.domains_purpose_mail_dmarc(),
    mail_inbound_mx: () => m.domains_purpose_mail_inbound_mx(),
  }

  function pick(h: HostView, value: string): void {
    const to = choices.find((c) => encodeShows(c) === value)
    pending = to ? { host: h.host, to } : null
  }

  const email = (h: HostView) =>
    !h.email
      ? '—'
      : [
          h.email.sending ? m.domains_email_sending() : null,
          h.email.receiving ? m.domains_email_receiving() : null,
        ]
          .filter(Boolean)
          .join(' · ') || m.domains_email_not_verified()

  /** The host's readiness as the one status pill (on = live). */
  function hostReadinessPill(h: HostView): { label: string; on: boolean } {
    const r = hostReadiness(h, uiLocale())
    return { label: r.label, on: r.tone === 'ok' }
  }

  const removable = (h: HostView) =>
    managed && h.shows.kind !== 'console' && h.shows.kind !== 'calls' && h.shows.kind !== 'nothing'
  /** Only the website and apps may answer on HTTP; the console and calls never do. */
  const httpChoice = (h: HostView) => managed && (h.shows.kind === 'site' || h.shows.kind === 'app')
  const certWaiting = (h: HostView) =>
    managed && (h.certificate?.state === 'failing' || h.certificate?.state === 'pending')

  /** Close the confirmation once the action answered (the page shows the answer). */
  const closing = () => {
    return async ({ update }: { update: () => Promise<void> }) => {
      await update()
      pending = null
      removing = null
      encryption = null
    }
  }
</script>

<section
  id={domain.name}
  class="mt-8 rounded-lg border border-border"
  data-testid="domain-section"
  aria-label={domain.name}
>
  <header class="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
    <div class="min-w-0">
      <Heading level={3}><span class="truncate">{domain.name}</span></Heading>
      <Text as="p" size="small" tone="muted" class="mt-0.5" data-testid="domain-source">
        {#if domain.bought}
          {m.domains_bought_through()}
          {#if domain.bought.renewsAt}
            · {domain.bought.autoRenew
              ? m.domains_renews({ date: date(domain.bought.renewsAt) })
              : m.domains_runs_out({ date: date(domain.bought.renewsAt) })}
          {/if}
          · <span data-testid="domain-state">{STATE_LABEL[uiLocale()][domain.bought.state]}</span>
        {:else if domain.source === 'hosted'}
          {m.domains_hosted_source()}
        {:else}
          {m.domains_own_dns()}
        {/if}
      </Text>
      {#if domain.bought?.error}
        <ErrorNotice
          class="mt-1 text-xs"
          error={domain.bought.error}
          attempted={m.domains_attempted_register_failed({ name: domain.name })}
        />
      {/if}
      {#if mailNote}<Text as="p" size="small" tone="muted" class="mt-1">{mailNote}</Text>{/if}
    </div>
    {#if domain.hosts.length > 0}
      <form method="POST" action="?/recheck" use:enhance>
        <input type="hidden" name="domain" value={domain.name} />
        {#each domain.hosts as h (h.host)}<input type="hidden" name="host" value={h.host} />{/each}
        <Button type="submit" variant="outline">{m.domains_check_now()}</Button>
      </form>
    {/if}
  </header>

  {#if domain.hosts.length === 0}
    <Text as="p" tone="muted" class="p-4">{m.domains_no_hostnames()}</Text>
  {:else}
    <Table.Root class="min-w-[56rem]">
      <Table.Header>
        <Table.Row>
          <Table.Head class="px-4">{m.domains_col_address()}</Table.Head>
          <Table.Head class="px-4">{m.domains_col_shows()}</Table.Head>
          <Table.Head class="px-4">{m.wish_area_email()}</Table.Head>
          <Table.Head class="px-4">{m.domains_col_dns()}</Table.Head>
          {#if anyClaim}<Table.Head class="px-4">{m.domains_col_claim()}</Table.Head>{/if}
          <Table.Head class="px-4">{m.domains_col_certificate()}</Table.Head>
          <Table.Head class="px-4">{m.domains_col_encryption()}</Table.Head>
          <Table.Head class="px-4"><span class="sr-only">{m.domains_col_actions()}</span></Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {#each domain.hosts as h (h.host)}
          {@const dns = dnsSummary(h.records, uiLocale())}
          <Table.Row id={h.host} data-testid="host-row" class="target:bg-muted/40">
            <Table.Cell class="px-4 py-3 whitespace-normal">
              <Text as="p" class="min-w-36 font-medium break-words">{h.host}</Text>
              <div class="mt-1 flex items-center"><StatusPill {...hostReadinessPill(h)} /></div>
            </Table.Cell>
            <Table.Cell class="px-4 py-3 whitespace-normal">
              {#if h.shows.kind === 'calls'}
                <Text size="small" data-testid="host-shows">{m.nav_calls()}</Text>
              {:else if !managed}
                <Text size="small" tone="muted" data-testid="host-shows">—</Text>
              {:else}
                <NativeSelect
                  aria-label={m.domains_what_host_shows({ host: h.host })}
                  value={pending?.host === h.host
                    ? encodeShows(pending.to)
                    : encodeShows(h.shows as ShowsTarget)}
                  onchange={(e) => pick(h, e.currentTarget.value)}
                >
                  {#each choices as c (encodeShows(c))}
                    <option value={encodeShows(c)}>{showsLabel(c, uiLocale())}</option>
                  {/each}
                  {#if h.shows.kind === 'app' && !apps.includes(h.shows.app)}
                    <option value={encodeShows(h.shows)}>{showsLabel(h.shows, uiLocale())}</option>
                  {/if}
                </NativeSelect>
              {/if}
            </Table.Cell>
            <Table.Cell class="px-4 py-3 whitespace-normal" data-testid="host-email">{email(h)}</Table.Cell>
            <Table.Cell class="px-4 py-3 whitespace-normal" data-testid="host-dns">
              <StatusPill label={dns.label} on={dns.tone === 'ok'} />
            </Table.Cell>
            {#if anyClaim}
              <Table.Cell class="px-4 py-3 whitespace-normal" data-testid="host-claim">
                {#if h.claim === null}—{:else if h.claim.verified}{m.domains_claim_verified()}{:else}{m.domains_claim_waiting()}{/if}
              </Table.Cell>
            {/if}
            <Table.Cell class="px-4 py-3 whitespace-normal" data-testid="host-certificate">
              {#if h.certificate === null}
                <Text size="small" tone="muted">—</Text>
              {:else if h.certificate.state === 'issued'}
                {h.certificate.notAfter
                  ? m.domains_cert_issued_until({ date: date(h.certificate.notAfter) })
                  : m.domains_cert_issued()}
              {:else if h.certificate.state === 'pending'}
                {m.domains_cert_pending()}
              {:else}
                <Text as="p" size="small" tone="destructive">{m.domains_cert_failing()}</Text>
                {#if h.certificate.lastError}
                  <Text as="p" size="small" tone="muted" class="mt-1 break-all">{h.certificate.lastError}</Text>
                {/if}
                {#if h.certificate.nextRetryAt}
                  <Text as="p" size="small" tone="muted" class="mt-1">
                    {m.domains_cert_next_try({
                      when: new Date(h.certificate.nextRetryAt).toLocaleString(),
                    })}
                  </Text>
                {/if}
              {/if}
            </Table.Cell>
            <Table.Cell class="px-4 py-3 whitespace-normal" data-testid="host-encryption">
              {#if h.httpsOnly === null}
                <Text size="small" tone="muted">—</Text>
              {:else if httpChoice(h)}
                <NativeSelect
                  aria-label={m.domains_encryption_of_host({ host: h.host })}
                  value={String(encryption?.host === h.host ? encryption.httpsOnly : h.httpsOnly)}
                  onchange={(e) => {
                    const httpsOnly = e.currentTarget.value === 'true'
                    encryption = httpsOnly === h.httpsOnly ? null : { host: h.host, httpsOnly }
                  }}
                >
                  <option value="true">{m.domains_https_only()}</option>
                  <option value="false">{m.domains_http_allowed()}</option>
                </NativeSelect>
              {:else}
                {m.domains_https_only()}
              {/if}
            </Table.Cell>
            <Table.Cell class="px-4 py-3 whitespace-normal">
              <div class="flex flex-wrap items-center justify-end gap-2">
                {#if certWaiting(h)}
                  <form method="POST" action="?/retryCertificate" use:enhance>
                    <input type="hidden" name="host" value={h.host} />
                    <Button type="submit" variant="outline"
                      >{m.domains_retry_certificate()}</Button
                    >
                  </form>
                {/if}
                {#if removable(h)}
                  <Button
                    type="button"
                    variant="ghost"
                    onclick={() => (removing = h.host)}>{m.coworkers_remove()}</Button
                  >
                {/if}
              </div>
            </Table.Cell>
          </Table.Row>
          {#if pending?.host === h.host}
            {@const to = pending.to}
            <Table.Row data-testid="shows-confirm">
              <Table.Cell colspan={8} class="bg-muted/30 px-4 py-3 whitespace-normal">
                <form
                  method="POST"
                  action="?/setTarget"
                  use:enhance={closing}
                  class="flex flex-wrap items-center gap-3"
                >
                  <input type="hidden" name="host" value={h.host} />
                  <input type="hidden" name="shows" value={encodeShows(to)} />
                  <Text as="p">
                    {m.domains_shows_confirm({
                      host: h.host,
                      now: showsLabel(h.shows, uiLocale()).toLowerCase(),
                      to: showsLabel(to, uiLocale()).toLowerCase(),
                    })}
                  </Text>
                  <Button type="submit">{m.one_door_change()}</Button>
                  <Button type="button" variant="ghost" onclick={() => (pending = null)}
                    >{m.graph_cancel()}</Button
                  >
                </form>
              </Table.Cell>
            </Table.Row>
          {/if}
          {#if encryption?.host === h.host}
            <Table.Row data-testid="encryption-confirm">
              <Table.Cell colspan={8} class="bg-muted/30 px-4 py-3 whitespace-normal">
                <form
                  method="POST"
                  action="?/setHttpsOnly"
                  use:enhance={closing}
                  class="flex flex-wrap items-center gap-3"
                >
                  <input type="hidden" name="host" value={h.host} />
                  <input type="hidden" name="httpsOnly" value={String(encryption.httpsOnly)} />
                  <Text as="p">
                    {encryption.httpsOnly
                      ? m.domains_https_only_confirm({ host: h.host })
                      : m.domains_http_allowed_confirm({ host: h.host })}
                  </Text>
                  <Button type="submit">{m.one_door_change()}</Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onclick={() => (encryption = null)}>{m.graph_cancel()}</Button
                  >
                </form>
              </Table.Cell>
            </Table.Row>
          {/if}
          {#if removing === h.host}
            <Table.Row data-testid="remove-confirm">
              <Table.Cell colspan={8} class="bg-muted/30 px-4 py-3 whitespace-normal">
                <form
                  method="POST"
                  action="?/remove"
                  use:enhance={closing}
                  class="flex flex-wrap items-center gap-3"
                >
                  <input type="hidden" name="host" value={h.host} />
                  <Text as="p">
                    {m.domains_remove_confirm({
                      host: h.host,
                      now: showsLabel(h.shows, uiLocale()).toLowerCase(),
                    })}
                  </Text>
                  <Button type="submit" variant="destructive"
                    >{m.coworkers_remove()}</Button
                  >
                  <Button
                    type="button"
                    variant="ghost"
                    onclick={() => (removing = null)}>{m.domains_keep_it()}</Button
                  >
                </form>
              </Table.Cell>
            </Table.Row>
          {/if}
        {/each}
      </Table.Body>
    </Table.Root>
  {/if}

  {#if toAdd.length > 0}
    <div class="border-t border-border px-4 py-3" data-testid="records-to-add">
      <Heading level={3} as="h4">{m.domains_records_to_add()}</Heading>
      <Text as="p" size="small" tone="muted" class="mt-0.5">
        {m.domains_records_to_add_hint({ domain: domain.name })}
      </Text>
      <ul class="mt-3 space-y-3">
        {#each toAdd as r (`${r.type} ${r.name} ${r.value}`)}
          <li data-testid="record-to-add">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Text size="mono" class="w-12">{r.type}</Text>
              <span class="flex min-w-0 items-center gap-1">
                <Text size="mono" class="break-all">{r.name}</Text>
                <CopyButton value={r.name} label={m.domains_copy_record_name({ type: r.type })} />
              </span>
              <span class="flex min-w-0 items-center gap-1">
                <Text size="mono" class="break-all" data-testid="record-value"
                  >{r.priority !== undefined ? `${r.priority} ` : ''}{r.value}</Text
                >
                <CopyButton value={r.value} label={m.domains_copy_record_value({ type: r.type })} />
              </span>
            </div>
            <Text as="p" size="small" tone="muted" class="mt-1">
              {PURPOSE[r.purpose]?.() ?? r.purpose}
              {#if r.status === 'wrong'}
                <span data-testid="record-observed"
                  >{m.domains_dns_shows_now({ observed: r.observed.join(', ') })}</span
                >
              {/if}
            </Text>
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  {#if managed}
    <form
      method="POST"
      action="?/addHost"
      use:enhance
      class="flex flex-wrap items-end gap-3 border-t border-border px-4 py-3"
      data-testid="add-host"
    >
      <input type="hidden" name="domain" value={domain.name} />
      <div class="flex min-w-0 flex-col gap-1.5">
        <Label for={`add-host-label-${domain.name}`}>{m.domains_add_hostname()}</Label>
        <div class="flex min-w-0 items-center gap-1">
          <Input
            id={`add-host-label-${domain.name}`}
            name="label"
            class="w-32 shrink-0"
            placeholder="www"
            autocomplete="off"
            spellcheck="false"
            dictation={false}
            aria-label={m.domains_new_hostname_label({ domain: domain.name })}
          />
          <Text class="break-all">.{domain.name}</Text>
        </div>
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <Label for={`add-host-shows-${domain.name}`}>{m.domains_col_shows()}</Label>
        <NativeSelect
          id={`add-host-shows-${domain.name}`}
          name="shows"
          aria-label={m.domains_new_hostname_shows({ domain: domain.name })}
        >
          {#each choices.filter((c) => c.kind !== 'nothing') as c (encodeShows(c))}
            <option value={encodeShows(c)}>{showsLabel(c, uiLocale())}</option>
          {/each}
        </NativeSelect>
      </div>
      <Button type="submit" variant="outline">{m.domains_add()}</Button>
    </form>
  {/if}
</section>
