import type {Domain} from '@heroku/types/3.sdk'

import {parse} from 'tldts'

/**
 * The DNS record a custom domain needs at its DNS provider to point at its `cname` (the
 * DNS target):
 *
 *   - `CNAME` for a subdomain (`www.example.com`, `*.example.com`).
 *   - `ALIAS/ANAME` for a root domain (`example.com`, `example.co.uk`). A CNAME can't sit
 *     at a zone apex alongside the SOA and NS records it must hold (RFC 1034 §3.6.2,
 *     RFC 2181 §10.1), so providers offer an ALIAS or ANAME pseudo-record instead.
 */
export type DnsRecordType = 'ALIAS/ANAME' | 'CNAME'

/**
 * A domain with the DNS record type it needs, from `dnsRecordType`.
 *
 * The domain composites (`add`, `clear`, `wait`) return domains with this field; the raw
 * domain routes return the API record, which `withDnsRecordType` adds it to.
 */
export type DomainWithDnsRecordType<T extends Pick<Domain, 'hostname' | 'kind'> = Domain>
  = Omit<T, 'dns_record_type'> & {dns_record_type: DnsRecordType | null}

/**
 * The DNS record type a domain needs, or `null` for a Heroku domain (there's no DNS to
 * configure) and for a hostname that has no registrable domain (`localhost`, an IP).
 *
 * This is a recommendation from the Public Suffix List (with its private entries), not a
 * DNS lookup. The root domain is the registrable domain, so `example.co.uk` and
 * `name.herokuapp.com` are root domains and `www.example.co.uk` is a subdomain. A
 * hostname under an unlisted suffix is read as one label under that suffix
 * (`example.local` is a root domain), and a subdomain delegated as its own DNS zone is
 * still a subdomain here. A wildcard hostname is always a subdomain.
 *
 * Exported from `@heroku/sdk/resources/platform/domain` only, so importing
 * `@heroku/sdk/extensions/platform` doesn't load the Public Suffix List.
 */
export function dnsRecordType(domain: Pick<Domain, 'hostname' | 'kind'>): DnsRecordType | null {
  if (domain.kind !== 'custom' || !domain.hostname) return null
  // A wildcard isn't a valid hostname to parse, and always names subdomains.
  if (domain.hostname.includes('*')) return 'CNAME'

  const {domain: registrableDomain, subdomain} = parse(domain.hostname, {allowPrivateDomains: true})
  if (registrableDomain === null) return null
  return subdomain ? 'CNAME' : 'ALIAS/ANAME'
}

/** The domain with `dns_record_type` added (replacing any it had), from `dnsRecordType`. */
export function withDnsRecordType<T extends Pick<Domain, 'hostname' | 'kind'>>(domain: T): DomainWithDnsRecordType<T> {
  // eslint-disable-next-line camelcase
  return {...domain, dns_record_type: dnsRecordType(domain)}
}
