import type {AccountFeature, AppFeature} from '@heroku/types/3.sdk'

import {HerokuApiError, NotFoundError} from '@heroku/heroku-fetch'
import {
  describe, expect, it, type Mock, vi,
} from 'vitest'

import type {FeatureMutatorCtx, FeatureMutatorPlatform} from './types.js'

import {disableExperimentalFeature} from './disable.js'
import {enableExperimentalFeature} from './enable.js'
import {ExperimentalFeatureNotFoundError} from './errors.js'

type AccountInfo = FeatureMutatorPlatform['accountFeature']['info']
type AccountUpdate = FeatureMutatorPlatform['accountFeature']['update']
type AppInfo = FeatureMutatorPlatform['appFeature']['info']
type AppUpdate = FeatureMutatorPlatform['appFeature']['update']

type Stubs = {
  accountInfo?: Mock<AccountInfo>
  accountUpdate?: Mock<AccountUpdate>
  appInfo?: Mock<AppInfo>
  appUpdate?: Mock<AppUpdate>
  operationSignal?: AbortSignal
}

const accountFeature = {enabled: false, name: 'spaces-beta'} as AccountFeature
const appFeature = {enabled: false, name: 'spaces-beta'} as AppFeature

function notFound(message: string): NotFoundError {
  return new NotFoundError(new Response(null, {status: 404}), {id: 'not_found', message, resource: 'feature'})
}

function notFoundReject<T>(message: string): Promise<T> {
  return Promise.reject(notFound(message))
}

/** Typed platform with explicit stubs. Unstubbed routes reject so an unexpected call fails loudly. */
function buildCtx(stubs: Stubs = {}) {
  const accountInfo = stubs.accountInfo ?? vi.fn<AccountInfo>(async () => notFoundReject('account feature not found'))
  const accountUpdate = stubs.accountUpdate ?? vi.fn<AccountUpdate>(async () => accountFeature)
  const appInfo = stubs.appInfo ?? vi.fn<AppInfo>(async () => notFoundReject('app feature not found'))
  const appUpdate = stubs.appUpdate ?? vi.fn<AppUpdate>(async () => appFeature)
  const withOptions = vi.fn<FeatureMutatorPlatform['withOptions']>()

  // The signal bound onto the client that issued each PATCH, recorded at call time. Undefined means the PATCH ran
  // on an unbound client.
  let accountUpdateSignal: AbortSignal | undefined
  let appUpdateSignal: AbortSignal | undefined

  const build = (boundSignal?: AbortSignal): FeatureMutatorPlatform => {
    const client: FeatureMutatorPlatform = {
      accountFeature: {
        info: accountInfo,
        update(...args) {
          accountUpdateSignal = boundSignal
          return accountUpdate(...args)
        },
      },
      appFeature: {
        info: appInfo,
        update(...args) {
          appUpdateSignal = boundSignal
          return appUpdate(...args)
        },
      },
      withHeaders: () => client,
      withOptions(options) {
        withOptions(options)
        return build(options.signal)
      },
    }
    return client
  }

  const platform = build()
  const ctx: FeatureMutatorCtx = {operationSignal: stubs.operationSignal, platform}
  return {
    accountInfo,
    accountUpdate,
    accountUpdateSignal: () => accountUpdateSignal,
    appInfo,
    appUpdate,
    appUpdateSignal: () => appUpdateSignal,
    ctx,
    withOptions,
  }
}

describe('setFeatureEnabled via enable/disable (shared behavior)', () => {
  it('enable PATCHes the account route with {enabled: true} on an account hit and never reads the app', async () => {
    const accountInfo = vi.fn<AccountInfo>(async () => accountFeature)
    const accountUpdate = vi.fn<AccountUpdate>(async () => accountFeature)
    const appInfo = vi.fn<AppInfo>()
    const appUpdate = vi.fn<AppUpdate>()
    const {ctx} = buildCtx({
      accountInfo, accountUpdate, appInfo, appUpdate,
    })

    await enableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})

    expect(accountUpdate).toHaveBeenCalledExactlyOnceWith('spaces-beta', {enabled: true})
    expect(appInfo).not.toHaveBeenCalled()
    expect(appUpdate).not.toHaveBeenCalled()
  })

  it('a PATCH 404 on the resolved account route propagates unchanged and never falls back to the app PATCH', async () => {
    const patchError = notFound('account feature update not found')
    const accountUpdate = vi.fn<AccountUpdate>(async () => {
      throw patchError;
    })
    const appUpdate = vi.fn<AppUpdate>()
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => accountFeature),
      accountUpdate,
      appUpdate,
    })

    const error = await disableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBe(patchError)
    expect(error).not.toBeInstanceOf(ExperimentalFeatureNotFoundError)
    expect(accountUpdate).toHaveBeenCalledOnce()
    expect(appUpdate).not.toHaveBeenCalled()
  })

  it('a PATCH 404 on the resolved app route propagates unchanged and never converts to not-found', async () => {
    const patchError = notFound('app feature update not found')
    const appUpdate = vi.fn<AppUpdate>(async () => {
      throw patchError;
    })
    const accountUpdate = vi.fn<AccountUpdate>()
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => notFoundReject('account feature not found')),
      accountUpdate,
      appInfo: vi.fn<AppInfo>(async () => appFeature),
      appUpdate,
    })

    const error = await enableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBe(patchError)
    expect(error).not.toBeInstanceOf(ExperimentalFeatureNotFoundError)
    expect(appUpdate).toHaveBeenCalledExactlyOnceWith('my-app', 'spaces-beta', {enabled: true})
    expect(accountUpdate).not.toHaveBeenCalled()
  })

  it('a non-404 lookup error propagates unchanged with no PATCH', async () => {
    const boom = new HerokuApiError('boom', 500, new Response(null, {status: 500}), {id: 'server_error', message: 'boom'})
    const accountUpdate = vi.fn<AccountUpdate>()
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => {
        throw boom;
      }),
      accountUpdate,
    })

    const error = await disableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBe(boom)
    expect(error).not.toBeInstanceOf(ExperimentalFeatureNotFoundError)
    expect(accountUpdate).not.toHaveBeenCalled()
  })

  it('binds the combined signal onto the client used for the PATCH', async () => {
    const controller = new AbortController()
    const {accountUpdateSignal, ctx, withOptions} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => accountFeature),
    })

    await enableExperimentalFeature(ctx, 'spaces-beta', {signal: controller.signal})

    expect(withOptions).toHaveBeenCalledWith({signal: controller.signal})
    expect(accountUpdateSignal()).toBe(controller.signal)
  })

  it('binds the combined signal onto the app client used for the app PATCH', async () => {
    const controller = new AbortController()
    const {appUpdateSignal, ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => notFoundReject('account feature not found')),
      appInfo: vi.fn<AppInfo>(async () => appFeature),
    })

    await enableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app', signal: controller.signal})

    expect(appUpdateSignal()).toBe(controller.signal)
  })

  it('rejects with the signal reason when already aborted, before any request', async () => {
    const controller = new AbortController()
    controller.abort()
    const accountInfo = vi.fn<AccountInfo>()
    const accountUpdate = vi.fn<AccountUpdate>()
    const {ctx} = buildCtx({accountInfo, accountUpdate})

    await expect(enableExperimentalFeature(ctx, 'spaces-beta', {signal: controller.signal}))
      .rejects.toBe(controller.signal.reason)
    expect(accountInfo).not.toHaveBeenCalled()
    expect(accountUpdate).not.toHaveBeenCalled()
  })

  it('rejects with the operation signal reason when the context signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const accountUpdate = vi.fn<AccountUpdate>()
    const {ctx} = buildCtx({accountUpdate, operationSignal: controller.signal})

    await expect(disableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})).rejects.toBe(controller.signal.reason)
    expect(accountUpdate).not.toHaveBeenCalled()
  })

  it('aborting during the account lookup prevents the PATCH', async () => {
    const controller = new AbortController()
    const accountUpdate = vi.fn<AccountUpdate>()
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => {
        controller.abort()
        return accountFeature
      }),
      accountUpdate,
    })

    await expect(enableExperimentalFeature(ctx, 'spaces-beta', {signal: controller.signal}))
      .rejects.toBe(controller.signal.reason)
    expect(accountUpdate).not.toHaveBeenCalled()
  })
})

describe('beforeMutation ordering and cancellation', () => {
  it('awaits beforeMutation with the resolved account scope and feature before the PATCH', async () => {
    const calls: string[] = []
    const accountUpdate = vi.fn<AccountUpdate>(async () => {
      calls.push('patch')
      return accountFeature
    })
    const beforeMutation = vi.fn<(resolved: {scope: 'account' | 'app'}) => void>(() => {
      calls.push('before')
    })
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => accountFeature),
      accountUpdate,
    })

    await enableExperimentalFeature(ctx, 'spaces-beta', {beforeMutation})

    expect(beforeMutation).toHaveBeenCalledExactlyOnceWith({feature: accountFeature, scope: 'account'})
    expect(calls).toEqual(['before', 'patch'])
    expect(accountUpdate).toHaveBeenCalledExactlyOnceWith('spaces-beta', {enabled: true})
  })

  it('awaits an async beforeMutation with the resolved app scope before the app PATCH', async () => {
    const calls: string[] = []
    const accountInfo = vi.fn<AccountInfo>(async () => notFoundReject('account feature not found'))
    const appUpdate = vi.fn<AppUpdate>(async () => {
      calls.push('patch')
      return appFeature
    })
    const beforeMutation = vi.fn<(resolved: {scope: 'account' | 'app'}) => Promise<void>>(async () => {
      await Promise.resolve()
      calls.push('before')
    })
    const {ctx} = buildCtx({
      accountInfo,
      appInfo: vi.fn<AppInfo>(async () => appFeature),
      appUpdate,
    })

    await disableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app', beforeMutation})

    expect(beforeMutation).toHaveBeenCalledExactlyOnceWith({feature: appFeature, scope: 'app'})
    expect(calls).toEqual(['before', 'patch'])
    expect(appUpdate).toHaveBeenCalledExactlyOnceWith('my-app', 'spaces-beta', {enabled: false})
  })

  it('a rejecting beforeMutation prevents the PATCH and its rejection propagates', async () => {
    const prepError = new Error('prepare failed')
    const accountUpdate = vi.fn<AccountUpdate>()
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => accountFeature),
      accountUpdate,
    })

    await expect(enableExperimentalFeature(ctx, 'spaces-beta', {
      async beforeMutation() {
        throw prepError;
      },
    })).rejects.toBe(prepError)
    expect(accountUpdate).not.toHaveBeenCalled()
  })

  it('an abort during beforeMutation prevents the PATCH', async () => {
    const controller = new AbortController()
    const accountUpdate = vi.fn<AccountUpdate>()
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => accountFeature),
      accountUpdate,
    })

    // The reason only exists once abort() runs inside the hook, so capture it there.
    let abortReason: unknown
    const error = await disableExperimentalFeature(ctx, 'spaces-beta', {
      async beforeMutation() {
        controller.abort()
        abortReason = controller.signal.reason
        await Promise.resolve()
      },
      signal: controller.signal,
    }).catch((error_: unknown) => error_)

    expect(error).toBe(abortReason)
    expect(accountUpdate).not.toHaveBeenCalled()
  })

  it('an already-aborted signal rejects before beforeMutation runs and before any request', async () => {
    const controller = new AbortController()
    controller.abort()
    const beforeMutation = vi.fn<(resolved: {scope: 'account' | 'app'}) => void>()
    const accountInfo = vi.fn<AccountInfo>()
    const accountUpdate = vi.fn<AccountUpdate>()
    const {ctx} = buildCtx({accountInfo, accountUpdate})

    await expect(enableExperimentalFeature(ctx, 'spaces-beta', {beforeMutation, signal: controller.signal}))
      .rejects.toBe(controller.signal.reason)
    expect(beforeMutation).not.toHaveBeenCalled()
    expect(accountInfo).not.toHaveBeenCalled()
    expect(accountUpdate).not.toHaveBeenCalled()
  })
})

describe('feature identity guard before any platform call', () => {
  it.each(['', '   ', '.', '..'])('enable(%j) rejects before any platform call', async feature => {
    const accountInfo = vi.fn<AccountInfo>()
    const accountUpdate = vi.fn<AccountUpdate>()
    const appInfo = vi.fn<AppInfo>()
    const appUpdate = vi.fn<AppUpdate>()
    const withOptions = vi.fn<FeatureMutatorPlatform['withOptions']>()
    const {ctx} = buildCtx({
      accountInfo, accountUpdate, appInfo, appUpdate,
    })

    await expect(enableExperimentalFeature(ctx, feature)).rejects.toThrow('Feature name must not be empty or dot-only')
    expect(accountInfo).not.toHaveBeenCalled()
    expect(accountUpdate).not.toHaveBeenCalled()
    expect(appInfo).not.toHaveBeenCalled()
    expect(appUpdate).not.toHaveBeenCalled()
    expect(withOptions).not.toHaveBeenCalled()
  })

  it.each(['', '   ', '.', '..'])('disable(%j, app) rejects without reading or patching the app', async feature => {
    const accountInfo = vi.fn<AccountInfo>()
    const accountUpdate = vi.fn<AccountUpdate>()
    const appInfo = vi.fn<AppInfo>()
    const appUpdate = vi.fn<AppUpdate>()
    const {ctx} = buildCtx({
      accountInfo, accountUpdate, appInfo, appUpdate,
    })

    await expect(disableExperimentalFeature(ctx, feature, {appIdentity: 'my-app'})).rejects.toThrow('Feature name must not be empty or dot-only')
    expect(accountInfo).not.toHaveBeenCalled()
    expect(accountUpdate).not.toHaveBeenCalled()
    expect(appInfo).not.toHaveBeenCalled()
    expect(appUpdate).not.toHaveBeenCalled()
  })

  it('an empty or dot-only app identity never reaches the app PATCH', async () => {
    const accountInfo = vi.fn<AccountInfo>(async () => notFoundReject('account feature not found'))
    const appInfo = vi.fn<AppInfo>()
    const appUpdate = vi.fn<AppUpdate>()
    const {ctx} = buildCtx({accountInfo, appInfo, appUpdate})

    await expect(enableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: '..'})).rejects.toThrow('App identity must not be empty or dot-only')
    expect(appInfo).not.toHaveBeenCalled()
    expect(appUpdate).not.toHaveBeenCalled()
  })
})

