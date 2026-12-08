import type {BuildpackInstallation} from '@heroku/types/3.sdk'

import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {SetBuildpackOptions} from './types.js'

import {
  assertNotDuplicate, assertValidIndex, configuredPlatform, getConfiguredInstallations, updateInstallations, validateInsertionIndex,
} from './internal.js'

export async function setBuildpack(
  ctx: Pick<ResourceCtx, 'operationSignal' | 'platform'>,
  appIdentity: string,
  options: SetBuildpackOptions,
): Promise<BuildpackInstallation[]> {
  const requestedIndex = options.index ?? 0
  assertValidIndex(requestedIndex)
  const platform = configuredPlatform(ctx, options.signal)
  const installations = await getConfiguredInstallations(platform, appIdentity, options.installations)
  const index = validateInsertionIndex(requestedIndex, installations.length)
  assertNotDuplicate(installations, options.buildpack, options.originalBuildpack)

  if (index === installations.length) {
    installations.push({buildpack: {url: options.buildpack}, ordinal: index})
  } else {
    installations[index] = {...installations[index], buildpack: {url: options.buildpack}, ordinal: index}
  }

  return updateInstallations(platform, appIdentity, installations)
}
