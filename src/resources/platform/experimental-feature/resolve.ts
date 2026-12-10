import type {FeatureResolverCtx, ResolvedFeature, ResolveFeatureOptions} from './types.js'

import {combineSignals, withSignal} from '../../../core/with-signal.js'
import {FeatureNotFoundError} from './errors.js'

/**
 * Resolve an experimental feature account-first. The account feature is read first. Only when
 * that read 404s and an `app` is supplied is the app feature read. A 404 from the app read, or
 * an account 404 with no `app`, is a terminal miss and throws `FeatureNotFoundError`.
 *
 * Any other error, including cancellation, propagates unchanged and never triggers the
 * fallback or becomes a not-found error.
 *
 * @throws `FeatureNotFoundError` when no account or app feature matches.
 */
export async function resolveFeature(
  ctx: FeatureResolverCtx,
  feature: string,
  app?: string,
  options: ResolveFeatureOptions = {},
): Promise<ResolvedFeature> {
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
    throw new FeatureNotFoundError(feature, messageOf(accountError), {cause: accountError})
  }

  // Cancellation may arrive while the account GET is in flight or its 404 is being handled.
  // Check again before the fallback read so an aborted call never issues the app GET.
  requestSignal?.throwIfAborted()

  let appError: unknown
  try {
    return {feature: await platform.appFeature.info(app, feature), scope: 'app'}
  } catch (error: unknown) {
    if (!isNotFound(error)) throw error
    appError = error
  }

  throw new FeatureNotFoundError(feature, messageOf(appError), {cause: appError})
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'statusCode' in error
    && (error as {statusCode: unknown}).statusCode === 404
}

function messageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Couldn\'t find that feature.'
}
