import type {BuildpackInstallation, ConfigVar} from '@heroku/types/3.sdk'

import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {BuildpackConfigVarWarning} from './types.js'

import {combineSignals, withSignal} from '../../../core/with-signal.js'
import {BuildpackAlreadySetError, BuildpackIndexOutOfRangeError, BuildpackNoUsableUrlError} from './errors.js'

export type BuildpackMutationContext = Pick<ResourceCtx, 'operationSignal' | 'platform'>

export function configuredPlatform(
  ctx: BuildpackMutationContext,
  signal?: AbortSignal,
): ResourceCtx['platform'] {
  const requestSignal = combineSignals(ctx.operationSignal, signal)
  requestSignal?.throwIfAborted()
  return withSignal(ctx.platform, requestSignal)
}

/**
 * Returns a copy of the installation with any `urn:buildpack:` prefix removed
 * from `buildpack.url`. Used on every read and write path so all methods
 * return the same shape.
 */
export function normalizeInstallation(installation: BuildpackInstallation): BuildpackInstallation {
  return {
    ...installation,
    buildpack: {
      ...installation.buildpack,
      ...(typeof installation.buildpack?.url === 'string'
        ? {url: stripBuildpackUrn(installation.buildpack.url)}
        : {}),
    },
  }
}

export async function getConfiguredInstallations(
  platform: ResourceCtx['platform'],
  appIdentity: string,
  installations?: readonly BuildpackInstallation[],
): Promise<BuildpackInstallation[]> {
  const source = installations === undefined
    ? await platform.buildpackInstallation.list(appIdentity)
    : installations
  return source.map(item => normalizeInstallation(item))
}

export async function updateInstallations(
  platform: ResourceCtx['platform'],
  appIdentity: string,
  installations: readonly BuildpackInstallation[],
) {
  const updates = installations.map(item => {
    const normalizedUrl = usableUrl(item)
    if (normalizedUrl === undefined) {
      // Unreachable: callers run assertRetainedUsableUrls and validate the new buildpack first.
      throw new Error('Internal error: buildpack update contains a record without a usable URL.')
    }

    return {buildpack: normalizedUrl}
  })

  const updated = await platform.withOptions({headers: {Range: ''}}).buildpackInstallation.update(appIdentity, {updates})
  return updated.map(installation => normalizeInstallation(installation))
}

/**
 * Rejects a mutation when a retained installation has no usable URL. Runs on the list before the
 * change, so `position` is the user's 1-based position. `replaced` is the 0-based slot the change
 * overwrites or removes; that record is not retained and is excluded.
 */
export function assertRetainedUsableUrls(
  installations: readonly BuildpackInstallation[],
  replaced?: number,
): void {
  const position = installations.findIndex((item, index) => index !== replaced && usableUrl(item) === undefined)
  if (position !== -1) {
    throw new BuildpackNoUsableUrlError(position + 1)
  }
}

function usableUrl(item: BuildpackInstallation): string | undefined {
  const url = item.buildpack?.url
  if (typeof url !== 'string' || !url.trim()) return undefined

  const normalizedUrl = stripBuildpackUrn(url)
  return normalizedUrl.trim() ? normalizedUrl : undefined
}

export async function checkBuildpackConfigVars(
  platform: ResourceCtx['platform'],
  appIdentity: string,
): Promise<BuildpackConfigVarWarning | undefined> {
  const configVars = await platform.configVar.infoForApp(appIdentity) as ConfigVar
  if (configVars.BUILDPACK_URL) {
    return 'BUILDPACK_URL'
  }

  if (configVars.LANGUAGE_PACK_URL) {
    return 'LANGUAGE_PACK_URL'
  }
}

export function stripBuildpackUrn(identity: string): string {
  return identity.replace(/^urn:buildpack:/, '')
}

/** Rejects an empty or whitespace-only input before any platform request, so it cannot be stored. */
export function assertBuildpackInput(buildpack: string): void {
  if (typeof buildpack !== 'string' || !stripBuildpackUrn(buildpack).trim()) {
    throw new Error('Buildpack must be a non-empty URL or buildpack identifier.')
  }
}

export function buildpackMatches(installation: BuildpackInstallation, identity: string): boolean {
  const sought = stripBuildpackUrn(identity)
  const url = installation.buildpack?.url
  const name = installation.buildpack?.name
  // Some configured records expose the buildpack identity in name rather than URL.
  return (typeof url === 'string' && stripBuildpackUrn(url) === sought)
    || (typeof name === 'string' && stripBuildpackUrn(name) === sought)
}

export function assertNotDuplicate(
  installations: readonly BuildpackInstallation[],
  buildpack: string,
  originalBuildpack: string | undefined,
  {replaced, resolvedIdentity}: {replaced?: number; resolvedIdentity?: string} = {},
): void {
  // A caller-supplied resolved identity lets name-only records match a URL input. Without it,
  // only the input and original identity are compared against installed url and name values.
  // A replaced slot with no usable URL is being repaired, so it is not a duplicate of the new value.
  const candidateIds = new Set([buildpack, originalBuildpack, resolvedIdentity]
    .filter((value): value is string => value !== undefined)
    .map(value => stripBuildpackUrn(value)))
  const duplicate = installations.some((installation, index) => {
    if (index === replaced && usableUrl(installation) === undefined) return false
    return [installation.buildpack?.url, installation.buildpack?.name]
      .some(value => typeof value === 'string' && candidateIds.has(stripBuildpackUrn(value)))
  })

  if (duplicate) {
    const displayIdentity = originalBuildpack ?? buildpack
    throw new BuildpackAlreadySetError(displayIdentity)
  }
}

export function assertValidIndex(index: number): void {
  if (!Number.isInteger(index) || index < 0) {
    throw new BuildpackIndexOutOfRangeError(index)
  }
}

export function validateInsertionIndex(index: number, length: number): number {
  assertValidIndex(index)

  return Math.min(index, length)
}
