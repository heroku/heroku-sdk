import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest'

import {buildCtx, buildDomain} from './test-utils.js'

// Each test loads fresh copies of the modules, so the loader's cache starts empty and the
// mock below decides whether importing dns-record-type.js fails.
let importFails: boolean
let importAttempts: number

// vitest wraps an error thrown by a mock factory in its own error, with the original as `cause`.
async function expectImportFailure(promise: Promise<unknown>): Promise<void> {
  const error = await promise.then(() => {}, (error: unknown) => error)
  expect(error).toBeInstanceOf(Error)
  expect((error as Error).cause).toEqual(new Error('chunk failed to load'))
}

async function loadModules() {
  vi.resetModules()
  vi.doMock('./dns-record-type.js', async importOriginal => {
    importAttempts++
    if (importFails) throw new Error('chunk failed to load')
    return importOriginal()
  })
  const {createAndWait} = await import('./create-and-wait.js')
  const {loadDnsRecordType} = await import('./load-dns-record-type.js')
  return {createAndWait, loadDnsRecordType}
}

describe('loadDnsRecordType', () => {
  beforeEach(() => {
    importFails = false
    importAttempts = 0
  })

  afterEach(() => {
    vi.doUnmock('./dns-record-type.js')
    vi.restoreAllMocks()
  })

  it('tries the import again after it fails', async () => {
    const {loadDnsRecordType} = await loadModules()

    importFails = true
    await expectImportFailure(loadDnsRecordType())

    importFails = false
    const module = await loadDnsRecordType()

    expect(module.withDnsRecordType).toBeTypeOf('function')
    expect(importAttempts).toBe(2)
  })

  for (const wait of [false, true]) {
    it(`makes createAndWait fail before any request when the import fails (wait: ${wait})`, async () => {
      const {createAndWait} = await loadModules()
      importFails = true
      const ctx = buildCtx({
        domainCreate: vi.fn().mockResolvedValue(buildDomain({status: 'pending'})),
      })

      await expectImportFailure(createAndWait(ctx, 'test-app', 'example.com', {wait, waitIntervalMs: 5}))

      expect(ctx.platform.sniEndpoint.list).not.toHaveBeenCalled()
      expect(ctx.platform.domain.create).not.toHaveBeenCalled()
    })
  }
})
