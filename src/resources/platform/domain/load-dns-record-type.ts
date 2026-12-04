import type * as DnsRecordTypeModule from './dns-record-type.js'

let dnsRecordTypeModule: Promise<typeof DnsRecordTypeModule> | undefined

/**
 * Loads `dns-record-type.js`, and with it `tldts` and the Public Suffix List, on first
 * call, so importing the SDK doesn't load them. Not exported from the SDK.
 *
 * A failed import isn't cached, so the next call tries again. Composites that change
 * anything call this before their first change, so a failed import fails them before
 * anything is created or deleted.
 */
export function loadDnsRecordType(): Promise<typeof DnsRecordTypeModule> {
  dnsRecordTypeModule ??= import('./dns-record-type.js').catch((error: unknown) => {
    dnsRecordTypeModule = undefined
    throw error
  })
  return dnsRecordTypeModule
}
