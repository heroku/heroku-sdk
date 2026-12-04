/* eslint-disable no-await-in-loop */
import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {DomainWithDnsRecordType} from './dns-record-type.js'
import type {DomainOptions} from './types.js'

import {withSignal} from '../../../core/with-signal.js'
import {withDnsRecordType} from './dns-record-type.js'

/**
 * Delete all custom domains from an app.
 *
 * Lists domains on the app, filters to kind === 'custom', and deletes
 * each in sequence. Heroku-owned domains (kind === 'heroku') are skipped.
 *
 * @returns the deleted domains, as each delete returned them, in deletion order and with
 * `dns_record_type`. Empty when the app had no custom domains.
 */
export async function clearCustomDomains(
  ctx: Pick<ResourceCtx, 'platform'>,
  appIdentity: string,
  options: DomainOptions = {},
): Promise<DomainWithDnsRecordType[]> {
  const {signal} = options

  signal?.throwIfAborted()

  const platform = withSignal(ctx.platform, signal)

  // List and filter to custom domains
  const domains = await platform.domain.list(appIdentity)
  const customDomains = domains.filter(d => d.kind === 'custom')

  // Delete each in sequence
  const deleted: DomainWithDnsRecordType[] = []
  for (const domain of customDomains) {
    signal?.throwIfAborted()

    deleted.push(withDnsRecordType(await platform.domain.delete(appIdentity, domain.hostname)))
  }

  return deleted
}
