import type {
  FeatureMutationResult,
  InfoFeatureOptions,
  ListFeaturesOptions,
  ListFeaturesResult,
  ResolvedFeature,
  ResolveFeatureOptions,
  UpdateFeatureOptions,
} from './types.js'

import {extendResource} from '../../../core/extend-resource.js'
import {disableFeature} from './disable.js'
import {enableFeature} from './enable.js'
import {infoFeature} from './info.js'
import {listFeatures} from './list.js'
import {resolveFeature} from './resolve.js'

export {disableFeature} from './disable.js'
export {enableFeature} from './enable.js'
export {FeatureNotFoundError} from './errors.js'
export {infoFeature} from './info.js'
export {listFeatures} from './list.js'
export {resolveFeature} from './resolve.js'
export type {
  BeforeFeatureMutation,
  FeatureMutationResult,
  FeatureScope,
  InfoFeatureOptions,
  ListFeaturesOptions,
  ListFeaturesResult,
  ResolvedFeature,
  ResolveFeatureOptions,
  UpdateFeatureOptions,
} from './types.js'

/*
 * Public five-method shape: list, info, enable, disable, resolve.
 */
export const experimentalFeatureExtensions = extendResource('platform', 'experimentalFeature', ctx => ({
  disable: (feature: string, app?: string, options?: UpdateFeatureOptions): Promise<FeatureMutationResult> =>
    disableFeature(ctx, feature, app, options),
  enable: (feature: string, app?: string, options?: UpdateFeatureOptions): Promise<FeatureMutationResult> =>
    enableFeature(ctx, feature, app, options),
  info: (feature: string, app?: string, options?: InfoFeatureOptions): Promise<ResolvedFeature> =>
    infoFeature(ctx, feature, app, options),
  list: (app?: string, options?: ListFeaturesOptions): Promise<ListFeaturesResult> =>
    listFeatures(ctx, app, options),
  resolve: (feature: string, app?: string, options?: ResolveFeatureOptions): Promise<ResolvedFeature> =>
    resolveFeature(ctx, feature, app, options),
}))
