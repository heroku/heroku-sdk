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

/** A domain with the DNS record type it needs, from `dnsRecordType`. */
export type DomainWithDnsRecordType = Domain & {dns_record_type: DnsRecordType | null}

/**
 * The DNS record type a domain needs, or `null` for a Heroku domain (there's no DNS to
 * configure) and for a hostname that has no registrable domain (`localhost`, an IP).
 *
 * The root domain is the registrable domain from the Public Suffix List, including its
 * private entries, so `example.co.uk` and `name.herokuapp.com` are root domains and
 * `www.example.co.uk` is a subdomain. A wildcard hostname is always a subdomain.
 */
export function dnsRecordType(domain: Pick<Domain, 'hostname' | 'kind'>): DnsRecordType | null {
  if (domain.kind !== 'custom' || !domain.hostname) return null
  // A wildcard isn't a valid hostname to parse, and always names subdomains.
  if (domain.hostname.includes('*')) return 'CNAME'

  const {domain: registrableDomain, subdomain} = parse(domain.hostname, {allowPrivateDomains: true})
  if (registrableDomain === null) return null
  return subdomain ? 'CNAME' : 'ALIAS/ANAME'
}

/** The domain with `dns_record_type` added, from `dnsRecordType`. */
export function withDnsRecordType<T extends Pick<Domain, 'hostname' | 'kind'>>(domain: T): T & {dns_record_type: DnsRecordType | null} {
  // eslint-disable-next-line camelcase
  return {...domain, dns_record_type: dnsRecordType(domain)}
}
