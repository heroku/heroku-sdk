import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest'

import {HerokuSDK} from '../../../core/heroku-sdk.js'
import {ExperimentalFeatureNotFoundError} from './errors.js'
import {experimentalFeatureExtensions} from './index.js'

// Undici routes through a proxy dispatcher (bypassing the global fetch stub) when any of these is set.
const PROXY_VARS = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'] as const

type Reply = {body?: unknown; status: number}

/**
 * Stub global fetch with a route table keyed by `METHOD path`. Any unmatched request throws, so no test
 * can reach the network and an unexpected call fails loudly. Every request is recorded for assertions.
 */
function stubFetch(routes: Record<string, Reply>) {
  const requests: Array<{body: string | undefined; method: string; path: string}> = []
  const fetchSpy = vi.fn<typeof globalThis.fetch>(async (input, init) => {
    const request = input instanceof Request ? input : new Request(String(input), init)
    const url = new URL(request.url)
    const {method} = request
    const path = url.pathname
    // The wire body lives on the Request the SDK builds, not on the init bag.
    const body = method === 'GET' || method === 'HEAD' ? undefined : await request.text()
    requests.push({body, method, path})

    const reply = routes[`${method} ${path}`]
    if (!reply) throw new Error(`Unexpected request in offline test: ${method} ${path}`)
    if (reply.status === 204 || reply.body === undefined) {
      return new Response(null, {status: reply.status})
    }

    return new Response(JSON.stringify(reply.body), {
      headers: {'content-type': 'application/json'},
      status: reply.status,
    })
  })
  vi.stubGlobal('fetch', fetchSpy)
  return {fetchSpy, requests}
}

function notFoundReply(message: string): Reply {
  return {body: {id: 'not_found', message, resource: 'feature'}, status: 404}
}

function sdk() {
  return new HerokuSDK({
    clientOptions: {token: 'abc'},
    extensions: [experimentalFeatureExtensions],
  })
}

describe('experimental-feature mutations over the wire (offline, routes and bodies asserted)', () => {
  const saved: Partial<Record<(typeof PROXY_VARS)[number], string | undefined>> = {}

  beforeEach(() => {
    for (const name of PROXY_VARS) {
      saved[name] = process.env[name]
      delete process.env[name]
    }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    for (const name of PROXY_VARS) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
  })

  it('enable PATCHes the account route with a JSON {enabled: true} body on an account hit', async () => {
    const {requests} = stubFetch({
      'GET /account/features/spaces-beta': {body: {enabled: false, name: 'spaces-beta'}, status: 200},
      'PATCH /account/features/spaces-beta': {body: {enabled: true, name: 'spaces-beta'}, status: 200},
    })

    const result = await sdk().platform.experimentalFeature.enable('spaces-beta', {appIdentity: 'my-app'})

    expect(result).toEqual({feature: {enabled: true, name: 'spaces-beta'}, scope: 'account'})
    expect(requests.map(r => `${r.method} ${r.path}`)).toEqual([
      'GET /account/features/spaces-beta',
      'PATCH /account/features/spaces-beta',
    ])
    expect(JSON.parse(requests[1].body ?? 'null')).toEqual({enabled: true})
  })

  it('disable PATCHes the account route with {enabled: false} on an account hit', async () => {
    const {requests} = stubFetch({
      'GET /account/features/spaces-beta': {body: {enabled: true, name: 'spaces-beta'}, status: 200},
      'PATCH /account/features/spaces-beta': {body: {enabled: false, name: 'spaces-beta'}, status: 200},
    })

    await sdk().platform.experimentalFeature.disable('spaces-beta')

    expect(JSON.parse(requests[1].body ?? 'null')).toEqual({enabled: false})
    expect(requests[1].path).toBe('/account/features/spaces-beta')
  })

  it('enable falls back to the app PATCH with {enabled: true} when account 404s and an app is supplied', async () => {
    const {requests} = stubFetch({
      'GET /account/features/spaces-beta': notFoundReply('account feature not found'),
      'GET /apps/my-app/features/spaces-beta': {body: {enabled: false, name: 'spaces-beta'}, status: 200},
      'PATCH /apps/my-app/features/spaces-beta': {body: {enabled: true, name: 'spaces-beta'}, status: 200},
    })

    const result = await sdk().platform.experimentalFeature.enable('spaces-beta', {appIdentity: 'my-app'})

    expect(result.scope).toBe('app')
    expect(requests.map(r => `${r.method} ${r.path}`)).toEqual([
      'GET /account/features/spaces-beta',
      'GET /apps/my-app/features/spaces-beta',
      'PATCH /apps/my-app/features/spaces-beta',
    ])
    expect(JSON.parse(requests[2].body ?? 'null')).toEqual({enabled: true})
  })

  it('disable falls back to the app PATCH with {enabled: false} when account 404s and an app is supplied', async () => {
    const {requests} = stubFetch({
      'GET /account/features/spaces-beta': notFoundReply('account feature not found'),
      'GET /apps/my-app/features/spaces-beta': {body: {enabled: true, name: 'spaces-beta'}, status: 200},
      'PATCH /apps/my-app/features/spaces-beta': {body: {enabled: false, name: 'spaces-beta'}, status: 200},
    })

    await sdk().platform.experimentalFeature.disable('spaces-beta', {appIdentity: 'my-app'})

    expect(requests[2].path).toBe('/apps/my-app/features/spaces-beta')
    expect(JSON.parse(requests[2].body ?? 'null')).toEqual({enabled: false})
  })

  it('a PATCH 404 on the resolved account route propagates unchanged, with no fallback PATCH to the app', async () => {
    const {requests} = stubFetch({
      'GET /account/features/spaces-beta': {body: {enabled: true, name: 'spaces-beta'}, status: 200},
      'PATCH /account/features/spaces-beta': notFoundReply('account feature update not found'),
    })

    const error = await sdk().platform.experimentalFeature.disable('spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).not.toBeInstanceOf(ExperimentalFeatureNotFoundError)
    expect(requests.map(r => `${r.method} ${r.path}`)).toEqual([
      'GET /account/features/spaces-beta',
      'PATCH /account/features/spaces-beta',
    ])
  })

  it('empty 200 PATCH returns {scope, feature: undefined} with no readback request', async () => {
    const {requests} = stubFetch({
      'GET /account/features/spaces-beta': {body: {enabled: false, name: 'spaces-beta'}, status: 200},
      'PATCH /account/features/spaces-beta': {status: 200},
    })

    const result = await sdk().platform.experimentalFeature.enable('spaces-beta')

    expect(result).toEqual({feature: undefined, scope: 'account'})
    expect(requests).toHaveLength(2)
    expect(requests.map(r => `${r.method} ${r.path}`)).toEqual([
      'GET /account/features/spaces-beta',
      'PATCH /account/features/spaces-beta',
    ])
  })

  it('204 PATCH returns {scope, feature: undefined} with no readback request', async () => {
    const {requests} = stubFetch({
      'GET /account/features/spaces-beta': notFoundReply('account feature not found'),
      'GET /apps/my-app/features/spaces-beta': {body: {enabled: true, name: 'spaces-beta'}, status: 200},
      'PATCH /apps/my-app/features/spaces-beta': {status: 204},
    })

    const result = await sdk().platform.experimentalFeature.disable('spaces-beta', {appIdentity: 'my-app'})

    expect(result).toEqual({feature: undefined, scope: 'app'})
    expect(requests.map(r => `${r.method} ${r.path}`)).toEqual([
      'GET /account/features/spaces-beta',
      'GET /apps/my-app/features/spaces-beta',
      'PATCH /apps/my-app/features/spaces-beta',
    ])
  })

  it('non-empty PATCH response returns the server feature body as the mutation result', async () => {
    stubFetch({
      'GET /account/features/spaces-beta': {body: {enabled: false, name: 'spaces-beta'}, status: 200},
      'PATCH /account/features/spaces-beta': {body: {description: 'beta', enabled: true, name: 'spaces-beta'}, status: 200},
    })

    const result = await sdk().platform.experimentalFeature.enable('spaces-beta')

    expect(result).toEqual({
      feature: {description: 'beta', enabled: true, name: 'spaces-beta'},
      scope: 'account',
    })
  })
})
