import type {Account, AccountFeature, AppFeature} from '@heroku/types/3.sdk'

import {HerokuApiError} from '@heroku/heroku-fetch'
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest'

import {HerokuSDK} from '../../../core/heroku-sdk.js'
import {experimentalFeatureExtensions} from './index.js'

// Undici routes through a proxy dispatcher (bypassing the global fetch stub) when any of these is set.
const PROXY_VARS = ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'] as const

type Reply = {body?: unknown; status: number}

/**
 * Stub global fetch with a route table keyed by `METHOD path`. Any unmatched request throws, so no test can reach
 * the network and an unexpected call fails loudly. Every request is recorded for assertions.
 */
function stubFetch(routes: Record<string, ((signal: AbortSignal | null | undefined) => Promise<Reply>) | Reply>) {
  const requests: Array<{method: string; path: string}> = []
  const fetchSpy = vi.fn<typeof globalThis.fetch>(async (input, init) => {
    const request = input instanceof Request ? input : new Request(String(input), init)
    const url = new URL(request.url)
    const {method} = request
    const path = url.pathname
    requests.push({method, path})

    const route = routes[`${method} ${path}`]
    if (!route) throw new Error(`Unexpected request in offline test: ${method} ${path}`)
    const reply = typeof route === 'function' ? await route(request.signal) : route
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

function sdk() {
  return new HerokuSDK({
    clientOptions: {token: 'abc'},
    extensions: [experimentalFeatureExtensions],
  })
}

function notFoundReply(message: string): Reply {
  return {body: {id: 'not_found', message, resource: 'feature'}, status: 404}
}

function serverErrorReply(): Reply {
  return {body: {id: 'server_error', message: 'boom'}, status: 500}
}

const account = {email: 'dev@example.com', id: 'acct-1', name: 'Dev'} as Account

const featureFixtures = {
  alpha: {
    description: 'alpha', enabled: true, name: 'alpha-feature', state: 'beta',
  } as AccountFeature,
  general: {
    description: 'gen', enabled: true, name: 'bravo-general', state: 'general',
  } as AccountFeature,
  zulu: {
    description: 'zulu', enabled: false, name: 'zulu-feature', state: 'beta',
  } as AccountFeature,
}

const appFeatureFixtures = {
  appAlpha: {
    description: 'app alpha', enabled: true, name: 'app-alpha', state: 'beta',
  } as AppFeature,
  appBeta: {
    description: 'app beta', enabled: false, name: 'app-beta', state: 'beta',
  } as AppFeature,
  appGeneral: {
    description: 'app gen', enabled: true, name: 'app-general', state: 'general',
  } as AppFeature,
}

/** Routes for a successful default read: account, account features (API order: zulu, general, alpha). */
function baseRoutes() {
  return {
    'GET /account': {body: account, status: 200},
    'GET /account/features': {
      body: [featureFixtures.zulu, featureFixtures.general, featureFixtures.alpha],
      status: 200,
    },
  }
}

function describeRequests(requests: Array<{method: string; path: string}>) {
  return requests.map(r => `${r.method} ${r.path}`)
}

describe('experimentalFeature.list (offline, routes and request counts asserted)', () => {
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

  it('default with no app issues the account and account-feature GETs only, and returns no appFeatures key', async () => {
    const {requests} = stubFetch(baseRoutes())

    const result = await sdk().platform.experimentalFeature.list()

    expect(describeRequests(requests)).toEqual(['GET /account', 'GET /account/features'])
    expect(result).toEqual({
      currentUser: account,
      userFeatures: [featureFixtures.alpha, featureFixtures.zulu],
    })
    expect(Object.keys(result)).not.toContain('appFeatures')
    expect(Object.keys(result)).not.toContain('delinquency')
  })

  it('default excludes general features and sorts user features alphabetically by name', async () => {
    stubFetch(baseRoutes())

    const result = await sdk().platform.experimentalFeature.list()

    expect(result.userFeatures.map(f => f.name)).toEqual(['alpha-feature', 'zulu-feature'])
    expect(result.userFeatures.some(f => f.state === 'general')).toBe(false)
  })

  it('default sorts a feature with a missing name first without throwing', async () => {
    const nameless = {description: 'nameless', enabled: true, state: 'beta'} as unknown as AccountFeature
    stubFetch({
      'GET /account': {body: account, status: 200},
      'GET /account/features': {
        body: [featureFixtures.zulu, nameless, featureFixtures.alpha],
        status: 200,
      },
    })

    const result = await sdk().platform.experimentalFeature.list()

    expect(result.userFeatures).toEqual([nameless, featureFixtures.alpha, featureFixtures.zulu])
  })

  it('default sorts names with locale-pinned comparison, independent of the runtime locale', async () => {
    const upper = {
      description: 'upper', enabled: true, name: 'Zebra', state: 'beta',
    } as AccountFeature
    const lower = {
      description: 'lower', enabled: true, name: 'apple', state: 'beta',
    } as AccountFeature
    const accented = {
      description: 'accented', enabled: true, name: 'élan', state: 'beta',
    } as AccountFeature
    const plain = {
      description: 'plain', enabled: true, name: 'eager', state: 'beta',
    } as AccountFeature
    const spy = vi.spyOn(String.prototype, 'localeCompare')
    stubFetch({
      'GET /account': {body: account, status: 200},
      'GET /account/features': {body: [upper, accented, lower, plain], status: 200},
    })

    try {
      const result = await sdk().platform.experimentalFeature.list()

      expect(result.userFeatures.map(f => f.name)).toEqual(['apple', 'eager', 'élan', 'Zebra'])
      expect(spy.mock.calls.length).toBeGreaterThan(0)
      for (const call of spy.mock.calls) {
        expect(call[1]).toBe('en')
      }
    } finally {
      spy.mockRestore()
    }
  })

  it('default with an app also issues the app-feature GET and returns filtered, sorted appFeatures', async () => {
    const {requests} = stubFetch({
      ...baseRoutes(),
      'GET /apps/my-app/features': {
        body: [appFeatureFixtures.appGeneral, appFeatureFixtures.appBeta, appFeatureFixtures.appAlpha],
        status: 200,
      },
    })

    const result = await sdk().platform.experimentalFeature.list({appIdentity: 'my-app'})

    expect(requests).toHaveLength(3)
    expect(describeRequests(requests).sort()).toEqual([
      'GET /account',
      'GET /account/features',
      'GET /apps/my-app/features',
    ])
    expect(result.appFeatures).toEqual([appFeatureFixtures.appAlpha, appFeatureFixtures.appBeta])
  })

  it('raw keeps general features and API order, with the same envelope and no extra requests', async () => {
    const {requests} = stubFetch(baseRoutes())

    const result = await sdk().platform.experimentalFeature.list({raw: true})

    expect(result).toEqual({
      currentUser: account,
      userFeatures: [featureFixtures.zulu, featureFixtures.general, featureFixtures.alpha],
    })
    expect(Object.keys(result)).not.toContain('appFeatures')
    expect(requests).toHaveLength(2)
  })

  it('raw issues the same request count as the default read', async () => {
    const defaultRun = stubFetch(baseRoutes())
    await sdk().platform.experimentalFeature.list()
    const defaultCount = defaultRun.requests.length
    vi.unstubAllGlobals()

    const rawRun = stubFetch(baseRoutes())
    await sdk().platform.experimentalFeature.list({raw: true})

    expect(rawRun.requests).toHaveLength(defaultCount)
    expect(describeRequests(rawRun.requests)).toEqual(describeRequests(defaultRun.requests))
  })

  it('raw with an app returns the app features in API order, including general ones', async () => {
    const {requests} = stubFetch({
      ...baseRoutes(),
      'GET /apps/my-app/features': {
        body: [appFeatureFixtures.appGeneral, appFeatureFixtures.appBeta, appFeatureFixtures.appAlpha],
        status: 200,
      },
    })

    const result = await sdk().platform.experimentalFeature.list({appIdentity: 'my-app', raw: true})

    expect(requests).toHaveLength(3)
    expect(result.appFeatures).toEqual([
      appFeatureFixtures.appGeneral,
      appFeatureFixtures.appBeta,
      appFeatureFixtures.appAlpha,
    ])
  })

  it('includeDelinquency reads the account exactly once and returns delinquency beside the list fields', async () => {
    // eslint-disable-next-line camelcase -- platform delinquency wire format
    const delinquency = {scheduled_deletion_time: null, scheduled_suspension_time: '2026-02-01T00:00:00.000Z'}
    const {requests} = stubFetch({
      ...baseRoutes(),
      'GET /account/delinquency': {body: delinquency, status: 200},
    })

    const result = await sdk().platform.experimentalFeature.list({includeDelinquency: true})

    expect(requests.filter(r => r.path === '/account')).toHaveLength(1)
    expect(describeRequests(requests).sort()).toEqual([
      'GET /account',
      'GET /account/delinquency',
      'GET /account/features',
    ])
    expect(result.delinquency).toEqual(delinquency)
    expect(result.currentUser).toEqual(account)
    expect(result.userFeatures).toEqual([featureFixtures.alpha, featureFixtures.zulu])
  })

  it('includeDelinquency soft-fails a delinquency 500 to null and still returns the list', async () => {
    stubFetch({
      ...baseRoutes(),
      'GET /account/delinquency': serverErrorReply(),
    })

    const result = await sdk().platform.experimentalFeature.list({includeDelinquency: true})

    expect(result.delinquency).toBeNull()
    expect(result.currentUser).toEqual(account)
    expect(result.userFeatures).toEqual([featureFixtures.alpha, featureFixtures.zulu])
  })

  it('includeDelinquency soft-fails a delinquency 404 to null and still returns the list', async () => {
    stubFetch({
      ...baseRoutes(),
      'GET /account/delinquency': notFoundReply('delinquency not found'),
    })

    const result = await sdk().platform.experimentalFeature.list({includeDelinquency: true})

    expect(result.delinquency).toBeNull()
    expect(result.userFeatures).toHaveLength(2)
  })

  it('an account hard failure rejects the list with the account error', async () => {
    stubFetch({
      'GET /account': serverErrorReply(),
      'GET /account/delinquency': {body: null, status: 200},
      'GET /account/features': {body: [featureFixtures.alpha], status: 200},
    })

    const error = await sdk().platform.experimentalFeature.list({includeDelinquency: true})
      .catch((error_: unknown) => error_)

    expect(error).toBeInstanceOf(HerokuApiError)
  })

  it('includeDelinquency false issues no delinquency request and returns no delinquency key', async () => {
    const {requests} = stubFetch(baseRoutes())

    const result = await sdk().platform.experimentalFeature.list({includeDelinquency: false})

    expect(describeRequests(requests)).not.toContain('GET /account/delinquency')
    expect(Object.keys(result)).not.toContain('delinquency')
  })

  it('rejects before any request when the already-aborted signal is supplied', async () => {
    const {fetchSpy} = stubFetch(baseRoutes())
    const controller = new AbortController()
    controller.abort()

    await expect(sdk().platform.experimentalFeature.list({signal: controller.signal}))
      .rejects.toBe(controller.signal.reason)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('an abort during the delinquency lookup rejects with the signal reason and is not swallowed as a soft-fail', async () => {
    const controller = new AbortController()
    const reason = new Error('operator cancelled')
    stubFetch({
      ...baseRoutes(),
      async 'GET /account/delinquency'() {
        controller.abort(reason)
        controller.signal.throwIfAborted()
        return {body: null, status: 200}
      },
    })

    const error = await sdk().platform.experimentalFeature.list({includeDelinquency: true, signal: controller.signal})
      .catch((error_: unknown) => error_)

    expect(error).toBe(reason)
  })

  it('empty feature arrays return empty lists and leave the fixtures unmodified', async () => {
    const emptyUser: AccountFeature[] = []
    const emptyApp: AppFeature[] = []
    stubFetch({
      'GET /account': {body: account, status: 200},
      'GET /account/features': {body: emptyUser, status: 200},
      'GET /apps/my-app/features': {body: emptyApp, status: 200},
    })

    const result = await sdk().platform.experimentalFeature.list({appIdentity: 'my-app'})

    expect(result).toEqual({appFeatures: [], currentUser: account, userFeatures: []})
    expect(emptyUser).toEqual([])
    expect(emptyApp).toEqual([])
  })

  it('does not mutate the API array when sorting or filtering the default result', async () => {
    const userFeatures = [featureFixtures.zulu, featureFixtures.general, featureFixtures.alpha]
    const snapshot = [...userFeatures]
    stubFetch({
      'GET /account': {body: account, status: 200},
      'GET /account/features': {body: userFeatures, status: 200},
    })

    await sdk().platform.experimentalFeature.list()

    expect(userFeatures).toEqual(snapshot)
    expect(userFeatures[0]).toBe(featureFixtures.zulu)
  })
})
