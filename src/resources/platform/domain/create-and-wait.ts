import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {DomainWithDnsRecordType} from './dns-record-type.js'
import type {CreateAndWaitOptions} from './types.js'

import {withSignal} from '../../../core/with-signal.js'
import {SniEndpointAmbiguousError} from '../sni-endpoint/resolve.js'
import {withDnsRecordType} from './dns-record-type.js'
import {waitForReady} from './wait-for-ready.js'

/**
 * Create a domain with SNI endpoint resolution and optional waiting.
 *
 * Steps, all before the domain is created except the last:
 * 1. `sniEndpoint` given: a name is used as is; `null` means no SNI endpoint. Either way
 *    the app's SNI endpoints aren't listed.
 * 2. Otherwise, list the app's SNI endpoints. With none or one, the domain is created
 *    with `sni_endpoint: null`.
 * 3. With more than one, check the app: with Automatic Certificate Management a custom
 *    SNI endpoint can't be attached, so the domain gets none and `resolveSniEndpoint`
 *    isn't called.
 * 4. Otherwise `resolveSniEndpoint` picks one (`null` or `undefined` for none). Without
 *    it, `SniEndpointAmbiguousError` is thrown.
 * 5. Create the domain and, with `wait: true`, poll until it's ready.
 *
 * @returns the domain with `dns_record_type`.
 * @throws `TypeError` when `sniEndpoint` is an empty string, before any request.
 * @throws `SniEndpointAmbiguousError` when the app has several SNI endpoints, doesn't use
 * ACM, and no `sniEndpoint` or `resolveSniEndpoint` is given. Nothing is created.
 */
export async function createAndWait(
  ctx: Pick<ResourceCtx, 'platform'>,
  appIdentity: string,
  hostname: string,
  options: CreateAndWaitOptions = {},
): Promise<DomainWithDnsRecordType> {
  const {
    poller,
    resolveSniEndpoint,
    signal,
    sniEndpoint,
    timeoutMs,
    wait: shouldWait,
    waitIntervalMs,
  } = options

  signal?.throwIfAborted()

  if (sniEndpoint === '') {
    throw new TypeError('An SNI endpoint name can\'t be empty. Pass null for no SNI endpoint.')
  }

  const platform = withSignal(ctx.platform, signal)

  let resolvedSniEndpoint: null | string = null

  if (sniEndpoint === undefined) {
    const sniEndpoints = await platform.sniEndpoint.list(appIdentity)

    if (sniEndpoints.length > 1) {
      const {acm} = await platform.app.info(appIdentity)

      if (!acm) {
        if (!resolveSniEndpoint) throw new SniEndpointAmbiguousError(appIdentity, sniEndpoints)
        resolvedSniEndpoint = (await resolveSniEndpoint(sniEndpoints)) ?? null
      }
    }
  } else {
    resolvedSniEndpoint = sniEndpoint
  }

  // Create domain
  const domain = await platform.domain.create(appIdentity, {
    hostname,
    // eslint-disable-next-line camelcase
    sni_endpoint: resolvedSniEndpoint,
  })

  if (shouldWait && domain.status !== 'none') {
    const [readyDomain] = await waitForReady(ctx, appIdentity, {
      domain,
      poller,
      signal,
      timeoutMs,
      waitIntervalMs,
    })
    return readyDomain
  }

  return withDnsRecordType(domain)
}
