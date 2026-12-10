import type {BuildpackInstallation} from '@heroku/types/3.sdk'

import type {GenerationKind} from '../app/index.js'

export type BuildpackConfigVarWarning = 'BUILDPACK_URL' | 'LANGUAGE_PACK_URL'

export type BuildpackListOptions = {
  generation?: GenerationKind
  signal?: AbortSignal
}

type BuildpackMutationOptions = {
  /**
   * A snapshot of classic configured installations for add/set/remove. These operations
   * read-modify-write the full list with no concurrency guard; supplying an older snapshot widens
   * the window for overwriting changes. When supplied, no list request is made.
   */
  installations?: readonly BuildpackInstallation[]
  signal?: AbortSignal
}

export type AddBuildpackOptions = BuildpackMutationOptions & {
  /** Resolved URL or Platform buildpack identifier to install. */
  buildpack: string
  /** Zero-based array offset. Omitted or beyond the list appends. */
  index?: number
  /** Original Registry slug, used only for duplicate identity checks and errors. */
  originalBuildpack?: string
  /**
   * Identity to match against installed url and name values for duplicate checks, in addition to
   * `buildpack` and `originalBuildpack`. Use it when the caller knows an installed name-only record
   * refers to the same buildpack (for example, the Platform slug for a URL input).
   */
  resolvedIdentity?: string
}

export type SetBuildpackOptions = BuildpackMutationOptions & {
  /** Resolved URL or Platform buildpack identifier to install. */
  buildpack: string
  /** Zero-based array offset. Omitted defaults to the first installation. */
  index?: number
  /** Original Registry slug, used only for duplicate identity checks and errors. */
  originalBuildpack?: string
  /** See `AddBuildpackOptions.resolvedIdentity`. */
  resolvedIdentity?: string
}

type RemoveBuildpackSelector
  = | {buildpack: string; index?: never}
    | {buildpack?: never; index: number}

export type RemoveBuildpackOptions = BuildpackMutationOptions & RemoveBuildpackSelector & {
  /**
   * Check legacy buildpack config vars after clearing the last installation. Defaults to true.
   * This lookup runs after the buildpack update succeeds; if it fails, the operation rejects even
   * though the update may have taken effect, so retrying may be unsafe.
   */
  checkConfigVars?: boolean
}

/** Clears configured buildpack installations using the classic installation endpoint. */
export type ClearBuildpacksOptions = {
  /**
   * Check legacy buildpack config vars after the update. Defaults to true.
   * This lookup runs after the buildpack update succeeds; if it fails, the operation rejects even
   * though the update may have taken effect, so retrying may be unsafe.
   */
  checkConfigVars?: boolean
  signal?: AbortSignal
}

export type ClearBuildpacksResult = {
  configVarWarning?: BuildpackConfigVarWarning
}

export type RemoveBuildpackResult = {
  cleared: boolean
  configVarWarning?: BuildpackConfigVarWarning
  installations: BuildpackInstallation[]
}
