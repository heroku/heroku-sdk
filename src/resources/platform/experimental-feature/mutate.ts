import type {
  ExperimentalFeatureMutationResult,
  FeatureMutatorCtx,
  FeatureMutatorPlatform,
  UpdateExperimentalFeatureOptions,
} from './types.js'

import {combineSignals, withSignal} from '../../../core/with-signal.js'
import {assertFeatureIdentity} from './identity.js'
import {resolveExperimentalFeature} from './resolve.js'

/**
 * Set one experimental feature enabled or disabled. Resolves the scope account-first, awaits the optional
 * `beforeMutation` hook, then dispatches exactly one PATCH to the resolved scope. A PATCH failure, including
 * a 404, propagates unchanged and never triggers a fallback to the other scope.
 *
 * @throws `ExperimentalFeatureNotFoundError` when no account or app feature matches during resolution.
 * @throws `Error` when the feature name or app identity is empty, whitespace-only, or dot-only.
 */
export async function setFeatureEnabled(
  ctx: FeatureMutatorCtx,
  enabled: boolean,
  feature: string,
  options: UpdateExperimentalFeatureOptions = {},
): Promise<ExperimentalFeatureMutationResult> {
  assertFeatureIdentity(feature, 'Feature name')
  const app = options.appIdentity

  const signal = combineSignals(ctx.operationSignal, options.signal)
  signal?.throwIfAborted()

  const resolved = await resolveExperimentalFeature(ctx, feature, {appIdentity: app, signal})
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
