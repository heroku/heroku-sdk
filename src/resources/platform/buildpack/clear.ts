import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {ClearBuildpacksOptions, ClearBuildpacksResult} from './types.js'

import {checkBuildpackConfigVars, configuredPlatform, updateInstallations} from './internal.js'

export async function clearBuildpacks(
  ctx: Pick<ResourceCtx, 'operationSignal' | 'platform'>,
  appIdentity: string,
  options: ClearBuildpacksOptions = {},
): Promise<ClearBuildpacksResult> {
  const platform = configuredPlatform(ctx, options.signal)
  await updateInstallations(platform, appIdentity, [])
  if (options.checkConfigVars === false) return {}

  const configVarWarning = await checkBuildpackConfigVars(platform, appIdentity)
  return configVarWarning === undefined ? {} : {configVarWarning}
}
