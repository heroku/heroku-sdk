import type {FeatureResolverCtx, InfoFeatureOptions, ResolvedFeature} from './types.js'

import {resolveFeature} from './resolve.js'

/**
 * Describe one experimental feature, account-first with an optional app fallback. Reuses the
 * resolved feature from `resolveFeature`, so it issues exactly one successful feature GET.
 *
 * @throws `FeatureNotFoundError` when no account or app feature matches.
 */
export async function infoFeature(
  ctx: FeatureResolverCtx,
  feature: string,
  app?: string,
  options: InfoFeatureOptions = {},
): Promise<ResolvedFeature> {
  return resolveFeature(ctx, feature, app, options)
}
