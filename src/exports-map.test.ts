import {existsSync, readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {describe, expect, it} from 'vitest'

// Resolves every concrete `exports` subpath through Node's package resolution and imports it from `dist/`.
// `tsc` cannot catch a bad `default` target, because TypeScript falls back to the `.d.ts` beside it. Only
// runtime resolution does. `npm ci` runs `prepare` (build) before the test step, so `dist/` exists here.
//
// `null` entries are intentionally private and skipped. Wildcard keys have no concrete subpath and are skipped.
const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const {exports: exportsMap, name} = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
  exports: Record<string, null | {default?: string; types?: string}>
  name: string
}

const cases = Object.entries(exportsMap)
  .filter((entry): entry is [string, {default: string; types: string}] => entry[1] !== null && !entry[0].includes('*'))
  .map(([subpath, target]) => ({
    specifier: subpath === '.' ? name : `${name}/${subpath.slice(2)}`,
    subpath,
    target: target.default,
    types: target.types,
  }))

const requireFromHere = createRequire(import.meta.url)

describe('package exports map', () => {
  it('has concrete subpaths to check', () => {
    expect(cases.length).toBeGreaterThan(30)
  })

  it.each(cases)('$specifier resolves to its default target and imports', async ({specifier, target}) => {
    const resolved = requireFromHere.resolve(specifier)

    expect(resolved).toBe(resolve(root, target))
    const mod = await import(pathToFileURL(resolved).href)
    expect(Object.keys(mod).length).toBeGreaterThan(0)
  })

  // Vitest never reads `types`, so a broken types path passes every runtime check. TypeScript falls back from
  // `types` to `default`, so this checks the declared path directly.
  it.each(cases)('$specifier types target exists on disk', ({types}) => {
    expect(existsSync(resolve(root, types))).toBe(true)
  })
})
