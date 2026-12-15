import type {AccountFeature, AppFeature} from '@heroku/types/3.sdk'

import {NotFoundError} from '@heroku/heroku-fetch'
import {
  describe, expect, it, type Mock, vi,
} from 'vitest'

import type {FeatureResolverPlatform} from './types.js'

import {ExperimentalFeatureNotFoundError} from './errors.js'
import {infoExperimentalFeature} from './info.js'

type AccountInfo = FeatureResolverPlatform['accountFeature']['info']
type AppInfo = FeatureResolverPlatform['appFeature']['info']

// Real route signatures from FeatureResolverPlatform; a stub that drifts fails compile.
function buildCtx(accountInfo: Mock<AccountInfo>, appInfo: Mock<AppInfo> = vi.fn<AppInfo>()) {
  const platform: FeatureResolverPlatform = {
    accountFeature: {info: accountInfo},
    appFeature: {info: appInfo},
    withHeaders: () => platform,
    withOptions: () => platform,
  }
  return {ctx: {platform}, platform}
}

function notFound(message: string): NotFoundError {
  return new NotFoundError(new Response(null, {status: 404}), {id: 'not_found', message, resource: 'feature'})
}

describe('infoExperimentalFeature', () => {
  it('issues exactly one successful feature GET on an account hit', async () => {
    const feature = {enabled: true, name: 'spaces-beta'} as AccountFeature
    const accountInfo = vi.fn<AccountInfo>(async () => feature)
    const appInfo = vi.fn<AppInfo>()
    const {ctx} = buildCtx(accountInfo, appInfo)

    await expect(infoExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})).resolves.toEqual({feature, scope: 'account'})
    expect(accountInfo).toHaveBeenCalledExactlyOnceWith('spaces-beta')
    expect(appInfo).not.toHaveBeenCalled()
  })

  it('issues exactly one successful feature GET on an app fallback, with no second info read', async () => {
    const appFeature = {enabled: false, name: 'spaces-beta'} as AppFeature
    const accountInfo = vi.fn<AccountInfo>(async () => {
      throw notFound('account feature not found');
    })
    const appInfo = vi.fn<AppInfo>(async () => appFeature)
    const {ctx} = buildCtx(accountInfo, appInfo)

    await expect(infoExperimentalFeature(ctx, 'spaces-beta', {appIdentity: 'my-app'})).resolves.toEqual({feature: appFeature, scope: 'app'})
    expect(accountInfo).toHaveBeenCalledOnce()
    expect(appInfo).toHaveBeenCalledOnce()
  })

  it('surfaces ExperimentalFeatureNotFoundError from the shared resolver on a terminal miss', async () => {
    const {ctx} = buildCtx(vi.fn<AccountInfo>(async () => {
      throw notFound('account feature not found');
    }))

    await expect(infoExperimentalFeature(ctx, 'spaces-beta')).rejects.toBeInstanceOf(ExperimentalFeatureNotFoundError)
  })
})
