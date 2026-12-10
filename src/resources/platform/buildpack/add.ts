import type {BuildpackInstallation} from '@heroku/types/3.sdk'

import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {AddBuildpackOptions} from './types.js'

import {
  assertBuildpackInput, assertNotDuplicate, assertRetainedUsableUrls, assertValidIndex, configuredPlatform, getConfiguredInstallations,
  updateInstallations, validateInsertionIndex,
} from './internal.js'

export async function addBuildpack(
  ctx: Pick<ResourceCtx, 'operationSignal' | 'platform'>,
  appIdentity: string,
  options: AddBuildpackOptions,
): Promise<BuildpackInstallation[]> {
  assertBuildpackInput(options.buildpack)
  if (options.index !== undefined) assertValidIndex(options.index)
  const platform = configuredPlatform(ctx, options.signal)
  const installations = await getConfiguredInstallations(platform, appIdentity, options.installations)
  const index = options.index === undefined ? installations.length : validateInsertionIndex(options.index, installations.length)
  assertRetainedUsableUrls(installations)
  assertNotDuplicate(installations, options.buildpack, options.originalBuildpack, {resolvedIdentity: options.resolvedIdentity})

  installations.splice(index, 0, {buildpack: {url: options.buildpack}, ordinal: index})
  return updateInstallations(platform, appIdentity, installations)
}
