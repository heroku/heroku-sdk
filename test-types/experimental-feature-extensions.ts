/* eslint-disable no-void */
import type {
  BeforeFeatureMutation,
  FeatureMutationResult,
  ListFeaturesOptions,
  ListFeaturesResult,
  UpdateFeatureOptions,
} from '@heroku/sdk/extensions/platform'
import type {
  AccountDelinquency, AccountFeature, AccountFeatureUpdateOpts, AppFeature, AppFeatureUpdateOpts,
} from '@heroku/types/3.sdk'

import {HerokuSDK} from '@heroku/sdk'
import * as platformExtensions from '@heroku/sdk/extensions/platform'
import {
  disableFeature,
  enableFeature,
  experimentalFeatureExtensions,
  listFeatures,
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

// Consumer-visible enable/disable arity and result: (feature, app?, options?) -> FeatureMutationResult.
void expectType<Equal<Parameters<PlatformClient['experimentalFeature']['enable']>, [feature: string, app?: string, options?: UpdateFeatureOptions]>>()
void expectType<Equal<Parameters<PlatformClient['experimentalFeature']['disable']>, [feature: string, app?: string, options?: UpdateFeatureOptions]>>()
void expectType<Equal<ReturnType<PlatformClient['experimentalFeature']['enable']>, Promise<FeatureMutationResult>>>()
void expectType<Equal<ReturnType<PlatformClient['experimentalFeature']['disable']>, Promise<FeatureMutationResult>>>()

// beforeMutation is an optional awaited hook over the resolved feature, and it accepts a sync or async body.
const beforeMutation: BeforeFeatureMutation = async resolved => {
  void resolved.scope
}

void expectType<Extends<UpdateFeatureOptions['beforeMutation'], BeforeFeatureMutation | undefined>>()
void beforeMutation

// Standalone enable/disable exports take the same arity as the public methods.
void expectType<Equal<Parameters<typeof enableFeature>[3], undefined | UpdateFeatureOptions>>()
void expectType<Equal<Parameters<typeof disableFeature>[3], undefined | UpdateFeatureOptions>>()

// The extension and its typed not-found error are exported from the public barrel path.
void experimentalFeatureExtensions
void platformExtensions.experimentalFeatureExtensions

// Consumer-visible list arity and result: (app?, options?) -> ListFeaturesResult. `raw` and `includeDelinquency` are opt-in.
void expectType<Equal<Parameters<PlatformClient['experimentalFeature']['list']>, [app?: string, options?: ListFeaturesOptions]>>()
void expectType<Equal<ReturnType<PlatformClient['experimentalFeature']['list']>, Promise<ListFeaturesResult>>>()
void expectType<Extends<{includeDelinquency: true; raw: true;}, ListFeaturesOptions>>()
void expectType<Equal<ListFeaturesOptions['raw'], boolean | undefined>>()
void expectType<Equal<ListFeaturesOptions['includeDelinquency'], boolean | undefined>>()
void expectType<Equal<ListFeaturesResult['delinquency'], AccountDelinquency | null | undefined>>()
void expectType<Equal<ListFeaturesResult['appFeatures'], AppFeature[] | undefined>>()
void expectType<Equal<ListFeaturesResult['userFeatures'], AccountFeature[]>>()

// Standalone list export takes the same (ctx, app?, options?) tail as the other resource functions.
void expectType<Equal<Parameters<typeof listFeatures>[2], ListFeaturesOptions | undefined>>()
void listFeatures
