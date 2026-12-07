import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {RemoveBuildpackOptions, RemoveBuildpackResult} from './types.js'

import {
  buildpackMatches, checkBuildpackConfigVars, configuredPlatform, getConfiguredInstallations, updateInstallations,
} from './internal.js'

export async function removeBuildpack(
  ctx: Pick<ResourceCtx, 'operationSignal' | 'platform'>,
  appIdentity: string,
  options: RemoveBuildpackOptions,
): Promise<RemoveBuildpackResult> {
  if ((options.index !== undefined) === (options.buildpack !== undefined)) {
    throw new Error('Specify exactly one of index or buildpack.')
  }

  const platform = configuredPlatform(ctx, options.signal)
  const installations = await getConfiguredInstallations(platform, appIdentity, options.installations)
  let index: number
  if (options.index !== undefined) {
    if (!Number.isInteger(options.index) || options.index < 0 || options.index >= installations.length) {
      throw new Error(`Buildpack index ${options.index} is out of range.`)
    }

    index = options.index
  } else if (options.buildpack === undefined) {
    throw new Error('Specify exactly one of index or buildpack.')
  } else {
    index = installations.findIndex(installation => buildpackMatches(installation, options.buildpack!))
    if (index < 0) throw new Error('Buildpack not found. Nothing was removed.')
  }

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
