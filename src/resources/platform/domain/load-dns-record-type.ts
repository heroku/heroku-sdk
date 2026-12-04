import type * as DnsRecordTypeModule from './dns-record-type.js'

let dnsRecordTypeModule: Promise<typeof DnsRecordTypeModule> | undefined

/**
 * Loads `dns-record-type.js`, and with it `tldts` and the Public Suffix List, on first
 * call, so importing the SDK doesn't load them. Not exported from the SDK.
 */
export function loadDnsRecordType(): Promise<typeof DnsRecordTypeModule> {
  dnsRecordTypeModule ??= import('./dns-record-type.js')
  return dnsRecordTypeModule
}
