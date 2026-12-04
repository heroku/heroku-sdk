// Re-export implementations for direct use
export {clearCustomDomains, DomainsClearError} from './clear-custom-domains.js'
export {createAndWait} from './create-and-wait.js'
export {
  dnsRecordType,
  type DnsRecordType,
  type DomainWithDnsRecordType,
  withDnsRecordType,
} from './dns-record-type.js'
// Extension definition
export {domainExtensions} from './extensions.js'
// Re-export types
export type {
  CreateAndWaitOptions,
  DomainOptions,
  WaitForReadyOptions,
} from './types.js'

export {waitForReady} from './wait-for-ready.js'
