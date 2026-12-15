import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest'

import {HerokuSDK} from '../../../core/heroku-sdk.js'
import * as platformBarrel from '../../extensions/platform.js'
import {experimentalFeatureExtensions} from './index.js'

// Undici routes through a proxy dispatcher (bypassing the global fetch stub) when any of these is set.
const PROXY_VARS = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'] as const

describe('experimentalFeatureExtensions runtime registration', () => {
  const saved: Partial<Record<(typeof PROXY_VARS)[number], string | undefined>> = {}
  let fetchSpy: ReturnType<typeof vi.fn<typeof globalThis.fetch>>

  beforeEach(() => {
    for (const name of PROXY_VARS) {
      saved[name] = process.env[name]
      delete process.env[name]
    }

    fetchSpy = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify({
      enabled: true,
      name: 'spaces-beta',
    }), {headers: {'content-type': 'application/json'}, status: 200}))
    vi.stubGlobal('fetch', fetchSpy)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    for (const name of PROXY_VARS) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
  })

  it('registers resolve and info on the real platform client, and info reaches the stubbed fetch', async () => {
    const sdk = new HerokuSDK({
      clientOptions: {token: 'abc'},
      extensions: [experimentalFeatureExtensions],
    })

    const {experimentalFeature} = sdk.platform
    expect(typeof experimentalFeature.info).toBe('function')
    expect(typeof experimentalFeature.resolve).toBe('function')

    // A real call through the registered method must go through the stubbed global fetch.
    const result = await experimentalFeature.info('spaces-beta')
    expect(result).toEqual({feature: {enabled: true, name: 'spaces-beta'}, scope: 'account'})
    expect(fetchSpy).toHaveBeenCalledOnce()
    const [request] = fetchSpy.mock.calls[0]
    const url = request instanceof Request ? request.url : String(request)
    expect(url).toContain('/account/features/spaces-beta')
  })

  it('is re-exported from the platform extensions barrel', () => {
    expect(platformBarrel.experimentalFeatureExtensions).toBe(experimentalFeatureExtensions)
    expect(platformBarrel.experimentalFeatureExtensions.service).toBe('platform')
    expect(platformBarrel.experimentalFeatureExtensions.resource).toBe('experimentalFeature')
  })
})
