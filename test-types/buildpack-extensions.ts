/* eslint-disable no-void */
import type {BuildpackInstallation} from '@heroku/types/3.sdk'

import {HerokuSDK} from '@heroku/sdk'
import * as platformExtensions from '@heroku/sdk/extensions/platform'
import {
  type AddBuildpackOptions,
  BuildpackAlreadySetError,
  buildpackExtensions,
  BuildpackIndexOutOfRangeError,
  type BuildpackListOptions,
  BuildpackNotFoundError,
  BuildpackNoUsableUrlError,
  type ClearBuildpacksResult,
  type RemoveBuildpackOptions,
  type RemoveBuildpackResult,
} from '@heroku/sdk/extensions/platform'
import {
  addBuildpack, clearBuildpacks, listBuildpacks, removeBuildpack, setBuildpack,
} from '@heroku/sdk/resources/platform/buildpack'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
function expectType<T extends true>(): T {
  return true as T
}

const installations: readonly BuildpackInstallation[] = []
const addOptions: AddBuildpackOptions = {buildpack: 'https://example.test/buildpack', installations}
const listOptions: BuildpackListOptions = {generation: 'fir'}
// @ts-expect-error generation must use platform generation names
const invalidGeneration: BuildpackListOptions = {generation: 'classic'}
const removeByIndex: RemoveBuildpackOptions = {index: 0}
const removeByBuildpack: RemoveBuildpackOptions = {buildpack: 'https://example.test/buildpack'}
// @ts-expect-error remove requires exactly one selector
const removeWithoutSelector: RemoveBuildpackOptions = {}
// @ts-expect-error remove selectors are mutually exclusive
const removeWithBothSelectors: RemoveBuildpackOptions = {buildpack: 'https://example.test/buildpack', index: 0}

type BuildpackClient = HerokuSDK<readonly [typeof buildpackExtensions]>['platform']['buildpack']
void expectType<Equal<Awaited<ReturnType<BuildpackClient['list']>>, BuildpackInstallation[]>>()
void expectType<Equal<Awaited<ReturnType<BuildpackClient['add']>>, BuildpackInstallation[]>>()
void expectType<Equal<Awaited<ReturnType<BuildpackClient['set']>>, BuildpackInstallation[]>>()
void expectType<Equal<Awaited<ReturnType<BuildpackClient['remove']>>, RemoveBuildpackResult>>()
void expectType<Equal<Awaited<ReturnType<BuildpackClient['clear']>>, ClearBuildpacksResult>>()

void listBuildpacks
void addBuildpack
void setBuildpack
void removeBuildpack
void clearBuildpacks
void addOptions
void listOptions
void removeByIndex
void removeByBuildpack
void removeWithoutSelector
void removeWithBothSelectors
void invalidGeneration
void BuildpackAlreadySetError
void BuildpackIndexOutOfRangeError
void BuildpackNoUsableUrlError
void BuildpackNotFoundError

// The new bundle is part of the curated platform extensions entry point.
void expectType<Equal<typeof platformExtensions.buildpackExtensions, typeof buildpackExtensions>>()
