import type {AccountFeature, AppFeature} from '@heroku/types/3.sdk'

import {NotFoundError} from '@heroku/heroku-fetch'
import {
  describe, expect, it, type Mock, vi,
} from 'vitest'

import type {FeatureMutatorCtx, FeatureMutatorPlatform} from './types.js'

import {disableExperimentalFeature} from './disable.js'
import {ExperimentalFeatureNotFoundError} from './errors.js'

type AccountInfo = FeatureMutatorPlatform['accountFeature']['info']
type AccountUpdate = FeatureMutatorPlatform['accountFeature']['update']
type AppInfo = FeatureMutatorPlatform['appFeature']['info']
type AppUpdate = FeatureMutatorPlatform['appFeature']['update']

const accountFeature = {enabled: false, name: 'spaces-beta'} as AccountFeature
const appFeature = {enabled: false, name: 'spaces-beta'} as AppFeature

function notFound(message: string): NotFoundError {
  return new NotFoundError(new Response(null, {status: 404}), {id: 'not_found', message, resource: 'feature'})
}

function buildCtx(stubs: {
  accountInfo: Mock<AccountInfo>
  accountUpdate: Mock<AccountUpdate>
  appInfo: Mock<AppInfo>
  appUpdate: Mock<AppUpdate>
}): FeatureMutatorCtx {
  const client: FeatureMutatorPlatform = {
    accountFeature: {info: stubs.accountInfo, update: stubs.accountUpdate},
    appFeature: {info: stubs.appInfo, update: stubs.appUpdate},
    withHeaders: () => client,
    withOptions: () => client,
  }
  // Feature-route stub only: these tests never reach the includeAccount read, so the account routes are absent.
  return {platform: client as unknown as FeatureMutatorCtx['platform']}
}

describe('disableExperimentalFeature', () => {
  it('PATCHes the account route with {enabled: false} on an account hit', async () => {
    const accountInfo = vi.fn<AccountInfo>(async () => ({enabled: true, name: 'spaces-beta'} as AccountFeature))
    const accountUpdate = vi.fn<AccountUpdate>(async () => accountFeature)
    const appUpdate = vi.fn<AppUpdate>()
    const ctx = buildCtx({
      accountInfo, accountUpdate, appInfo: vi.fn<AppInfo>(), appUpdate,
    })

    await expect(disableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})).resolves.toEqual({
      feature: accountFeature,
      scope: 'account',
    })
    expect(accountInfo).toHaveBeenCalledExactlyOnceWith('spaces-beta')
    expect(accountUpdate).toHaveBeenCalledExactlyOnceWith('spaces-beta', {enabled: false})
    expect(appUpdate).not.toHaveBeenCalled()
  })

  it('falls back to the app PATCH with {enabled: false} when the account lookup 404s and an app is supplied', async () => {
    const accountInfo = vi.fn<AccountInfo>(async () => {
      throw notFound('account feature not found');
    })
    const appInfo = vi.fn<AppInfo>(async () => ({enabled: true, name: 'spaces-beta'} as AppFeature))
    const accountUpdate = vi.fn<AccountUpdate>()
    const appUpdate = vi.fn<AppUpdate>(async () => appFeature)
    const ctx = buildCtx({
      accountInfo, accountUpdate, appInfo, appUpdate,
    })

    await expect(disableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})).resolves.toEqual({
      feature: appFeature,
      scope: 'app',
    })
    expect(appInfo).toHaveBeenCalledExactlyOnceWith('my-app', 'spaces-beta')
    expect(appUpdate).toHaveBeenCalledExactlyOnceWith('my-app', 'spaces-beta', {enabled: false})
    expect(accountUpdate).not.toHaveBeenCalled()
  })

  it('throws ExperimentalFeatureNotFoundError and sends no PATCH when the account 404s with no app', async () => {
    const accountUpdate = vi.fn<AccountUpdate>()
    const appUpdate = vi.fn<AppUpdate>()
    const ctx = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => {
        throw notFound('account feature not found');
      }),
      accountUpdate,
      appInfo: vi.fn<AppInfo>(),
      appUpdate,
    })

    await expect(disableExperimentalFeature(ctx, 'spaces-beta')).rejects.toBeInstanceOf(ExperimentalFeatureNotFoundError)
    expect(accountUpdate).not.toHaveBeenCalled()
    expect(appUpdate).not.toHaveBeenCalled()
  })

  it('throws ExperimentalFeatureNotFoundError and sends no PATCH when both the account and app lookups 404', async () => {
    const accountUpdate = vi.fn<AccountUpdate>()
    const appUpdate = vi.fn<AppUpdate>()
    const ctx = buildCtx({
      accountInfo: vi.fn<AccountInfo>(async () => {
        throw notFound('account feature not found');
      }),
      accountUpdate,
      appInfo: vi.fn<AppInfo>(async () => {
        throw notFound('app feature not found');
      }),
      appUpdate,
    })

    const error = await disableExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'}).catch((error_: unknown) => error_)

    expect(error).toBeInstanceOf(ExperimentalFeatureNotFoundError)
    expect(accountUpdate).not.toHaveBeenCalled()
    expect(appUpdate).not.toHaveBeenCalled()
  })
})
