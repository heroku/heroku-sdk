/* eslint-disable no-void */
import type {Domain} from '@heroku/types/3.sdk'

import {HerokuSDK} from '@heroku/sdk'
import * as platformExtensions from '@heroku/sdk/extensions/platform'
import {
  type DnsRecordType, domainExtensions, DomainsClearError, type DomainWithDnsRecordType,
} from '@heroku/sdk/extensions/platform'
import {dnsRecordType, withDnsRecordType} from '@heroku/sdk/resources/platform/domain'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
function expectType<T extends true>(): T {
  return true as T
}

const sdk = new HerokuSDK({extensions: [domainExtensions] as const})

// The composites return domains with dns_record_type, exactly.
type Add = Awaited<ReturnType<typeof sdk.platform.domain.add>>
type Clear = Awaited<ReturnType<typeof sdk.platform.domain.clear>>
type Wait = Awaited<ReturnType<typeof sdk.platform.domain.wait>>
void expectType<Equal<Add, DomainWithDnsRecordType>>()
void expectType<Equal<Clear, DomainWithDnsRecordType[]>>()
void expectType<Equal<Wait, DomainWithDnsRecordType[]>>()

// dns_record_type is exactly the enum or null.
void expectType<Equal<DomainWithDnsRecordType['dns_record_type'], DnsRecordType | null>>()
void expectType<Equal<DnsRecordType, 'ALIAS/ANAME' | 'CNAME'>>()
// @ts-expect-error not a DNS record type
const notRecordType: DomainWithDnsRecordType['dns_record_type'] = 'ALIAS or ANAME'
void notRecordType

// The helpers come from the domain subpath, not the extensions barrel (they load tldts).
void expectType<Equal<ReturnType<typeof dnsRecordType>, DnsRecordType | null>>()
// @ts-expect-error not exported from the barrel
void platformExtensions.dnsRecordType // eslint-disable-line import/namespace -- checking it's absent
// @ts-expect-error not exported from the barrel
void platformExtensions.withDnsRecordType // eslint-disable-line import/namespace -- checking it's absent

// withDnsRecordType replaces a dns_record_type the input already has, instead of `never`.
type Enriched = Domain & {dns_record_type: 'unexpected'}
void expectType<Equal<ReturnType<typeof withDnsRecordType<Enriched>>['dns_record_type'], DnsRecordType | null>>()

// A partial clear carries the domains already deleted.
void expectType<Equal<DomainsClearError['deleted'], DomainWithDnsRecordType[]>>()

// sniEndpoint: a name, or null for none.
void sdk.platform.domain.add('example-app', 'www.example.com', {sniEndpoint: null})
void sdk.platform.domain.add('example-app', 'www.example.com', {sniEndpoint: 'tokyo-1234'})
// @ts-expect-error a name or null, not a number
void sdk.platform.domain.add('example-app', 'www.example.com', {sniEndpoint: 123})
// The resolver can return a name, null or undefined, sync or async.
void sdk.platform.domain.add('example-app', 'www.example.com', {resolveSniEndpoint: () => null})
void sdk.platform.domain.add('example-app', 'www.example.com', {resolveSniEndpoint: async ([first]) => first.name})
void sdk.platform.domain.add('example-app', 'www.example.com', {resolveSniEndpoint() {}})
// @ts-expect-error the resolver returns a name, not an endpoint
void sdk.platform.domain.add('example-app', 'www.example.com', {resolveSniEndpoint: ([first]) => first})
