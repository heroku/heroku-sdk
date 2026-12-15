import type {FeatureResolverCtx, InfoExperimentalFeatureOptions, ResolvedExperimentalFeature} from './types.js'

import {resolveExperimentalFeature} from './resolve.js'

/**
 * Describe one experimental feature, account-first with an optional app fallback. Reuses the
 * resolved feature from `resolveExperimentalFeature`, so it issues exactly one successful feature GET.
 *
 * @throws `ExperimentalFeatureNotFoundError` when no account or app feature matches.
 */
export async function infoExperimentalFeature(
  ctx: FeatureResolverCtx,
  feature: string,
  options: InfoExperimentalFeatureOptions = {},
): Promise<ResolvedExperimentalFeature> {
  return resolveExperimentalFeature(ctx, feature, options)
}
