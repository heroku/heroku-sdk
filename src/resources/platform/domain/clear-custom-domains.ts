/* eslint-disable no-await-in-loop */
import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {DomainWithDnsRecordType} from './dns-record-type.js'
import type {DomainOptions} from './types.js'

import {withSignal} from '../../../core/with-signal.js'
import {isAbortError} from '../../../utils/is-abort-error.js'
import {loadDnsRecordType} from './load-dns-record-type.js'

/**
 * Thrown when a delete fails after `clearCustomDomains` has deleted at least one domain.
 * Those deletions can't be undone, so the error carries them as `deleted`; the original
 * error is its `cause`, and its `statusCode` is the cause's, when it has one.
 */
export class DomainsClearError extends Error {
  public readonly id = 'clear_failed'
  public readonly statusCode: number | undefined

  constructor(
    public readonly appIdentity: string,
    public readonly deleted: DomainWithDnsRecordType[],
    cause: unknown,
  ) {
    const reason = cause instanceof Error ? cause.message : String(cause)
    super(`Deleted ${deleted.length} custom ${deleted.length === 1 ? 'domain' : 'domains'} from ${appIdentity} (${deleted.map(d => d.hostname).join(', ')}), then a delete failed: ${reason}`, {cause})
    this.name = 'DomainsClearError'
    const causeStatus = (cause as undefined | {statusCode?: unknown})?.statusCode
    this.statusCode = typeof causeStatus === 'number' ? causeStatus : undefined
  }

  public get body() {
    return {deleted: this.deleted.map(({hostname, id}) => ({hostname, id})), id: this.id, message: this.message}
  }
}

/**
 * Delete all custom domains from an app.
 *
 * Lists domains on the app, filters to kind === 'custom', and deletes
 * each in sequence. Heroku-owned domains (kind === 'heroku') are skipped.
 *
 * @returns the deleted domains, as each delete returned them, in deletion order and with
 * `dns_record_type`. Empty when the app had no custom domains.
 * @throws `DomainsClearError` when a delete fails after at least one succeeded, with the
 * domains already deleted. A failure before any delete succeeded, and cancellation, throw
 * the original error.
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
  if (customDomains.length === 0) return []

  const {withDnsRecordType} = await loadDnsRecordType()

  // Delete each in sequence
  const deleted: DomainWithDnsRecordType[] = []
  try {
    for (const domain of customDomains) {
      signal?.throwIfAborted()

      deleted.push(withDnsRecordType(await platform.domain.delete(appIdentity, domain.hostname)))
    }
  } catch (error) {
    // Cancellation keeps its usual shape; callers that abort know some deletes may have happened.
    if (deleted.length === 0 || signal?.aborted || isAbortError(error)) throw error
    throw new DomainsClearError(appIdentity, deleted, error)
  }

  return deleted
}
