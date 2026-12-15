import type {AccountFeature, AppFeature} from '@heroku/types/3.sdk'

import {HerokuApiError, NotFoundError} from '@heroku/heroku-fetch'
import {
  describe, expect, it, type Mock, vi,
} from 'vitest'

import type {FeatureResolverCtx, FeatureResolverPlatform} from './types.js'

import {ExperimentalFeatureNotFoundError} from './errors.js'
import {resolveExperimentalFeature} from './resolve.js'

type AccountInfo = FeatureResolverPlatform['accountFeature']['info']
type AppInfo = FeatureResolverPlatform['appFeature']['info']

/**
 * A platform whose `withOptions` binds the signal it receives onto a derived client. When `inFlight`
 * is set, that derived client's `accountFeature.info` stays pending until the bound signal aborts,
 * then rejects with the signal's reason. `started` counts account GETs that have begun on a bound
 * client, so a test can abort only once the GET is genuinely in flight.
 */
function fakePlatform(stubs: {accountInfo?: Mock<AccountInfo>; appInfo?: Mock<AppInfo>}, inFlight = false) {
  const boundSignals: AbortSignal[] = []
  const started = {count: 0}
  const appInfo = stubs.appInfo ?? vi.fn<AppInfo>(async () => notFoundReject('app feature not found'))
  const accountInfo = stubs.accountInfo ?? vi.fn<AccountInfo>(async () => notFoundReject('account feature not found'))

  const withOptions = vi.fn<FeatureResolverPlatform['withOptions']>()
  const build = (signal?: AbortSignal): FeatureResolverPlatform => {
    const client: FeatureResolverPlatform = {
      accountFeature: {
        info: inFlight && signal
          ? () => {
            started.count++
            return pendingUntilAborted(signal)
          }
          : accountInfo,
      },
      appFeature: {info: appInfo},
      withHeaders: () => client,
      withOptions(options: {signal?: AbortSignal}) {
        withOptions(options)
        if (options.signal) boundSignals.push(options.signal)
        return build(options.signal)
      },
    }
    return client
  }

  const platform = build()
  return {
    accountInfo, appInfo, boundSignals, platform, started, withOptions,
  }
}

function pendingUntilAborted(signal: AbortSignal): Promise<AccountFeature> {
  return new Promise<AccountFeature>((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), {once: true})
  })
}

function buildCtx(stubs: {
  accountInfo?: Mock<AccountInfo>
  appInfo?: Mock<AppInfo>
  operationSignal?: AbortSignal
} = {}) {
  const fake = fakePlatform(stubs)
  const ctx: FeatureResolverCtx = {operationSignal: stubs.operationSignal, platform: fake.platform}
  return {ctx, ...fake}
}

function notFound(message: string, resource = 'feature'): NotFoundError {
  return new NotFoundError(new Response(null, {status: 404}), {id: 'not_found', message, resource})
}

function notFoundReject(message: string): Promise<never> {
  return Promise.reject(notFound(message))
}

function serverError(): HerokuApiError {
  return new HerokuApiError('boom', 500, new Response(null, {status: 500}), {id: 'server_error', message: 'boom'})
}

const accountFeature = {enabled: true, name: 'spaces-beta'} as AccountFeature
const appFeature = {enabled: false, name: 'spaces-beta'} as AppFeature

describe('resolveExperimentalFeature', () => {
  it('returns the account feature on an account hit and does not read the app', async () => {
    const accountInfo = vi.fn<AccountInfo>(async () => accountFeature)
    const appInfo = vi.fn<AppInfo>()
    const {ctx} = buildCtx({accountInfo, appInfo})

    await expect(resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})).resolves.toEqual({
      feature: accountFeature,
      scope: 'account',
    })
    expect(accountInfo).toHaveBeenCalledExactlyOnceWith('spaces-beta')
    expect(appInfo).not.toHaveBeenCalled()
  })

  it('falls back to the app feature when the account read 404s and an app is supplied', async () => {
    const accountInfo = vi.fn<AccountInfo>(async () => notFoundReject('account feature not found'))
    const appInfo = vi.fn<AppInfo>(async () => appFeature)
    const {ctx} = buildCtx({accountInfo, appInfo})

    await expect(resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})).resolves.toEqual({
      feature: appFeature,
      scope: 'app',
    })
    expect(accountInfo).toHaveBeenCalledExactlyOnceWith('spaces-beta')
    expect(appInfo).toHaveBeenCalledExactlyOnceWith('my-app', 'spaces-beta')
  })

  it('throws ExperimentalFeatureNotFoundError on an account 404 with no app, without reading an app', async () => {
    const accountError = notFound('account feature not found')
    const accountInfo = vi.fn<AccountInfo>(async () => {
      throw accountError;
    })
    const appInfo = vi.fn<AppInfo>()
    const {ctx} = buildCtx({accountInfo, appInfo})

    const error = await resolveExperimentalFeature(ctx, 'spaces-beta').catch((error_: unknown) => error_)

    expect(error).toBeInstanceOf(ExperimentalFeatureNotFoundError)
    if (!(error instanceof ExperimentalFeatureNotFoundError)) throw new TypeError('expected ExperimentalFeatureNotFoundError')
    expect(error.message).toBe('account feature not found')
    expect(error.cause).toBe(accountError)
    expect(error.statusCode).toBe(404)
    expect(appInfo).not.toHaveBeenCalled()
  })

  it('keeps the bare 404 without a resource property falling through to ExperimentalFeatureNotFoundError', async () => {
    const bareAppError = {message: 'app feature not found', statusCode: 404}
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => notFoundReject('account feature not found')),
      appInfo: vi.fn<AppInfo>(async () => {
        throw bareAppError;
      }),
    })

    const error = await resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBeInstanceOf(ExperimentalFeatureNotFoundError)
    if (!(error instanceof ExperimentalFeatureNotFoundError)) throw new TypeError('expected ExperimentalFeatureNotFoundError')
    expect(error.cause).toBe(bareAppError)
  })

  it('treats an empty-string app as absent: account 404 throws ExperimentalFeatureNotFoundError with no app GET', async () => {
    const accountError = notFound('account feature not found')
    const accountInfo = vi.fn<AccountInfo>(async () => {
      throw accountError;
    })
    const appInfo = vi.fn<AppInfo>()
    const {ctx} = buildCtx({accountInfo, appInfo})

    const error = await resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: ''}).catch((error_: unknown) => error_)

    expect(error).toBeInstanceOf(ExperimentalFeatureNotFoundError)
    if (!(error instanceof ExperimentalFeatureNotFoundError)) throw new TypeError('expected ExperimentalFeatureNotFoundError')
    expect(error.cause).toBe(accountError)
    expect(appInfo).not.toHaveBeenCalled()
  })

  it('throws ExperimentalFeatureNotFoundError carrying the app 404 cause when both lookups 404', async () => {
    const accountError = notFound('account feature not found')
    const appError = notFound('app feature not found')
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => {
        throw accountError;
      }),
      appInfo: vi.fn<AppInfo>(async () => {
        throw appError;
      }),
    })

    const error = await resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBeInstanceOf(ExperimentalFeatureNotFoundError)
    if (!(error instanceof ExperimentalFeatureNotFoundError)) throw new TypeError('expected ExperimentalFeatureNotFoundError')
    expect(error.message).toBe('app feature not found')
    expect(error.cause).toBe(appError)
  })

  it('rethrows the app 404 unchanged when its resource is app, and never reports it as a missing feature', async () => {
    const appError = notFound('app not found', 'app')
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => notFoundReject('account feature not found')),
      appInfo: vi.fn<AppInfo>(async () => {
        throw appError;
      }),
    })

    const error = await resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBe(appError)
    expect(error).not.toBeInstanceOf(ExperimentalFeatureNotFoundError)
  })

  it('still yields ExperimentalFeatureNotFoundError when the app 404 names resource feature', async () => {
    const appError = notFound('app feature not found', 'feature')
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => notFoundReject('account feature not found')),
      appInfo: vi.fn<AppInfo>(async () => {
        throw appError;
      }),
    })

    const error = await resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBeInstanceOf(ExperimentalFeatureNotFoundError)
    if (!(error instanceof ExperimentalFeatureNotFoundError)) throw new TypeError('expected ExperimentalFeatureNotFoundError')
    expect(error.cause).toBe(appError)
    expect(error.body.resource).toBe('feature')
  })

  it('propagates a non-404 account error unchanged, with no app fallback', async () => {
    const boom = serverError()
    const appInfo = vi.fn<AppInfo>()
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => {
        throw boom;
      }),
      appInfo,
    })

    const error = await resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBe(boom)
    expect(error).not.toBeInstanceOf(ExperimentalFeatureNotFoundError)
    expect(appInfo).not.toHaveBeenCalled()
  })

  it('propagates a non-404 app error unchanged and never converts it to not-found', async () => {
    const boom = serverError()
    const {ctx} = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => notFoundReject('account feature not found')),
      appInfo: vi.fn<AppInfo>(async () => {
        throw boom;
      }),
    })

    const error = await resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBe(boom)
    expect(error).not.toBeInstanceOf(ExperimentalFeatureNotFoundError)
  })

  it('rejects with the signal reason when the signal is already aborted, without calling any route', async () => {
    const controller = new AbortController()
    controller.abort()
    const accountInfo = vi.fn<AccountInfo>()
    const appInfo = vi.fn<AppInfo>()
    const {ctx} = buildCtx({accountInfo, appInfo})

    await expect(resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app', signal: controller.signal}))
      .rejects.toBe(controller.signal.reason)
    expect(accountInfo).not.toHaveBeenCalled()
    expect(appInfo).not.toHaveBeenCalled()
  })

  it('rejects with the operation signal reason when the context signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const accountInfo = vi.fn<AccountInfo>()
    const {ctx} = buildCtx({accountInfo, operationSignal: controller.signal})

    await expect(resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})).rejects.toBe(controller.signal.reason)
    expect(accountInfo).not.toHaveBeenCalled()
  })

  it('aborts the in-flight account GET via the bound signal and never calls the app GET', async () => {
    const controller = new AbortController()
    const appInfo = vi.fn<AppInfo>()
    const fake = fakePlatform({appInfo}, true)
    const ctx: FeatureResolverCtx = {platform: fake.platform}

    const pending = resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app', signal: controller.signal})
    // Abort only once the account GET has started on the bound client, so it is genuinely in flight.
    await vi.waitFor(() => expect(fake.started.count).toBe(1))
    controller.abort()

    await expect(pending).rejects.toBe(controller.signal.reason)
    expect(fake.withOptions).toHaveBeenCalledWith({signal: controller.signal})
    expect(fake.boundSignals).toEqual([controller.signal])
    expect(appInfo).not.toHaveBeenCalled()
  })

  it('does not issue the app GET when aborted after an account 404 and before the fallback', async () => {
    const controller = new AbortController()
    const appInfo = vi.fn<AppInfo>()
    const accountInfo = vi.fn<AccountInfo>(async () => {
      // The account 404 lands, and the caller aborts before the fallback read starts.
      controller.abort()
      throw notFound('account feature not found');
    })
    const {ctx} = buildCtx({accountInfo, appInfo})

    await expect(resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app', signal: controller.signal}))
      .rejects.toBe(controller.signal.reason)
    expect(accountInfo).toHaveBeenCalledOnce()
    expect(appInfo).not.toHaveBeenCalled()
  })

  it('binds the combined signal onto the platform client', async () => {
    const controller = new AbortController()
    const {ctx, withOptions} = buildCtx({accountInfo: vi.fn<AccountInfo>(async () => accountFeature)})

    await resolveExperimentalFeature(ctx, 'spaces-beta', {signal: controller.signal})

    expect(withOptions).toHaveBeenCalledExactlyOnceWith({signal: controller.signal})
  })
})

describe('resolveExperimentalFeature identity guard', () => {
  it.each(['', '   ', '.', '..'])('rejects feature name %j before any platform call', async feature => {
    const accountInfo = vi.fn<AccountInfo>()
    const appInfo = vi.fn<AppInfo>()
    const withOptions = vi.fn<FeatureResolverPlatform['withOptions']>()
    const {ctx} = buildCtx({accountInfo, appInfo})

    await expect(resolveExperimentalFeature(ctx, feature)).rejects.toThrow('Feature name must not be empty or dot-only')
    expect(accountInfo).not.toHaveBeenCalled()
    expect(appInfo).not.toHaveBeenCalled()
    expect(withOptions).not.toHaveBeenCalled()
  })

  it.each(['', '   ', '.', '..'])('rejects feature name %j without reading the app when app is supplied', async feature => {
    const accountInfo = vi.fn<AccountInfo>()
    const appInfo = vi.fn<AppInfo>()
    const {ctx} = buildCtx({accountInfo, appInfo})

    await expect(resolveExperimentalFeature(ctx, feature, {appIdentity: 'my-app'})).rejects.toThrow('Feature name must not be empty or dot-only')
    expect(accountInfo).not.toHaveBeenCalled()
    expect(appInfo).not.toHaveBeenCalled()
  })

  it.each(['   ', '.', '..'])('rejects app identity %j before any platform call', async app => {
    const accountInfo = vi.fn<AccountInfo>()
    const appInfo = vi.fn<AppInfo>()
    const {ctx} = buildCtx({accountInfo, appInfo})

    await expect(resolveExperimentalFeature(ctx, 'spaces-beta', {appIdentity: app})).rejects.toThrow('App identity must not be empty or dot-only')
    expect(accountInfo).not.toHaveBeenCalled()
    expect(appInfo).not.toHaveBeenCalled()
  })
})

