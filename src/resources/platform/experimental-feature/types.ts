import type {
  Account,
  AccountDelinquency,
  AccountFeature,
  AccountFeatureUpdateOpts,
  AppFeature,
  AppFeatureUpdateOpts,
} from '@heroku/types/3.sdk'

import type {RoutesClientExtras} from '../../../core/create-client.js'
import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {AccountWithDelinquency} from '../account.js'

export type ExperimentalFeatureScope = 'account' | 'app'

export type ResolvedExperimentalFeature
  = | {feature: AccountFeature; scope: 'account'}
    | {feature: AppFeature; scope: 'app'}

export type ResolveExperimentalFeatureOptions = {
  /** App whose app-scoped feature is consulted after an account miss. Omit or leave empty for account-only lookup. */
  appIdentity?: string
  signal?: AbortSignal
}

export type InfoExperimentalFeatureOptions = ResolveExperimentalFeatureOptions

export type ListExperimentalFeaturesOptions = {
  /** App whose app-scoped features are listed alongside the account features. Omit or leave empty for account-only. */
  appIdentity?: string
  /**
   * Include `delinquency` in the result. The account is then read through the `getWithDelinquency` composite,
   * which issues the account and delinquency reads concurrently. Off by default, which issues no delinquency request.
   */
  includeDelinquency?: boolean
  /**
   * Skip general-feature filtering and name sorting, returning the API arrays in API order with the same
   * envelope. Use it for consumers that render the raw API shape. Default: `false`.
   */
  raw?: boolean
  signal?: AbortSignal
}

/**
 * The list envelope. `appFeatures` is present only when an app was supplied. `delinquency` is present only
 * when `includeDelinquency` was set, and it is `null` when that lookup soft-failed.
 */
export type ListExperimentalFeaturesResult = {
  appFeatures?: AppFeature[]
  currentUser: Account
  delinquency?: AccountDelinquency | null
  userFeatures: AccountFeature[]
}

/**
 * The only platform routes the resolver reads. The real `PlatformClient` satisfies this
 * structurally, so a route signature change fails compile rather than hiding behind a cast.
 */
export interface FeatureResolverPlatform extends RoutesClientExtras<FeatureResolverPlatform> {
  accountFeature: {info: (accountFeatureIdentity: string) => Promise<AccountFeature>}
  appFeature: {info: (appIdentity: string, appFeatureIdentity: string) => Promise<AppFeature>}
}

export type FeatureResolverCtx = Pick<ResourceCtx, 'operationSignal'> & {platform: FeatureResolverPlatform}

/**
 * Optional awaited hook that runs after the feature is resolved and before its PATCH is dispatched.
 * A rejection, or an abort during the await, prevents the mutation entirely.
 */
export type BeforeExperimentalFeatureMutation = (
  resolved: ResolvedExperimentalFeature,
  account?: AccountWithDelinquency,
) => Promise<void> | void

export type UpdateExperimentalFeatureOptions = ResolveExperimentalFeatureOptions & {
  beforeMutation?: BeforeExperimentalFeatureMutation
  /**
   * Read the account and its delinquency status before `beforeMutation` and pass them as its second argument.
   * Off by default, so callers that do not need the account issue no extra request. Has no effect without
   * `beforeMutation`. A failed account read rejects before the PATCH, like any other hook-prep failure.
   */
  includeAccount?: boolean
}

/**
 * Mutation result envelope. `feature` is `undefined` when the API answers with an empty 200 or 204,
 * since that response carries no body and no readback is issued.
 */
export type ExperimentalFeatureMutationResult
  = | {feature: AccountFeature | undefined; scope: 'account'}
    | {feature: AppFeature | undefined; scope: 'app'}

/**
 * The platform routes the enable and disable mutations use. Same structural contract as the
 * resolver, plus the `update` routes, so a route signature change fails compile.
 */
export interface FeatureMutatorPlatform extends RoutesClientExtras<FeatureMutatorPlatform> {
  accountFeature: {
    info: (accountFeatureIdentity: string) => Promise<AccountFeature>
    update: (accountFeatureIdentity: string, requestBody: AccountFeatureUpdateOpts) => Promise<AccountFeature>
  }
  appFeature: {
    info: (appIdentity: string, appFeatureIdentity: string) => Promise<AppFeature>
    update: (appIdentity: string, appFeatureIdentity: string, requestBody: AppFeatureUpdateOpts) => Promise<AppFeature>
  }
}

/**
 * The mutation context. Typed as the full platform client, not the narrow mutator surface, so the optional
 * `includeAccount` read can reuse `getAccountWithDelinquency`. The feature routes are still used through
 * `FeatureMutatorPlatform`.
 */
export type FeatureMutatorCtx = Pick<ResourceCtx, 'operationSignal' | 'platform'>
