import type {FeatureMutationResult, FeatureMutatorCtx, UpdateFeatureOptions} from './types.js'

import {setFeatureEnabled} from './mutate.js'

/**
 * Enable one experimental feature, account-first with an optional app fallback.
 *
 * @throws `FeatureNotFoundError` when no account or app feature matches.
 */
export async function enableFeature(
  ctx: FeatureMutatorCtx,
  feature: string,
  app?: string,
  options: UpdateFeatureOptions = {},
): Promise<FeatureMutationResult> {
  return setFeatureEnabled(ctx, true, feature, app, options)
}
