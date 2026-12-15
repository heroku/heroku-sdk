import {existsSync, readdirSync, readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {
  basename, dirname, resolve, sep,
} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {describe, expect, it} from 'vitest'

// Resolves every concrete `exports` subpath through Node's package resolution and imports it from `dist/`.
// `tsc` cannot catch a bad `default` target, because TypeScript falls back to the `.d.ts` beside it. Only
// runtime resolution does. `npm ci` runs `prepare` (build) before the test step, so `dist/` exists here.
//
// `null` entries are intentionally private and skipped. Non-null wildcard keys have no concrete subpath, so they are
// checked by the wildcard probes below, which expand each pattern against files on disk.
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

// Private modules that must stay blocked. These are fixed here, not read from the map's `null` entries. Deriving them
// from the map would drop a probe whenever its null is deleted, so the regression would go unseen. A concrete entry
// probes its own specifier. The wildcard entry probes each `.js` file that exists on disk under its prefix, so a
// failure can only come from the null entry: deleting it lets the probe resolve through `./resources/*`.
const PRIVATE_CONCRETE = ['./resources/platform/buildpack/internal']
const PRIVATE_WILDCARD_PREFIX = './resources/data/internal/'
const blockedCases = [
  ...PRIVATE_CONCRETE.map(subpath => ({specifier: `${name}/${subpath.slice(2)}`, subpath})),
  ...readdirSync(resolve(root, 'dist', PRIVATE_WILDCARD_PREFIX.slice(2)), {encoding: 'utf8'})
    .filter(file => file.endsWith('.js'))
    .sort()
    .map(file => ({
      specifier: `${name}/${PRIVATE_WILDCARD_PREFIX.slice(2)}${file.slice(0, -'.js'.length)}`,
      subpath: `${PRIVATE_WILDCARD_PREFIX}*`,
    })),
]
if (blockedCases.length < 2) throw new Error('expected private probes from both null entries')

// Non-null wildcard keys. Each probe is one file on disk, never one read from the map, so deleting or breaking a
// wildcard entry fails its probes instead of dropping them. The expected target is the map's own pattern with `*`
// replaced by the captured name, so a missing key or a pattern that points nowhere fails the expansion.
const PIPELINE_PREFIX = './resources/platform/pipeline/'
const WILDCARD_PIPELINE = './resources/platform/pipeline/*'
const WILDCARD_CATCH_ALL = './resources/*'

type WildcardProbe = {captured: string; key: string; specifier: string}

const pipelineProbes: WildcardProbe[] = readdirSync(resolve(root, 'dist', PIPELINE_PREFIX.slice(2)), {encoding: 'utf8'})
  .filter(file => file.endsWith('.js'))
  .sort()
  .map(file => {
    const captured = file.slice(0, -'.js'.length)
    return {captured, key: WILDCARD_PIPELINE, specifier: `${name}/${PIPELINE_PREFIX.slice(2)}${captured}`}
  })

// The catch-all reaches every nested `.js` that no more specific key claims. The pipeline files (own probes above) and
// the private null entries are excluded. Every remaining file is probed, since each resolve takes well under a ms.
const catchAllProbes: WildcardProbe[] = readdirSync(resolve(root, 'dist', 'resources'), {encoding: 'utf8', recursive: true})
  .filter(file => file.endsWith('.js'))
  .map(file => file.split(sep).join('/').slice(0, -'.js'.length))
  .filter(captured => {
    const subpath = `./resources/${captured}`
    return !subpath.startsWith(PIPELINE_PREFIX) && !subpath.startsWith(PRIVATE_WILDCARD_PREFIX) && !PRIVATE_CONCRETE.includes(subpath)
  })
  .sort()
  .map(captured => ({captured, key: WILDCARD_CATCH_ALL, specifier: `${name}/resources/${captured}`}))

const wildcardProbes = [...pipelineProbes, ...catchAllProbes]

// Substitutes the captured name into one field of a non-null wildcard target. Throws when the key or field is missing.
function expandWildcard(key: string, field: 'default' | 'types', captured: string): string {
  const pattern = exportsMap[key]?.[field]
  if (pattern === undefined) throw new Error(`exports key ${key} has no ${field} target`)
  return pattern.replace('*', captured)
}

// Disk-first check. Walk every directory under dist/resources that holds an index.js and require each one to be
// reachable. Walking the disk (not package.json) is what makes a misspelled or missing key fail. Each directory is
// classified once, in this order:
//   1. a `null` entry at its path, or a `null` wildcard that matches it => intentionally private, skipped
//   2. a non-null wildcard whose target maps onto its index.js        => covered by pattern, skipped
//   3. a concrete key                                                 => must point at its own index.js and index.d.ts
//   4. none of the above                                              => must be listed in UNMAPPED_BY_DESIGN, or fail
const distResources = resolve(root, 'dist', 'resources')

type IndexDir = {expectedDefault: string; expectedTypes: string; subpath: string}

const indexDirs: IndexDir[] = readdirSync(distResources, {encoding: 'utf8', recursive: true})
  .filter(file => basename(file) === 'index.js' && dirname(file) !== '.')
  .map(file => dirname(file).split(sep).join('/'))
  .sort()
  .map(dir => ({
    expectedDefault: `./dist/resources/${dir}/index.js`,
    expectedTypes: `./dist/resources/${dir}/index.d.ts`,
    subpath: `./resources/${dir}`,
  }))

// Whether an exports key covers `dir`. Exact keys match the subpath. A single-`*` key matches by capture, and for
// non-null keys the target with `*` replaced by that capture must equal the directory's index.js.
function coversDir(key: string, target: string | undefined, dir: IndexDir): boolean {
  if (!key.includes('*')) return key === dir.subpath
  const [prefix, suffix] = key.split('*')
  if (dir.subpath.length < prefix.length + suffix.length) return false
  if (!dir.subpath.startsWith(prefix) || !dir.subpath.endsWith(suffix)) return false
  if (target === undefined) return true
  const captured = dir.subpath.slice(prefix.length, dir.subpath.length - suffix.length)
  return target.replace('*', captured) === dir.expectedDefault
}

const entries = Object.entries(exportsMap)
const isPrivate = (dir: IndexDir): boolean => entries.some(([key, target]) => target === null && coversDir(key, undefined, dir))
const isWildcardCovered = (dir: IndexDir): boolean =>
  entries.some(([key, target]) => target !== null && key.includes('*') && coversDir(key, target.default, dir))
const hasConcreteKey = (dir: IndexDir): boolean => Object.hasOwn(exportsMap, dir.subpath)

const publicDirs = indexDirs.filter(dir => !isPrivate(dir) && !isWildcardCovered(dir))
const concreteDirs = publicDirs.filter(dir => hasConcreteKey(dir))
const unkeyedDirs = publicDirs.filter(dir => !hasConcreteKey(dir))

// Public index directories with no `exports` subpath of their own. Each is re-exported from a concrete
// `./extensions/*` barrel, so consumers reach it through that key. Keep this list small: a new entry needs a reason,
// and the stale-exemption test below fails once an entry is keyed or removed from dist.
const UNMAPPED_BY_DESIGN: Record<string, string> = {
  // favoriteExtensions, addByAppName, removeByAppName, and the favorite error classes via ./extensions/dashboard-backend.
  './resources/dashboard-backend/favorite': 'public via ./extensions/dashboard-backend',
  // spaceExtensions, waitForAllocated, SpaceNotReadyError, and related types via ./extensions/platform.
  './resources/platform/space': 'public via ./extensions/platform',
  // teamAppExtensions and JoinSelfOptions via ./extensions/platform.
  './resources/platform/team-app': 'public via ./extensions/platform',
}

const unmappedGaps = unkeyedDirs.filter(dir => !Object.hasOwn(UNMAPPED_BY_DESIGN, dir.subpath))
const staleExemptions = Object.keys(UNMAPPED_BY_DESIGN).filter(subpath => !unkeyedDirs.some(dir => dir.subpath === subpath))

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

  // A `null` entry is the only thing keeping these modules private. Without it, a broader pattern such as
  // `./resources/*` would make them importable, so each must fail with ERR_PACKAGE_PATH_NOT_EXPORTED specifically.
  it.each(blockedCases)('$specifier stays blocked by its null entry $subpath', ({specifier}) => {
    let error: unknown
    try {
      requireFromHere.resolve(specifier)
    } catch (error_) {
      error = error_
    }

    expect(error).toMatchObject({code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'})
  })

  describe('non-null wildcard entries', () => {
    it('walks a non-empty set of wildcard probes', () => {
      // Guards against an empty disk walk, which would make the probes below pass vacuously.
      expect(pipelineProbes.length).toBeGreaterThan(0)
      expect(catchAllProbes.length).toBeGreaterThan(100)
    })

    it.each(wildcardProbes)('$specifier resolves through $key to its expanded default target', ({captured, key, specifier}) => {
      const expected = resolve(root, expandWildcard(key, 'default', captured))

      expect(requireFromHere.resolve(specifier)).toBe(expected)
    })

    it.each(wildcardProbes)('$specifier expanded types target exists on disk', ({captured, key}) => {
      expect(existsSync(resolve(root, expandWildcard(key, 'types', captured)))).toBe(true)
    })
  })

  describe('dist/resources index directories', () => {
    it('walks a plausible number of index directories', () => {
      // Guards against an empty walk, which would make the gap checks below pass vacuously.
      expect(indexDirs.length).toBeGreaterThan(20)
    })

    it.each(concreteDirs)('$subpath exports its own index.js and index.d.ts', ({expectedDefault, expectedTypes, subpath}) => {
      const target = exportsMap[subpath]

      expect(target?.default).toBe(expectedDefault)
      expect(target?.types).toBe(expectedTypes)
      expect(existsSync(resolve(root, expectedDefault))).toBe(true)
      expect(existsSync(resolve(root, expectedTypes))).toBe(true)
    })

    it('every public index directory has a concrete key or an explicit exemption', () => {
      expect(unmappedGaps.map(dir => dir.subpath)).toEqual([])
    })

    it('every exemption still names an uncovered index directory', () => {
      expect(staleExemptions).toEqual([])
    })
  })
})
