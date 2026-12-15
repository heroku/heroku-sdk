import type {ExperimentalFeatureMutationResult, FeatureMutatorCtx, UpdateExperimentalFeatureOptions} from './types.js'

import {setFeatureEnabled} from './mutate.js'

/**
 * Disable one experimental feature, account-first with an optional app fallback.
 *
 * @throws `ExperimentalFeatureNotFoundError` when no account or app feature matches.
 */
export async function disableExperimentalFeature(
  ctx: FeatureMutatorCtx,
  feature: string,
  options: UpdateExperimentalFeatureOptions = {},
): Promise<ExperimentalFeatureMutationResult> {
  return setFeatureEnabled(ctx, false, feature, options)
}
