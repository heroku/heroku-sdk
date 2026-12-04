/* eslint-disable camelcase */
import {
  afterEach, describe, expect, it, vi,
} from 'vitest'

import {SniEndpointAmbiguousError} from '../sni-endpoint/resolve.js'
import {createAndWait, withDnsRecordType} from './index.js'
import {buildCtx, buildDomain, buildSniEndpoint} from './test-utils.js'

// Used to avoid timeouts in tests
const WAIT_INTERVAL_MS = 5

describe('createAndWait', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates domain with explicit sniEndpoint', async () => {
    const domain = buildDomain({hostname: 'example.com', status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
    })

    const result = await createAndWait(ctx, 'test-app', 'example.com', {sniEndpoint: 'tokyo-5678'})

    expect(result).toEqual(withDnsRecordType(domain))
    expect(ctx.platform.sniEndpoint.list).not.toHaveBeenCalled()
    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {
      hostname: 'example.com',
      sni_endpoint: 'tokyo-5678',
    })
  })

  it('uses null when no SNI endpoints exist', async () => {
    const domain = buildDomain({hostname: 'example.com', status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([]),
    })

    const result = await createAndWait(ctx, 'test-app', 'example.com')

    expect(result).toEqual(withDnsRecordType(domain))
    expect(ctx.platform.sniEndpoint.list).toHaveBeenCalledWith('test-app')
    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {
      hostname: 'example.com',
      sni_endpoint: null,
    })
  })

  it('leaves sni_endpoint null when only one SNI endpoint exists', async () => {
    const sniEndpoint = buildSniEndpoint({id: 'sni-456', name: 'tokyo-1234'})
    const domain = buildDomain({hostname: 'example.com', status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([sniEndpoint]),
    })

    const result = await createAndWait(ctx, 'test-app', 'example.com')

    expect(result).toEqual(withDnsRecordType(domain))
    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {
      hostname: 'example.com',
      sni_endpoint: null,
    })
  })

  it('does not invoke callback when only one SNI endpoint exists', async () => {
    const sniEndpoint = buildSniEndpoint({id: 'sni-456', name: 'tokyo-1234'})
    const domain = buildDomain({hostname: 'example.com', status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([sniEndpoint]),
    })

    const resolveSniEndpoint = vi.fn().mockResolvedValue('tokyo-1234')

    await createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint})

    expect(resolveSniEndpoint).not.toHaveBeenCalled()
  })

  it('invokes resolveSniEndpoint when multiple endpoints exist', async () => {
    const sni1 = buildSniEndpoint({domains: ['example.com'], id: 'sni-1', name: 'tokyo-1234'})
    const sni2 = buildSniEndpoint({domains: ['test.com'], id: 'sni-2', name: 'osaka-5678'})
    const domain = buildDomain({hostname: 'example.com', status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([sni1, sni2]),
    })

    const resolveSniEndpoint = vi.fn().mockResolvedValue('osaka-5678')

    const result = await createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint})

    expect(result).toEqual(withDnsRecordType(domain))
    expect(resolveSniEndpoint).toHaveBeenCalledWith([sni1, sni2])
    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {
      hostname: 'example.com',
      sni_endpoint: 'osaka-5678',
    })
  })

  it('throws SniEndpointAmbiguousError, creating nothing, when multiple endpoints exist and no resolver is provided', async () => {
    const sni1 = buildSniEndpoint({id: 'sni-1', name: 'tokyo-1234'})
    const sni2 = buildSniEndpoint({id: 'sni-2', name: 'osaka-5678'})

    const ctx = buildCtx({
      sniEndpointList: vi.fn().mockResolvedValue([sni1, sni2]),
    })

    const error = await createAndWait(ctx, 'test-app', 'example.com').catch((error: unknown) => error)

    expect(error).toBeInstanceOf(SniEndpointAmbiguousError)
    const message = 'test-app has 2 SSL certificates (tokyo-1234, osaka-5678); pass sniEndpoint with one of their names, or null for none.'
    expect((error as SniEndpointAmbiguousError).message).toBe(message)
    expect((error as SniEndpointAmbiguousError).body).toEqual({
      id: 'multiple_matches',
      matches: [{id: 'sni-1', name: 'tokyo-1234'}, {id: 'sni-2', name: 'osaka-5678'}],
      message,
    })
    expect(ctx.platform.app.info).toHaveBeenCalledWith('test-app')
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('skips the resolver and creates with no SNI endpoint when multiple endpoints exist and the app uses ACM', async () => {
    const sni1 = buildSniEndpoint({id: 'sni-1', name: 'tokyo-1234'})
    const sni2 = buildSniEndpoint({id: 'sni-2', name: 'osaka-5678'})
    const domain = buildDomain({hostname: 'example.com', status: 'succeeded'})

    const ctx = buildCtx({
      appInfo: vi.fn().mockResolvedValue({acm: true}),
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([sni1, sni2]),
    })
    const resolveSniEndpoint = vi.fn().mockResolvedValue('osaka-5678')

    const result = await createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint})

    expect(result).toEqual(withDnsRecordType(domain))
    expect(resolveSniEndpoint).not.toHaveBeenCalled()
    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {
      hostname: 'example.com',
      sni_endpoint: null,
    })
  })

  it('does not throw for an ACM app with multiple endpoints and no resolver', async () => {
    const ctx = buildCtx({
      appInfo: vi.fn().mockResolvedValue({acm: true}),
      domainCreate: vi.fn().mockResolvedValue(buildDomain({status: 'succeeded'})),
      sniEndpointList: vi.fn().mockResolvedValue([buildSniEndpoint({id: 'sni-1'}), buildSniEndpoint({id: 'sni-2'})]),
    })

    await createAndWait(ctx, 'test-app', 'example.com')

    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {hostname: 'example.com', sni_endpoint: null})
  })

  it('does not check the app when there is at most one endpoint', async () => {
    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(buildDomain({status: 'succeeded'})),
      sniEndpointList: vi.fn().mockResolvedValue([buildSniEndpoint()]),
    })

    await createAndWait(ctx, 'test-app', 'example.com')

    expect(ctx.platform.app.info).not.toHaveBeenCalled()
  })

  it('uses null when the resolver returns null', async () => {
    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(buildDomain({status: 'succeeded'})),
      sniEndpointList: vi.fn().mockResolvedValue([buildSniEndpoint({id: 'sni-1'}), buildSniEndpoint({id: 'sni-2'})]),
    })

    await createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint: () => null})

    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {hostname: 'example.com', sni_endpoint: null})
  })

  it('creates with no SNI endpoint, without listing them, when sniEndpoint is null', async () => {
    const resolveSniEndpoint = vi.fn()
    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(buildDomain({status: 'succeeded'})),
    })

    await createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint, sniEndpoint: null})

    expect(ctx.platform.sniEndpoint.list).not.toHaveBeenCalled()
    expect(ctx.platform.app.info).not.toHaveBeenCalled()
    expect(resolveSniEndpoint).not.toHaveBeenCalled()
    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {hostname: 'example.com', sni_endpoint: null})
  })

  it('throws a TypeError, before any request, when sniEndpoint is an empty string', async () => {
    const ctx = buildCtx()

    const error = await createAndWait(ctx, 'test-app', 'example.com', {sniEndpoint: ''}).catch((error: unknown) => error)

    expect(error).toBeInstanceOf(TypeError)
    expect((error as TypeError).message).toBe('An SNI endpoint name can\'t be empty. Pass null for no SNI endpoint.')
    expect(ctx.platform.sniEndpoint.list).not.toHaveBeenCalled()
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('throws a TypeError, creating nothing, when resolveSniEndpoint returns an empty string', async () => {
    const ctx = buildCtx({
      sniEndpointList: vi.fn().mockResolvedValue([buildSniEndpoint({id: 'sni-1'}), buildSniEndpoint({id: 'sni-2'})]),
    })

    const error = await createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint: () => ''}).catch((error: unknown) => error)

    expect(error).toBeInstanceOf(TypeError)
    expect((error as TypeError).message).toBe('resolveSniEndpoint returned an empty SNI endpoint name. Return null for no SNI endpoint.')
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('creates nothing when the signal aborts while resolveSniEndpoint runs', async () => {
    const controller = new AbortController()
    const ctx = buildCtx({
      sniEndpointList: vi.fn().mockResolvedValue([buildSniEndpoint({id: 'sni-1'}), buildSniEndpoint({id: 'sni-2'})]),
    })

    const resolveSniEndpoint = vi.fn(() => {
      controller.abort()
      return 'tokyo-1234'
    })

    await expect(createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint, signal: controller.signal})).rejects.toThrow()
    expect(resolveSniEndpoint).toHaveBeenCalledOnce()
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('creates nothing when checking the app fails', async () => {
    const ctx = buildCtx({
      appInfo: vi.fn().mockRejectedValue(new Error('app info failed')),
      sniEndpointList: vi.fn().mockResolvedValue([buildSniEndpoint({id: 'sni-1'}), buildSniEndpoint({id: 'sni-2'})]),
    })
    const resolveSniEndpoint = vi.fn()

    await expect(createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint})).rejects.toThrow('app info failed')
    expect(resolveSniEndpoint).not.toHaveBeenCalled()
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('does not check the app when sniEndpoint names an endpoint', async () => {
    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(buildDomain({status: 'succeeded'})),
    })

    await createAndWait(ctx, 'test-app', 'example.com', {sniEndpoint: 'tokyo-1234'})

    expect(ctx.platform.app.info).not.toHaveBeenCalled()
  })

  it('creates nothing when resolveSniEndpoint throws synchronously', async () => {
    const ctx = buildCtx({
      sniEndpointList: vi.fn().mockResolvedValue([buildSniEndpoint({id: 'sni-1'}), buildSniEndpoint({id: 'sni-2'})]),
    })

    const resolveSniEndpoint = vi.fn().mockImplementation(() => {
      throw new Error('declined')
    })

    await expect(createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint})).rejects.toThrow('declined')
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('adds dns_record_type to the created domain', async () => {
    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(buildDomain({hostname: 'www.example.com', status: 'succeeded'})),
    })

    const result = await createAndWait(ctx, 'test-app', 'www.example.com')

    expect(result.dns_record_type).toBe('CNAME')
  })

  it('uses null when callback returns undefined', async () => {
    const sni1 = buildSniEndpoint({id: 'sni-1', name: 'tokyo-1234'})
    const sni2 = buildSniEndpoint({id: 'sni-2', name: 'osaka-5678'})
    const domain = buildDomain({hostname: 'example.com', status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([sni1, sni2]),
    })

    const resolveSniEndpoint = vi.fn()

    const result = await createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint})

    expect(result).toEqual(withDnsRecordType(domain))
    expect(ctx.platform.domain.create).toHaveBeenCalledWith('test-app', {
      hostname: 'example.com',
      sni_endpoint: null,
    })
  })

  it('returns immediately when wait is false', async () => {
    const sniEndpoint = buildSniEndpoint()
    const domain = buildDomain({hostname: 'example.com', status: 'pending'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([sniEndpoint]),
    })

    const result = await createAndWait(ctx, 'test-app', 'example.com', {wait: false})

    expect(result).toEqual(withDnsRecordType(domain))
    expect(ctx.platform.domain.info).not.toHaveBeenCalled()
  })

  it('waits for domain when wait is true and status is pending', async () => {
    const sniEndpoint = buildSniEndpoint()
    const pending = buildDomain({hostname: 'example.com', id: 'domain-123', status: 'pending'})
    const ready = buildDomain({hostname: 'example.com', id: 'domain-123', status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(pending),
      domainInfo: vi.fn().mockResolvedValueOnce(ready),
      sniEndpointList: vi.fn().mockResolvedValue([sniEndpoint]),
    })

    const result = await createAndWait(ctx, 'test-app', 'example.com', {
      wait: true,
      waitIntervalMs: WAIT_INTERVAL_MS,
    })

    expect(result).toEqual(withDnsRecordType(ready))
    expect(ctx.platform.domain.info).toHaveBeenCalled()
  })

  it('does not wait when domain status is already succeeded', async () => {
    const sniEndpoint = buildSniEndpoint()
    const domain = buildDomain({hostname: 'example.com', status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([sniEndpoint]),
    })

    const result = await createAndWait(ctx, 'test-app', 'example.com', {wait: true})

    expect(result).toEqual(withDnsRecordType(domain))
    expect(ctx.platform.domain.info).not.toHaveBeenCalled()
  })

  it('does not wait when domain status is already none', async () => {
    const sniEndpoint = buildSniEndpoint()
    const domain = buildDomain({hostname: 'example.com', status: 'none'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([sniEndpoint]),
    })

    const result = await createAndWait(ctx, 'test-app', 'example.com', {wait: true})

    expect(result).toEqual(withDnsRecordType(domain))
    expect(ctx.platform.domain.info).not.toHaveBeenCalled()
  })

  it('throws if create operation fails', async () => {
    const ctx = buildCtx({
      domainCreate: vi.fn().mockRejectedValue(new Error('create failed')),
      sniEndpointList: vi.fn().mockResolvedValue([]),
    })

    await expect(createAndWait(ctx, 'test-app', 'example.com')).rejects.toThrow('create failed')
    expect(ctx.platform.domain.create).toHaveBeenCalledTimes(1)
  })

  it('throws when sniEndpoint.list fails', async () => {
    const ctx = buildCtx({
      sniEndpointList: vi.fn().mockRejectedValue(new Error('SNI list failed')),
    })

    await expect(createAndWait(ctx, 'test-app', 'example.com')).rejects.toThrow('SNI list failed')
    expect(ctx.platform.sniEndpoint.list).toHaveBeenCalledTimes(1)
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('throws when resolveSniEndpoint callback throws', async () => {
    const sni1 = buildSniEndpoint({id: 'sni-1', name: 'tokyo-1234'})
    const sni2 = buildSniEndpoint({id: 'sni-2', name: 'osaka-5678'})

    const ctx = buildCtx({
      sniEndpointList: vi.fn().mockResolvedValue([sni1, sni2]),
    })

    const resolveSniEndpoint = vi.fn().mockRejectedValue(new Error('User cancelled'))

    await expect(createAndWait(ctx, 'test-app', 'example.com', {resolveSniEndpoint})).rejects.toThrow('User cancelled')
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('stops on signal abort before any API calls', async () => {
    const ctx = buildCtx()
    const controller = new AbortController()
    controller.abort()

    await expect(createAndWait(ctx, 'test-app', 'example.com', {signal: controller.signal})).rejects.toThrow()

    expect(ctx.platform.sniEndpoint.list).not.toHaveBeenCalled()
    expect(ctx.platform.domain.create).not.toHaveBeenCalled()
  })

  it('threads the signal through withOptions when provided', async () => {
    const domain = buildDomain({status: 'succeeded'})
    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([]),
    })
    const controller = new AbortController()

    await createAndWait(ctx, 'test-app', 'example.com', {signal: controller.signal})

    expect(ctx.platform.withOptions).toHaveBeenCalledExactlyOnceWith({signal: controller.signal})
  })

  it('does not call withOptions when no signal is provided', async () => {
    const domain = buildDomain({status: 'succeeded'})
    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(domain),
      sniEndpointList: vi.fn().mockResolvedValue([]),
    })

    await createAndWait(ctx, 'test-app', 'example.com')

    expect(ctx.platform.withOptions).not.toHaveBeenCalled()
  })

  it('propagates signal to waitForReady when wait is true', async () => {
    const sniEndpoint = buildSniEndpoint()
    const pending = buildDomain({hostname: 'example.com', id: 'domain-123', status: 'pending'})
    const ready = buildDomain({hostname: 'example.com', id: 'domain-123', status: 'succeeded'})
    const controller = new AbortController()

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(pending),
      domainInfo: vi.fn().mockResolvedValueOnce(ready),
      sniEndpointList: vi.fn().mockResolvedValue([sniEndpoint]),
    })

    await createAndWait(ctx, 'test-app', 'example.com', {
      signal: controller.signal,
      wait: true,
      waitIntervalMs: WAIT_INTERVAL_MS,
    })

    // Signal should be passed to withOptions twice: once for create flow, once for wait flow
    expect(ctx.platform.withOptions).toHaveBeenNthCalledWith(1, {signal: controller.signal})
    expect(ctx.platform.withOptions).toHaveBeenNthCalledWith(2, {signal: controller.signal})
  })

  it('propagates poller to waitForReady when wait is true', async () => {
    const sniEndpoint = buildSniEndpoint()
    const pending = buildDomain({status: 'pending'})
    const ready = buildDomain({status: 'succeeded'})

    const ctx = buildCtx({
      domainCreate: vi.fn().mockResolvedValue(pending),
      domainInfo: vi.fn().mockResolvedValue(ready),
      sniEndpointList: vi.fn().mockResolvedValue([sniEndpoint]),
    })

    const onStart = vi.fn()
    const onStop = vi.fn()

    const result = await createAndWait(ctx, 'test-app', 'example.com', {
      poller: {onStart, onStop},
      wait: true,
      waitIntervalMs: WAIT_INTERVAL_MS,
    })

    expect(onStart).toHaveBeenCalledExactlyOnceWith(pending)
    expect(onStop).toHaveBeenCalledExactlyOnceWith(withDnsRecordType(ready))
    expect(result).toEqual(withDnsRecordType(ready))
  })
})
