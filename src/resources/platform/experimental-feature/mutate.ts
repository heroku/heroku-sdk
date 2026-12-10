import type {
  FeatureMutationResult,
  FeatureMutatorCtx,
  FeatureMutatorPlatform,
  UpdateFeatureOptions,
} from './types.js'

import {combineSignals, withSignal} from '../../../core/with-signal.js'
import {resolveFeature} from './resolve.js'

/**
 * Set one experimental feature enabled or disabled. Resolves the scope account-first, awaits the optional
 * `beforeMutation` hook, then dispatches exactly one PATCH to the resolved scope. A PATCH failure, including
 * a 404, propagates unchanged and never triggers a fallback to the other scope.
 *
 * @throws `FeatureNotFoundError` when no account or app feature matches during resolution.
 */
// eslint-disable-next-line max-params -- feature identity, optional app, and options mirror the public enable/disable signature
export async function setFeatureEnabled(
  ctx: FeatureMutatorCtx,
  enabled: boolean,
  feature: string,
  app?: string,
  options: UpdateFeatureOptions = {},
): Promise<FeatureMutationResult> {
  const signal = combineSignals(ctx.operationSignal, options.signal)
  signal?.throwIfAborted()

  const resolved = await resolveFeature(ctx, feature, app, {signal})
  signal?.throwIfAborted()

  await options.beforeMutation?.(resolved)
  signal?.throwIfAborted()

  const platform = withSignal<FeatureMutatorPlatform>(ctx.platform, signal)
  if (resolved.scope === 'account') {
    const updated = await platform.accountFeature.update(feature, {enabled})
    return {feature: updated, scope: 'account'}
  }

  // The resolver only reports the app scope after reading `app`, so a missing app here is an invariant break.
  if (!app) throw new Error('Resolved an app-scoped feature without an app identity.')
  const updated = await platform.appFeature.update(app, feature, {enabled})
  return {feature: updated, scope: 'app'}
}
