import type {
  AddBuildpackOptions, BuildpackListOptions, ClearBuildpacksOptions, RemoveBuildpackOptions, SetBuildpackOptions,
} from './types.js'

import {extendResource} from '../../../core/extend-resource.js'
import {addBuildpack} from './add.js'
import {clearBuildpacks} from './clear.js'
import {listBuildpacks} from './list.js'
import {removeBuildpack} from './remove.js'
import {setBuildpack} from './set.js'

export {addBuildpack} from './add.js'
export {clearBuildpacks} from './clear.js'
export {
  BuildpackAlreadySetError, BuildpackIndexOutOfRangeError, BuildpackNotFoundError, BuildpackNoUsableUrlError,
} from './errors.js'
export {listBuildpacks} from './list.js'
export {removeBuildpack} from './remove.js'
export {setBuildpack} from './set.js'
export type {
  AddBuildpackOptions,
  BuildpackConfigVarWarning,
  BuildpackListOptions,
  ClearBuildpacksOptions,
  ClearBuildpacksResult,
  RemoveBuildpackOptions,
  RemoveBuildpackResult,
  SetBuildpackOptions,
} from './types.js'

export const buildpackExtensions = extendResource('platform', 'buildpack', ctx => ({
  add: (appIdentity: string, options: AddBuildpackOptions) => addBuildpack(ctx, appIdentity, options),
  clear: (appIdentity: string, options?: ClearBuildpacksOptions) => clearBuildpacks(ctx, appIdentity, options),
  list: (appIdentity: string, options?: BuildpackListOptions) => listBuildpacks(ctx, appIdentity, options),
  remove: (appIdentity: string, options: RemoveBuildpackOptions) => removeBuildpack(ctx, appIdentity, options),
  set: (appIdentity: string, options: SetBuildpackOptions) => setBuildpack(ctx, appIdentity, options),
}))
