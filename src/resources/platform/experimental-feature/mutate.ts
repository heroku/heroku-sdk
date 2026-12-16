import type {
  ExperimentalFeatureMutationResult,
  FeatureMutatorCtx,
  FeatureMutatorPlatform,
  UpdateExperimentalFeatureOptions,
} from './types.js'

import {combineSignals, withSignal} from '../../../core/with-signal.js'
import {getAccountWithDelinquency} from '../account.js'
import {assertFeatureIdentity} from './identity.js'
import {resolveExperimentalFeature} from './resolve.js'

/**
 * Set one experimental feature enabled or disabled. Resolves the scope account-first, awaits the optional
 * `beforeMutation` hook, then dispatches exactly one PATCH to the resolved scope. When `includeAccount` is set,
 * the account and delinquency are read first and passed to the hook. A PATCH failure, including a 404,
 * propagates unchanged and never triggers a fallback to the other scope.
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

  // Start the account read alongside feature resolution so account-scoped calls keep the pre-SDK round trips. Its
  // rejection is handled here, so a failed resolution does not leave it unhandled; it is only awaited when the
  // hook needs it and the feature resolved.
  const accountRead = options.beforeMutation && options.includeAccount
    ? getAccountWithDelinquency(ctx, signal ? {signal} : {})
    : undefined
  accountRead?.catch(() => {})

  const resolved = await resolveExperimentalFeature(ctx, feature, {appIdentity: app, signal})
  signal?.throwIfAborted()

  if (options.beforeMutation) {
    const account = accountRead ? await accountRead : undefined
    signal?.throwIfAborted()
    // Pass the account only when it was read, so existing one-argument hooks see the same call shape.
    await (account ? options.beforeMutation(resolved, account) : options.beforeMutation(resolved))
    signal?.throwIfAborted()
  }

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
