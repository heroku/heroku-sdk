/* eslint-disable no-void */
import {HerokuSDK} from '@heroku/sdk'
import {
  type DnsRecordType, domainExtensions, type DomainWithDnsRecordType,
} from '@heroku/sdk/extensions/platform'

const sdk = new HerokuSDK({extensions: [domainExtensions] as const})

// The composites return domains with dns_record_type.
const added: Promise<DomainWithDnsRecordType> = sdk.platform.domain.add('example-app', 'www.example.com')
const cleared: Promise<DomainWithDnsRecordType[]> = sdk.platform.domain.clear('example-app')
const waited: Promise<DomainWithDnsRecordType[]> = sdk.platform.domain.wait('example-app')
void [added, cleared, waited]

// dns_record_type is the enum or null.
const recordType: DnsRecordType | null = null as unknown as DomainWithDnsRecordType['dns_record_type']
// @ts-expect-error not a DNS record type
const notRecordType: DnsRecordType = 'ALIAS or ANAME'
void [recordType, notRecordType]

// sniEndpoint: a name, or null for none.
void sdk.platform.domain.add('example-app', 'www.example.com', {sniEndpoint: null})
void sdk.platform.domain.add('example-app', 'www.example.com', {sniEndpoint: 'tokyo-1234'})
// The resolver can return a name, null or undefined, sync or async.
void sdk.platform.domain.add('example-app', 'www.example.com', {resolveSniEndpoint: () => null})
void sdk.platform.domain.add('example-app', 'www.example.com', {resolveSniEndpoint: async ([first]) => first.name})
void sdk.platform.domain.add('example-app', 'www.example.com', {resolveSniEndpoint() {}})
