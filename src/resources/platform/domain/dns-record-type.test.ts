/* eslint-disable camelcase */
import {describe, expect, it} from 'vitest'

import {dnsRecordType, withDnsRecordType} from './index.js'
import {buildDomain} from './test-utils.js'

describe('dnsRecordType', () => {
  it.each([
    ['example.com', 'ALIAS/ANAME'],
    ['www.example.com', 'CNAME'],
    ['a.b.example.com', 'CNAME'],
    ['*.example.com', 'CNAME'],
    // Public Suffix List: co.nl is a public suffix, so example.co.nl is a root domain.
    ['example.co.nl', 'ALIAS/ANAME'],
    ['www.example.co.nl', 'CNAME'],
    // Private Public Suffix List entries count too: herokuapp.com is one.
    ['name.herokuapp.com', 'ALIAS/ANAME'],
    ['www.name.herokuapp.com', 'CNAME'],
    // Case and a trailing (fully qualified) dot don't change the answer.
    ['Example.COM', 'ALIAS/ANAME'],
    ['WWW.Example.COM', 'CNAME'],
    ['example.com.', 'ALIAS/ANAME'],
    ['www.example.com.', 'CNAME'],
    // A punycode IDN under a multi-label public suffix (公司.香港).
    ['example.xn--55qx5d.xn--j6w193g', 'ALIAS/ANAME'],
    ['www.example.xn--55qx5d.xn--j6w193g', 'CNAME'],
    // An unlisted suffix is read as one label: a recommendation, not a DNS lookup.
    ['example.local', 'ALIAS/ANAME'],
  ])('classifies the custom domain %s as %s', (hostname, expected) => {
    expect(dnsRecordType({hostname, kind: 'custom'})).toBe(expected)
  })

  it.each(['localhost', 'notadomain', '127.0.0.1', '::1', ''])('returns null for the custom hostname %j, which has no registrable domain', hostname => {
    expect(dnsRecordType({hostname, kind: 'custom'})).toBeNull()
  })

  it('returns null for a Heroku domain', () => {
    expect(dnsRecordType({hostname: 'example-1234.herokuapp.com', kind: 'heroku'})).toBeNull()
  })

  it('returns null for a domain with no kind', () => {
    expect(dnsRecordType({hostname: 'www.example.com', kind: undefined as never})).toBeNull()
  })
})

describe('withDnsRecordType', () => {
  it('adds dns_record_type, leaving the domain unchanged', () => {
    const domain = buildDomain({hostname: 'www.example.com'})

    expect(withDnsRecordType(domain)).toEqual({...domain, dns_record_type: 'CNAME'})
    expect(domain).not.toHaveProperty('dns_record_type')
  })

  it('replaces a dns_record_type the domain already has', () => {
    const domain = {...buildDomain({hostname: 'example.com'}), dns_record_type: 'CNAME' as const}

    expect(withDnsRecordType(domain).dns_record_type).toBe('ALIAS/ANAME')
  })
})
