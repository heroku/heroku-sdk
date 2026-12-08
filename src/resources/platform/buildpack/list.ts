import type {
  App,
  BuildpackInstallation,
  OciImage,
  Release,
} from '@heroku/types/3.sdk'

import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {BuildpackListOptions} from './types.js'

import {configuredPlatform, stripBuildpackUrn} from './internal.js'

const FIR_RELEASE_RANGE = 'version ..; max=10, order=desc'

export async function listBuildpacks(
  ctx: Pick<ResourceCtx, 'operationSignal' | 'platform'>,
  appIdentity: string,
  options: BuildpackListOptions = {},
): Promise<BuildpackInstallation[]> {
  const platform = configuredPlatform(ctx, options.signal)
  const generation = options.generation ?? ((await platform.app.info(appIdentity) as App).generation === 'fir' ? 'fir' : 'classic')
  if (generation === 'classic') {
    const installations = await platform.buildpackInstallation.list(appIdentity)
    return installations.map(installation => ({
      ...installation,
      buildpack: {
        ...installation.buildpack,
        ...(typeof installation.buildpack?.url === 'string'
          ? {url: stripBuildpackUrn(installation.buildpack.url)}
          : {}),
      },
    }))
  }

  const releases = await platform.withOptions({headers: {Range: FIR_RELEASE_RANGE}}).release.list(appIdentity) as Release[]
  const imageIdentity = releases[0]?.oci_image?.id
  if (!imageIdentity) return []

  const images = await platform.ociImage.info(appIdentity, imageIdentity) as OciImage[]
  const image = images[0]
  if (image !== undefined) return image.buildpacks.map((buildpack, ordinal) => {
    const identity = buildpack.id || buildpack.homepage
    const url = typeof identity === 'string' ? stripBuildpackUrn(identity) : undefined
    const name = typeof buildpack.id === 'string' && buildpack.id ? buildpack.id : undefined
    return {
      buildpack: {
        ...(name === undefined ? {} : {name}),
        ...(url === undefined ? {} : {url}),
      },
      ordinal,
    }
  })

  return []
}
