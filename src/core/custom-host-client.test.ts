import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest'

import type {ResourceCtx} from './extend-resource.js'

import {extendResource, makeCustomHostClient} from './extend-resource.js'
import {HerokuSDK} from './heroku-sdk.js'

// Uses the real heroku-fetch client, so these check what is actually sent to
// the custom host rather than which options were passed.
describe('makeCustomHostClient (real client)', () => {
  let requests: Request[]

  beforeEach(() => {
    requests = []
    vi.stubEnv('HEROKU_API_KEY', 'env-api-key')
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async (input, init) => {
      requests.push(input instanceof Request ? input : new Request(input, init))
      return new Response('ok')
    }))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('sends no Authorization header without an SDK behind ctx, even with HEROKU_API_KEY set', async () => {
    await makeCustomHostClient({}, 'https://stream.example.com').get('/logs')

    expect(requests).toHaveLength(1)
    expect(requests[0].url).toBe('https://stream.example.com/logs')
    expect(requests[0].headers.get('authorization')).toBeNull()
  })

  it('does not send the SDK token or headers to the custom host', async () => {
    let ctx: ResourceCtx | undefined
    const probe = extendResource('platform', 'app', received => {
      ctx = received
      return {}
    })
    const sdk = new HerokuSDK({
      clientOptions: {headers: {'X-Custom': 'y'}, token: 'sdk-token'},
      extensions: [probe],
    })
    expect(sdk.platform.app).toBeDefined()

    await makeCustomHostClient(ctx!, 'https://stream.example.com').get('/logs')

    expect(requests).toHaveLength(1)
    expect(requests[0].headers.get('authorization')).toBeNull()
    expect(requests[0].headers.get('x-custom')).toBeNull()
    expect(requests[0].headers.get('user-agent')).toMatch(/^@heroku\/sdk\//)
  })
})
