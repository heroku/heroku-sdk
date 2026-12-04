import type {Domain, SniEndpoint} from '@heroku/types/3.sdk'

import type {Poller} from '../../../utils/poller.js'

export type DomainOptions = {
  /**
   * Abort signal to cancel the operation.
   */
  signal?: AbortSignal
}

export type WaitForReadyOptions = DomainOptions & {
  /**
   * Domain to wait for.
   */
  domain?: Domain

  /**
   * Hostname of the domain to wait for.
   */
  hostname?: string

  /**
   * Progress hooks fired once per domain being waited for:
   * `poller.onStart(domain)` with the pending domain before polling begins, and
   * `poller.onStop(domain)` with the ready domain, as returned, once it's ready.
   */
  poller?: Poller<Domain>

  /**
   * Maximum time in milliseconds to wait before giving up.
   * If undefined, waits indefinitely (until signal aborted).
   */
  timeoutMs?: number

  /**
   * Polling interval in milliseconds. Defaults to 5000.
   */
  waitIntervalMs?: number
}

export type CreateAndWaitOptions = DomainOptions & {
  /**
   * Progress hooks fired once per domain being waited for:
   * `poller.onStart(domain)` with the pending domain before polling begins, and
   * `poller.onStop(domain)` with the ready domain, as returned, once it's ready.
   */
  poller?: Poller<Domain>

  /**
   * Picks the SNI endpoint when the app has more than one, no `sniEndpoint` is given, and
   * the app doesn't use Automatic Certificate Management. Called before the domain is
   * created, so a throw here creates nothing.
   *
   * Without it, an app with several SNI endpoints throws `SniEndpointAmbiguousError`.
   *
   * @param candidates the app's SNI endpoints
   * @returns the name or id of the SNI endpoint to use, or `null` / `undefined` for none.
   * An empty string throws `TypeError`, and nothing is created.
   */
  resolveSniEndpoint?: (
    candidates: SniEndpoint[],
  ) => null | Promise<null | string | undefined> | string | undefined

  /**
   * SNI endpoint to use: its name or id, or `null` for none. Either skips listing the
   * app's SNI endpoints and `resolveSniEndpoint`. An empty string throws `TypeError`.
   *
   * Omit it to list the app's SNI endpoints; see `resolveSniEndpoint`.
   */
  sniEndpoint?: null | string

  /**
   * Maximum time in milliseconds to wait when `wait` is true.
   * Passed through to `waitForReady`.
   */
  timeoutMs?: number

  /**
   * If true, waits for the domain to reach ready status after creation.
   *
   * Defaults to false (return immediately after create).
   */
  wait?: boolean

  /**
   * Polling interval in milliseconds used when `wait` is true.
   * Passed through to `waitForReady`.
   */
  waitIntervalMs?: number
}
