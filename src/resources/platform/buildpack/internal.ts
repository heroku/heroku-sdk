import type {BuildpackInstallation, ConfigVar} from '@heroku/types/3.sdk'

import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {BuildpackConfigVarWarning} from './types.js'

import {combineSignals, withSignal} from '../../../core/with-signal.js'

export type BuildpackMutationContext = Pick<ResourceCtx, 'operationSignal' | 'platform'>

export function configuredPlatform(
  ctx: BuildpackMutationContext,
  signal?: AbortSignal,
): ResourceCtx['platform'] {
  const requestSignal = combineSignals(ctx.operationSignal, signal)
  requestSignal?.throwIfAborted()
  return withSignal(ctx.platform, requestSignal)
}

export async function getConfiguredInstallations(
  platform: ResourceCtx['platform'],
  appIdentity: string,
  installations?: readonly BuildpackInstallation[],
): Promise<BuildpackInstallation[]> {
  const source = installations === undefined
    ? await platform.buildpackInstallation.list(appIdentity)
    : installations
  return source.map(item => ({...item, buildpack: {...item.buildpack}}))
}

export function updateInstallations(
  platform: ResourceCtx['platform'],
  appIdentity: string,
  installations: readonly BuildpackInstallation[],
) {
  const updates = installations.map((item, index) => {
    const url = item.buildpack?.url
    if (typeof url !== 'string' || !url.trim()) {
      throw new Error(`Buildpack at index ${index} has no usable URL.`)
    }

    return {buildpack: url}
  })

  return platform.withOptions({headers: {Range: ''}}).buildpackInstallation.update(appIdentity, {updates})
}

export async function checkBuildpackConfigVars(
  platform: ResourceCtx['platform'],
  appIdentity: string,
): Promise<BuildpackConfigVarWarning | undefined> {
  const configVars = await platform.configVar.infoForApp(appIdentity) as ConfigVar
  if (configVars.BUILDPACK_URL) {
    return 'The BUILDPACK_URL config var is still set and will be used for the next release'
  }

  if (configVars.LANGUAGE_PACK_URL) {
    return 'The LANGUAGE_PACK_URL config var is still set and will be used for the next release'
  }
}

export function stripBuildpackUrn(identity: string): string {
  return identity.replace(/^urn:buildpack:/, '')
}

export function buildpackMatches(installation: BuildpackInstallation, identity: string): boolean {
  const sought = stripBuildpackUrn(identity)
  const url = installation.buildpack?.url
  const name = installation.buildpack?.name
  return (typeof url === 'string' && stripBuildpackUrn(url) === sought)
    || (typeof name === 'string' && stripBuildpackUrn(name) === sought)
}

export function assertNotDuplicate(
  installations: readonly BuildpackInstallation[],
  buildpack: string,
  originalBuildpack: string | undefined,
): void {
  const candidateIds = new Set([buildpack, originalBuildpack].filter((value): value is string => value !== undefined)
    .map(value => stripBuildpackUrn(value)))
  const duplicate = installations.some(installation => [installation.buildpack?.url, installation.buildpack?.name]
    .some(value => typeof value === 'string' && candidateIds.has(stripBuildpackUrn(value))))

  if (duplicate) {
    const displayIdentity = originalBuildpack ?? buildpack
    throw new Error(`The buildpack ${displayIdentity} is already set on your app.`)
  }
}

export function validateInsertionIndex(index: number, length: number): number {
  if (!Number.isInteger(index) || index < 0) {
    throw new Error(`Buildpack index ${index} is out of range.`)
  }

  return Math.min(index, length)
}
