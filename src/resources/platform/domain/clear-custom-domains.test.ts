/* eslint-disable camelcase */
import {
  afterEach, describe, expect, it, vi,
} from 'vitest'

import {clearCustomDomains, DomainsClearError, withDnsRecordType} from './index.js'
import {buildCtx, buildDomain} from './test-utils.js'

describe('clearCustomDomains', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('deletes all custom domains', async () => {
    const ctx = buildCtx({
      domainList: vi.fn().mockResolvedValue([
        buildDomain({hostname: 'one.com', kind: 'custom'}),
        buildDomain({hostname: 'two.com', kind: 'custom'}),
        buildDomain({hostname: 'three.com', kind: 'custom'}),
      ]),
    })

    await clearCustomDomains(ctx, 'test-app')

    const deleteStub = ctx.platform.domain.delete
    expect(deleteStub).toHaveBeenCalledTimes(3)
    expect(deleteStub).toHaveBeenNthCalledWith(1, 'test-app', 'one.com')
    expect(deleteStub).toHaveBeenNthCalledWith(2, 'test-app', 'two.com')
    expect(deleteStub).toHaveBeenNthCalledWith(3, 'test-app', 'three.com')
  })

  it('skips heroku-owned domains', async () => {
    const ctx = buildCtx({
      domainList: vi.fn().mockResolvedValue([
        buildDomain({hostname: 'app.herokuapp.com', kind: 'heroku'}),
        buildDomain({hostname: 'test.herokuapp.com', kind: 'heroku'}),
        buildDomain({hostname: 'example.com', kind: 'custom'}),
      ]),
    })

    await clearCustomDomains(ctx, 'test-app')

    const deleteStub = ctx.platform.domain.delete
    expect(deleteStub).toHaveBeenCalledTimes(1)
    expect(deleteStub).toHaveBeenCalledWith('test-app', 'example.com')
  })

  it('returns the deleted domains, in deletion order, with dns_record_type', async () => {
    const apex = buildDomain({hostname: 'example.com', id: 'd-1', kind: 'custom'})
    const www = buildDomain({hostname: 'www.example.com', id: 'd-2', kind: 'custom'})
    const ctx = buildCtx({
      domainDelete: vi.fn()
        .mockResolvedValueOnce({...apex, status: 'succeeded'})
        .mockResolvedValueOnce({...www, status: 'succeeded'}),
      domainList: vi.fn().mockResolvedValue([
        buildDomain({hostname: 'app.herokuapp.com', kind: 'heroku'}),
        apex,
        www,
      ]),
    })

    const result = await clearCustomDomains(ctx, 'test-app')

    expect(result).toEqual([
      {...apex, dns_record_type: 'ALIAS/ANAME', status: 'succeeded'},
      {...www, dns_record_type: 'CNAME', status: 'succeeded'},
    ])
  })

  it('returns an empty array when the app has no custom domains', async () => {
    const ctx = buildCtx({
      domainList: vi.fn().mockResolvedValue([buildDomain({hostname: 'app.herokuapp.com', kind: 'heroku'})]),
    })

    expect(await clearCustomDomains(ctx, 'test-app')).toEqual([])
    expect(ctx.platform.domain.delete).not.toHaveBeenCalled()
  })

  it('throws if the list operation fails', async () => {
    const ctx = buildCtx({
      domainList: vi.fn().mockRejectedValue(new Error('list failed')),
    })

    await expect(clearCustomDomains(ctx, 'test-app')).rejects.toThrow('list failed')
    expect(ctx.platform.domain.list).toHaveBeenCalledTimes(1)
    expect(ctx.platform.domain.delete).not.toHaveBeenCalled()
  })

  it('throws if the delete operation fails', async () => {
    const ctx = buildCtx({
      domainDelete: vi.fn().mockRejectedValue(new Error('delete failed')),
      domainList: vi.fn().mockResolvedValue([
        buildDomain({hostname: 'example.com', kind: 'custom'}),
      ]),
    })

    const error = await clearCustomDomains(ctx, 'test-app').catch((error: unknown) => error)

    // Nothing was deleted, so the original error comes through.
    expect(error).not.toBeInstanceOf(DomainsClearError)
    expect((error as Error).message).toBe('delete failed')
    expect(ctx.platform.domain.list).toHaveBeenCalledTimes(1)
    expect(ctx.platform.domain.delete).toHaveBeenCalledTimes(1)
  })

  it('throws DomainsClearError with the domains already deleted when a later delete fails', async () => {
    const one = buildDomain({hostname: 'one.com', id: 'domain-1', kind: 'custom'})
    const two = buildDomain({hostname: 'www.two.com', id: 'domain-2', kind: 'custom'})
    const cause = Object.assign(new Error('delete failed'), {statusCode: 503})
    const ctx = buildCtx({
      domainDelete: vi.fn()
        .mockResolvedValueOnce(one)
        .mockResolvedValueOnce(two)
        .mockRejectedValueOnce(cause),
      domainList: vi.fn().mockResolvedValue([one, two, buildDomain({hostname: 'three.com', id: 'domain-3', kind: 'custom'})]),
    })

    const error = await clearCustomDomains(ctx, 'test-app').catch((error: unknown) => error)

    expect(error).toBeInstanceOf(DomainsClearError)
    const clearError = error as DomainsClearError
    expect(clearError.message).toBe('Deleted 2 custom domains from test-app (one.com, www.two.com), then a delete failed: delete failed')
    expect(clearError.deleted).toEqual([withDnsRecordType(one), withDnsRecordType(two)])
    expect(clearError.cause).toBe(cause)
    expect(clearError.statusCode).toBe(503)
    expect(clearError.body).toEqual({
      deleted: [{hostname: 'one.com', id: 'domain-1'}, {hostname: 'www.two.com', id: 'domain-2'}],
      id: 'clear_failed',
      message: clearError.message,
    })
  })

  it('stops on signal abort before delete, without calling any route', async () => {
    const ctx = buildCtx()
    const controller = new AbortController()
    controller.abort()

    await expect(clearCustomDomains(ctx, 'my-app', {signal: controller.signal})).rejects.toThrow()
    expect(ctx.platform.domain.list).not.toHaveBeenCalled()
    expect(ctx.platform.domain.delete).not.toHaveBeenCalled()
  })

  it('stops on signal abort mid-delete', async () => {
    const controller = new AbortController()
    let callCount = 0

    const ctx = buildCtx({
      domainDelete: vi.fn().mockImplementation(() => {
        callCount++
        if (callCount === 2) {
          controller.abort()
        }

        return Promise.resolve({})
      }),
      domainList: vi.fn().mockResolvedValue([
        buildDomain({hostname: 'one.com', kind: 'custom'}),
        buildDomain({hostname: 'two.com', kind: 'custom'}),
        buildDomain({hostname: 'three.com', kind: 'custom'}),
      ]),
    })

    const error = await clearCustomDomains(ctx, 'test-app', {signal: controller.signal}).catch((error: unknown) => error)

    // Cancellation keeps its usual shape, even after some deletes.
    expect(error).toHaveProperty('name', 'AbortError')
    expect(error).not.toBeInstanceOf(DomainsClearError)
    expect(ctx.platform.domain.delete).toHaveBeenCalledTimes(2)
  })

  it('threads the signal through withOptions when provided', async () => {
    const ctx = buildCtx()
    const controller = new AbortController()

    await clearCustomDomains(ctx, 'my-app', {signal: controller.signal})

    expect(ctx.platform.withOptions).toHaveBeenCalledExactlyOnceWith({signal: controller.signal})
  })

  it('does not call withOptions when no signal is provided', async () => {
    const ctx = buildCtx()

    await clearCustomDomains(ctx, 'my-app')

    expect(ctx.platform.withOptions).not.toHaveBeenCalled()
  })
})
