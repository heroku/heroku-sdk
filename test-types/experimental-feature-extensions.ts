/* eslint-disable no-void */
import type {
  BeforeExperimentalFeatureMutation,
  ExperimentalFeatureMutationResult,
  ListExperimentalFeaturesOptions,
  ListExperimentalFeaturesResult,
  UpdateExperimentalFeatureOptions,
} from '@heroku/sdk/extensions/platform'
import type {
  AccountDelinquency, AccountFeature, AccountFeatureUpdateOpts, AppFeature, AppFeatureUpdateOpts,
} from '@heroku/types/3.sdk'

import {HerokuSDK} from '@heroku/sdk'
import * as platformExtensions from '@heroku/sdk/extensions/platform'
import {
  disableExperimentalFeature,
  enableExperimentalFeature,
  experimentalFeatureExtensions,
  listExperimentalFeatures,
} from '@heroku/sdk/extensions/platform'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Extends<A, B> = A extends B ? true : false
function expectType<T extends true>(): T {
  return true as T
}

const sdk = new HerokuSDK({extensions: [experimentalFeatureExtensions] as const})
void sdk
type PlatformClient = typeof sdk.platform

// Generated route arity, read from the consumer-visible platform client.
void expectType<Equal<Parameters<PlatformClient['accountFeature']['info']>, [accountFeatureIdentity: string]>>()
void expectType<Equal<Parameters<PlatformClient['appFeature']['info']>, [appIdentity: string, appFeatureIdentity: string]>>()

// Generated update route arity for the mutation paths.
void expectType<Equal<Parameters<PlatformClient['accountFeature']['update']>, [accountFeatureIdentity: string, requestBody: AccountFeatureUpdateOpts]>>()
void expectType<Equal<Parameters<PlatformClient['appFeature']['update']>, [appIdentity: string, appFeatureIdentity: string, requestBody: AppFeatureUpdateOpts]>>()

// Update route return types: the generated routes resolve to the feature models.
void expectType<Equal<ReturnType<PlatformClient['accountFeature']['update']>, Promise<AccountFeature>>>()
void expectType<Equal<ReturnType<PlatformClient['appFeature']['update']>, Promise<AppFeature>>>()

// Consumer-visible enable/disable arity and result: (feature, options?) -> ExperimentalFeatureMutationResult; app is options.appIdentity.
void expectType<Equal<Parameters<PlatformClient['experimentalFeature']['enable']>, [feature: string, options?: UpdateExperimentalFeatureOptions]>>()
void expectType<Equal<Parameters<PlatformClient['experimentalFeature']['disable']>, [feature: string, options?: UpdateExperimentalFeatureOptions]>>()
void expectType<Equal<ReturnType<PlatformClient['experimentalFeature']['enable']>, Promise<ExperimentalFeatureMutationResult>>>()
void expectType<Equal<ReturnType<PlatformClient['experimentalFeature']['disable']>, Promise<ExperimentalFeatureMutationResult>>>()

// beforeMutation is an optional awaited hook over the resolved feature, and it accepts a sync or async body.
const beforeMutation: BeforeExperimentalFeatureMutation = async resolved => {
  void resolved.scope
}

void expectType<Extends<UpdateExperimentalFeatureOptions['beforeMutation'], BeforeExperimentalFeatureMutation | undefined>>()
void beforeMutation

// Standalone enable/disable exports take (ctx, feature, options?); app is options.appIdentity.
void expectType<Equal<Parameters<typeof enableExperimentalFeature>[2], undefined | UpdateExperimentalFeatureOptions>>()
void expectType<Equal<Parameters<typeof disableExperimentalFeature>[2], undefined | UpdateExperimentalFeatureOptions>>()

// The extension and its typed not-found error are exported from the public barrel path.
void experimentalFeatureExtensions
void platformExtensions.experimentalFeatureExtensions

// Consumer-visible list arity and result: (options?) -> ListExperimentalFeaturesResult. `appIdentity`, `raw`, and `includeDelinquency` are opt-in.
void expectType<Equal<Parameters<PlatformClient['experimentalFeature']['list']>, [options?: ListExperimentalFeaturesOptions]>>()
void expectType<Equal<ReturnType<PlatformClient['experimentalFeature']['list']>, Promise<ListExperimentalFeaturesResult>>>()
void expectType<Extends<{includeDelinquency: true; raw: true;}, ListExperimentalFeaturesOptions>>()
void expectType<Equal<ListExperimentalFeaturesOptions['raw'], boolean | undefined>>()
void expectType<Equal<ListExperimentalFeaturesOptions['includeDelinquency'], boolean | undefined>>()
void expectType<Equal<ListExperimentalFeaturesResult['delinquency'], AccountDelinquency | null | undefined>>()
void expectType<Equal<ListExperimentalFeaturesResult['appFeatures'], AppFeature[] | undefined>>()
void expectType<Equal<ListExperimentalFeaturesResult['userFeatures'], AccountFeature[]>>()

// Standalone list export takes (ctx, options?), matching the public method's options-only shape.
void expectType<Equal<Parameters<typeof listExperimentalFeatures>[1], ListExperimentalFeaturesOptions | undefined>>()
void listExperimentalFeatures
