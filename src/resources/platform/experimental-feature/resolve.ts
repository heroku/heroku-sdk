import type {FeatureResolverCtx, ResolvedExperimentalFeature, ResolveExperimentalFeatureOptions} from './types.js'

import {combineSignals, withSignal} from '../../../core/with-signal.js'
import {ExperimentalFeatureNotFoundError} from './errors.js'
import {assertFeatureIdentity} from './identity.js'

/**
 * Resolve an experimental feature account-first. The account feature is read first. Only when
 * that read 404s and an `app` is supplied is the app feature read. A 404 from the app read with
 * `resource: 'feature'` (or no resource), or an account 404 with no `app`, is a terminal miss and throws
 * `ExperimentalFeatureNotFoundError`. A 404 from the app read naming another resource, such as `app`, means the app
 * itself is missing and propagates unchanged.
 *
 * Any other error, including cancellation, propagates unchanged and never triggers the
 * fallback or becomes a not-found error.
 *
 * @throws `ExperimentalFeatureNotFoundError` when no account or app feature matches.
 * @throws `Error` when the feature name or app identity is empty, whitespace-only, or dot-only.
 */
export async function resolveExperimentalFeature(
  ctx: FeatureResolverCtx,
  feature: string,
  options: ResolveExperimentalFeatureOptions = {},
): Promise<ResolvedExperimentalFeature> {
  assertFeatureIdentity(feature, 'Feature name')
  // Empty-string app is treated as absent: there is no app to fall back to.
  const app = options.appIdentity
  if (app) assertFeatureIdentity(app, 'App identity')

  const requestSignal = combineSignals(ctx.operationSignal, options.signal)
  requestSignal?.throwIfAborted()
  const platform = withSignal(ctx.platform, requestSignal)

  let accountError: unknown
  try {
    return {feature: await platform.accountFeature.info(feature), scope: 'account'}
  } catch (error: unknown) {
    if (!isNotFound(error)) throw error
    accountError = error
  }

  // Empty-string app is treated as absent: there is no app to fall back to.
  if (!app) {
    throw new ExperimentalFeatureNotFoundError(feature, messageOf(accountError), {cause: accountError, resource: 'feature'})
  }

  // Cancellation may arrive while the account GET is in flight or its 404 is being handled.
  // Check again before the fallback read so an aborted call never issues the app GET.
  requestSignal?.throwIfAborted()

  let appError: unknown
  try {
    return {feature: await platform.appFeature.info(app, feature), scope: 'app'}
  } catch (error: unknown) {
    if (!isNotFound(error)) throw error
    // A 404 naming another resource (e.g. `app`) means the app is missing, not the feature. Rethrow it.
    if (!isFeatureResource(error)) throw error
    appError = error
  }

  throw new ExperimentalFeatureNotFoundError(feature, messageOf(appError), {cause: appError, resource: 'feature'})
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'statusCode' in error
    && (error as {statusCode: unknown}).statusCode === 404
}

/** A 404 with no `resource` or `resource: 'feature'` is a feature miss. Any other string resource is not. */
function isFeatureResource(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('resource' in error)) return true
  const {resource} = error as {resource: unknown}
  if (typeof resource !== 'string') return true
  return resource === 'feature'
}

function messageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Couldn\'t find that feature.'
}
