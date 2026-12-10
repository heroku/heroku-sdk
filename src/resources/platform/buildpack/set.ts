import type {BuildpackInstallation} from '@heroku/types/3.sdk'

import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {SetBuildpackOptions} from './types.js'

import {
  assertBuildpackInput, assertNotDuplicate, assertRetainedUsableUrls, assertValidIndex, configuredPlatform, getConfiguredInstallations,
  updateInstallations, validateInsertionIndex,
} from './internal.js'

export async function setBuildpack(
  ctx: Pick<ResourceCtx, 'operationSignal' | 'platform'>,
  appIdentity: string,
  options: SetBuildpackOptions,
): Promise<BuildpackInstallation[]> {
  assertBuildpackInput(options.buildpack)
  const requestedIndex = options.index ?? 0
  assertValidIndex(requestedIndex)
  const platform = configuredPlatform(ctx, options.signal)
  const installations = await getConfiguredInstallations(platform, appIdentity, options.installations)
  const index = validateInsertionIndex(requestedIndex, installations.length)
  // The replaced slot is not retained, so its own URL state does not block the change.
  assertRetainedUsableUrls(installations, index)
  assertNotDuplicate(installations, options.buildpack, options.originalBuildpack, {replaced: index, resolvedIdentity: options.resolvedIdentity})

  if (index === installations.length) {
    installations.push({buildpack: {url: options.buildpack}, ordinal: index})
  } else {
    installations[index] = {...installations[index], buildpack: {url: options.buildpack}, ordinal: index}
  }

  return updateInstallations(platform, appIdentity, installations)
}
