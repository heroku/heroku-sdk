import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {ListExperimentalFeaturesOptions, ListExperimentalFeaturesResult} from './types.js'

import {combineSignals, withSignal} from '../../../core/with-signal.js'
import {getAccountWithDelinquency} from '../account.js'
import {assertFeatureIdentity} from './identity.js'

export type ListExperimentalFeaturesCtx = Pick<ResourceCtx, 'operationSignal' | 'platform'>

/**
 * List the experimental features for the account, and for `app` when one is supplied. The account read, the
 * account feature list, and the optional app feature list run concurrently, and each is issued exactly once.
 *
 * By default, general features are excluded and each list is sorted by name. `raw: true` skips both steps and
 * returns the API arrays in API order, with the same envelope. `includeDelinquency: true` reads the account through
 * the `getWithDelinquency` composite, which issues the account and delinquency reads concurrently. A delinquency
 * failure soft-fails to null; an account failure or a cancellation rejects.
 *
 * An empty `app` is treated as absent, as in `resolveExperimentalFeature`.
 */
export async function listExperimentalFeatures(
  ctx: ListExperimentalFeaturesCtx,
  options: ListExperimentalFeaturesOptions = {},
): Promise<ListExperimentalFeaturesResult> {
  const app = options.appIdentity
  if (app) assertFeatureIdentity(app, 'App identity')
  const signal = combineSignals(ctx.operationSignal, options.signal)
  signal?.throwIfAborted()

  const platform = withSignal(ctx.platform, signal)
  const [accountRead, userFeatures, appFeatures] = await Promise.all([
    options.includeDelinquency
      ? getAccountWithDelinquency(ctx, {signal})
      : platform.account.info().then(account => ({account, delinquency: null})),
    platform.accountFeature.list(),
    app ? platform.appFeature.list(app) : undefined,
  ])
  signal?.throwIfAborted()

  const raw = options.raw === true
  const result: ListExperimentalFeaturesResult = {
    currentUser: accountRead.account,
    userFeatures: presentFeatures(userFeatures, raw),
  }
  if (appFeatures !== undefined) result.appFeatures = presentFeatures(appFeatures, raw)
  if (options.includeDelinquency) result.delinquency = accountRead.delinquency
  return result
}

/**
 * Presentation of one feature list. `raw` returns the API array untouched. Otherwise a new array is returned
 * without general features, sorted by name. Filtering copies first, so the API array is never sorted in place.
 */
function presentFeatures<T extends {name: string; state: string}>(features: T[], raw: boolean): T[] {
  if (raw) return features
  return features
    .filter(feature => feature.state !== 'general')
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}
