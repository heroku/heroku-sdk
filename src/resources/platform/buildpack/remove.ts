import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {RemoveBuildpackOptions, RemoveBuildpackResult} from './types.js'

import {BuildpackIndexOutOfRangeError, BuildpackNotFoundError} from './errors.js'
import {
  assertRetainedUsableUrls, assertValidIndex, buildpackMatches, checkBuildpackConfigVars, configuredPlatform, getConfiguredInstallations,
  updateInstallations,
} from './internal.js'

export async function removeBuildpack(
  ctx: Pick<ResourceCtx, 'operationSignal' | 'platform'>,
  appIdentity: string,
  options: RemoveBuildpackOptions,
): Promise<RemoveBuildpackResult> {
  if ((options.index !== undefined) === (options.buildpack !== undefined)) {
    throw new Error('Specify exactly one of index or buildpack.')
  }

  if (options.index !== undefined) assertValidIndex(options.index)

  const platform = configuredPlatform(ctx, options.signal)
  const installations = await getConfiguredInstallations(platform, appIdentity, options.installations)
  let index: number
  if (options.index === undefined) {
    index = installations.findIndex(installation => buildpackMatches(installation, options.buildpack))
    if (index < 0) throw new BuildpackNotFoundError(options.buildpack)
  } else {
    if (options.index >= installations.length) {
      throw new BuildpackIndexOutOfRangeError(options.index, installations.length)
    }

    index = options.index
  }

  assertRetainedUsableUrls(installations, index)
  installations.splice(index, 1)
  const updated = await updateInstallations(platform, appIdentity, installations)
  const cleared = installations.length === 0
  const configVarWarning = cleared && options.checkConfigVars !== false
    ? await checkBuildpackConfigVars(platform, appIdentity)
    : undefined

  return {
    cleared,
    ...(configVarWarning !== undefined && {configVarWarning}),
    installations: updated,
  }
}
