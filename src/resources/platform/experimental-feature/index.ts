import type {
  ExperimentalFeatureMutationResult,
  InfoExperimentalFeatureOptions,
  ListExperimentalFeaturesOptions,
  ListExperimentalFeaturesResult,
  ResolvedExperimentalFeature,
  ResolveExperimentalFeatureOptions,
  UpdateExperimentalFeatureOptions,
} from './types.js'

import {extendResource} from '../../../core/extend-resource.js'
import {disableExperimentalFeature} from './disable.js'
import {enableExperimentalFeature} from './enable.js'
import {infoExperimentalFeature} from './info.js'
import {listExperimentalFeatures} from './list.js'
import {resolveExperimentalFeature} from './resolve.js'

export {disableExperimentalFeature} from './disable.js'
export {enableExperimentalFeature} from './enable.js'
export {ExperimentalFeatureNotFoundError} from './errors.js'
export {infoExperimentalFeature} from './info.js'
export {listExperimentalFeatures} from './list.js'
export {resolveExperimentalFeature} from './resolve.js'
export type {
  BeforeExperimentalFeatureMutation,
  ExperimentalFeatureMutationResult,
  ExperimentalFeatureScope,
  InfoExperimentalFeatureOptions,
  ListExperimentalFeaturesOptions,
  ListExperimentalFeaturesResult,
  ResolvedExperimentalFeature,
  ResolveExperimentalFeatureOptions,
  UpdateExperimentalFeatureOptions,
} from './types.js'

/*
 * Public five-method shape: list, info, enable, disable, resolve.
 */
export const experimentalFeatureExtensions = extendResource('platform', 'experimentalFeature', ctx => ({
  disable: (feature: string, options?: UpdateExperimentalFeatureOptions): Promise<ExperimentalFeatureMutationResult> =>
    disableExperimentalFeature(ctx, feature, options),
  enable: (feature: string, options?: UpdateExperimentalFeatureOptions): Promise<ExperimentalFeatureMutationResult> =>
    enableExperimentalFeature(ctx, feature, options),
  info: (feature: string, options?: InfoExperimentalFeatureOptions): Promise<ResolvedExperimentalFeature> =>
    infoExperimentalFeature(ctx, feature, options),
  list: (options?: ListExperimentalFeaturesOptions): Promise<ListExperimentalFeaturesResult> =>
    listExperimentalFeatures(ctx, options),
  resolve: (feature: string, options?: ResolveExperimentalFeatureOptions): Promise<ResolvedExperimentalFeature> =>
    resolveExperimentalFeature(ctx, feature, options),
}))
