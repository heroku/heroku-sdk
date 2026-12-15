/* eslint-disable no-void */
import {
  experimentalFeatureExtensions,
  ExperimentalFeatureNotFoundError,
} from '@heroku/sdk/extensions/platform'
import {ExperimentalFeatureNotFoundError as SubpathFeatureNotFoundError} from '@heroku/sdk/resources/platform/experimental-feature'

// The subpath export and the extensions barrel expose the same error class, so instanceof works across both entries.
void expectType<Equal<typeof SubpathFeatureNotFoundError, typeof ExperimentalFeatureNotFoundError>>()
void experimentalFeatureExtensions

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
function expectType<T extends true>(): T {
  return true as T
}
