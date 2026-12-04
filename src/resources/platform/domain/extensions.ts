import type {CreateAndWaitOptions, DomainOptions, WaitForReadyOptions} from './types.js'

import {extendResource} from '../../../core/extend-resource.js'
import {clearCustomDomains} from './clear-custom-domains.js'
import {createAndWait} from './create-and-wait.js'
import {waitForReady} from './wait-for-ready.js'

// Kept apart from index.ts, which re-exports the DNS record type helpers, so the
// extensions/platform barrel can import this without loading tldts.
export const domainExtensions = extendResource('platform', 'domain', ctx => ({
  add: (appIdentity: string, hostname: string, options?: CreateAndWaitOptions) =>
    createAndWait(ctx, appIdentity, hostname, options),

  clear: (appIdentity: string, options?: DomainOptions) =>
    clearCustomDomains(ctx, appIdentity, options),

  wait: (appIdentity: string, options?: WaitForReadyOptions) =>
    waitForReady(ctx, appIdentity, options),
}))
