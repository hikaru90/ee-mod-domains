import { defineMessages } from 'eigen-sdk/official'

/**
 * What the domains module's server says to a person (coreApi 1.12.0): refusals, tool answers and
 * notes, in the reader's language (readerLocale / toolLocale). The page's own strings are messages.ts.
 */
export const serverMessages = defineMessages('domains', {
  en: {
    forbidden: 'Only the owner or an admin manages the company’s domains.',
    not_done: 'Not done: {message}.',
    invalid_host: 'That is not a valid host name. Enter just the name, like www or shop (no https:// and no /).',
    approval_waiting: 'This is waiting for your approval in the chat.',
    something_wrong:
      'Something went wrong while changing the domains. Try again; if it keeps happening, copy the agent instructions and give them to your agent.',
    choose_target: 'Choose what this address shows.',
    choose_https: 'Choose HTTPS only or HTTP allowed.',
    recheck_all_ok: 'Checked {domain} again: every record is in place.',
    recheck_one: 'Checked {domain} again: 1 record still to add or fix.',
    recheck_many: 'Checked {domain} again: {count} records still to add or fix.',
    cert_asked: 'Asked for a new certificate for {host}. It usually takes under a minute; check again then.',
    no_hosted_address:
      'This company has no free eigenenterprise.app address: only companies hosted by eigenEnterprise get one. Buy a domain or connect one you have in Settings › Domains.',
    needs_ee:
      "This needs the server's deploy agent (ee). This copy of Eigen Enterprise isn't running on a server set up with ee.",
    server_refused: 'The server did not {what}: {message}.',
    server_failed: "The server's deploy agent could not {what}. Try again; if it keeps happening, ask in the chat.",
    what_status: 'read the server status',
    what_retry: 'retry the certificate of {host}',
    source_server: "The server's hostnames and certificates could not be read just now. Try again in a minute.",
    source_mail: 'The mail domains could not be read just now, so their email records are not shown. Try again in a minute.',
    source_bought: 'The domains bought through eigenEnterprise could not be listed just now. Try again in a minute.',
    hosted_default: 'Email now goes out from {address}, the default sender (sign-in codes too).',
    hosted_ready: '{address} is ready to send from.',
    hosted_setting_up:
      '{domain} is being set up for email. {hello} becomes the default sender as soon as it is verified, usually within a few minutes.',
    not_a_hostname: "{host} is not one of this company's hostnames.",
    no_box_address:
      "This server has no public address on record (ee's settings.rtcNodeIp, set with `ee bootstrap --node-ip`), so the DNS records its web addresses need cannot be computed.",
    mail_own: 'This server sends with your own Amazon SES. To send from this domain, add it under Email › Setup.',
    mail_not_set_up: 'Email isn’t set up on this server yet.',
    mail_becoming: 'Becoming a mail domain (within a minute).',
  },
  de: {
    forbidden: 'Nur der Inhaber oder ein Admin verwaltet die Domains der Firma.',
    not_done: 'Nicht erledigt: {message}.',
    invalid_host: 'Das ist kein gültiger Hostname. Gib nur den Namen ein, etwa www oder shop (ohne https:// und ohne /).',
    approval_waiting: 'Das wartet im Chat auf deine Freigabe.',
    something_wrong:
      'Beim Ändern der Domains ist etwas schiefgegangen. Versuch es noch einmal; wenn es weiter passiert, kopier die Anleitung für den Agenten und gib sie deinem Agenten.',
    choose_target: 'Wähl, was diese Adresse zeigt.',
    choose_https: 'Wähl „Nur HTTPS“ oder „HTTP erlaubt“.',
    recheck_all_ok: '{domain} erneut geprüft: Alle Einträge sind da.',
    recheck_one: '{domain} erneut geprüft: 1 Eintrag ist noch hinzuzufügen oder zu korrigieren.',
    recheck_many: '{domain} erneut geprüft: {count} Einträge sind noch hinzuzufügen oder zu korrigieren.',
    cert_asked: 'Ein neues Zertifikat für {host} ist angefragt. Das dauert meist unter einer Minute; prüf dann noch einmal.',
    no_hosted_address:
      'Diese Firma hat keine kostenlose eigenenterprise.app-Adresse: Die bekommen nur Firmen, die eigenEnterprise hostet. Kauf eine Domain oder verbinde eine eigene unter Einstellungen › Domains.',
    needs_ee:
      'Dafür braucht es den Deploy-Agenten des Servers (ee). Diese Eigen-Enterprise-Instanz läuft nicht auf einem Server, der mit ee eingerichtet ist.',
    server_refused: 'Der Server konnte nicht {what}: {message}.',
    server_failed: 'Der Deploy-Agent des Servers konnte nicht {what}. Versuch es noch einmal; wenn es weiter passiert, frag im Chat.',
    what_status: 'den Serverstatus lesen',
    what_retry: 'das Zertifikat von {host} erneut anfragen',
    source_server: 'Die Hostnamen und Zertifikate des Servers konnten gerade nicht gelesen werden. Versuch es in einer Minute noch einmal.',
    source_mail:
      'Die Mail-Domains konnten gerade nicht gelesen werden, daher fehlen ihre E-Mail-Einträge. Versuch es in einer Minute noch einmal.',
    source_bought:
      'Die über eigenEnterprise gekauften Domains konnten gerade nicht aufgelistet werden. Versuch es in einer Minute noch einmal.',
    hosted_default: 'E-Mails gehen jetzt von {address} raus, dem Standard-Absender (auch Anmeldecodes).',
    hosted_ready: 'Von {address} kannst du jetzt senden.',
    hosted_setting_up:
      '{domain} wird für E-Mail eingerichtet. {hello} wird Standard-Absender, sobald die Adresse verifiziert ist, meist innerhalb weniger Minuten.',
    not_a_hostname: '{host} ist keiner der Hostnamen dieser Firma.',
    no_box_address:
      'Für diesen Server ist keine öffentliche Adresse hinterlegt (settings.rtcNodeIp von ee, gesetzt mit `ee bootstrap --node-ip`), daher lassen sich die DNS-Einträge seiner Web-Adressen nicht berechnen.',
    mail_own: 'Dieser Server sendet über dein eigenes Amazon SES. Um von dieser Domain zu senden, füg sie unter E-Mail › Einrichtung hinzu.',
    mail_not_set_up: 'E-Mail ist auf diesem Server noch nicht eingerichtet.',
    mail_becoming: 'Wird zur Mail-Domain (innerhalb einer Minute).',
  },
})
