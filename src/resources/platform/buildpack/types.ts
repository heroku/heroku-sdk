import type {BuildpackInstallation} from '@heroku/types/3.sdk'

export type BuildpackConfigVarWarning
  = 'The BUILDPACK_URL config var is still set and will be used for the next release'
  | 'The LANGUAGE_PACK_URL config var is still set and will be used for the next release'

export type BuildpackListOptions = {
  generation?: 'classic' | 'fir'
  signal?: AbortSignal
}

type BuildpackMutationOptions = {
  /** A configured installation snapshot. When supplied, no list request is made. */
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
}

export type SetBuildpackOptions = BuildpackMutationOptions & {
  /** Resolved URL or Platform buildpack identifier to install. */
  buildpack: string
  /** Zero-based array offset. Omitted defaults to the first installation. */
  index?: number
  /** Original Registry slug, used only for duplicate identity checks and errors. */
  originalBuildpack?: string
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
