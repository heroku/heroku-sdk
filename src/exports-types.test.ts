import {existsSync, readFileSync, realpathSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import ts from 'typescript'
import {describe, expect, it} from 'vitest'

// `exports-map.test.ts` checks runtime resolution and that `types` files exist on disk. This file checks the
// `types` targets through the TypeScript compiler: each subpath must resolve to the declaration file derived from
// its subpath string, its declared `types` must be that same file, and that file's value exports must match the
// runtime module's exports. Type-only names are excluded by symbol flags, so they never count as runtime values.
//
// `null` entries are intentionally private and skipped. Wildcard keys have no concrete subpath and are skipped.
const testFile = fileURLToPath(import.meta.url)
const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const {exports: exportsMap, name} = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
  exports: Record<string, null | {default?: string; types?: string}>
  name: string
}

const cases = Object.entries(exportsMap)
  .filter((entry): entry is [string, {default: string; types: string}] => entry[1] !== null && !entry[0].includes('*'))
  .map(([subpath, target]) => ({
    default: target.default,
    specifier: subpath === '.' ? name : `${name}/${subpath.slice(2)}`,
    subpath,
    types: target.types,
  }))

const experimentalFeature = cases.find(c => c.subpath === './resources/platform/experimental-feature')

const compilerOptions: ts.CompilerOptions = {
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  noEmit: true,
  skipLibCheck: true,
  target: ts.ScriptTarget.ES2022,
  types: [],
}

// Symlinks and case differences must not cause false mismatches. Missing files keep their plain path.
const canonical = (file: string): string => (existsSync(file) ? realpathSync(file) : resolve(file))

// The declaration a subpath must use, derived from the subpath string alone and never from package.json targets.
// Throws for any subpath no rule covers, so a new export shape fails loudly instead of being skipped.
function expectedDeclaration(subpath: string): string {
  if (subpath === '.') {
    return './dist/index.d.ts'
  }

  const extension = /^\.\/extensions\/([^/]+)$/.exec(subpath)
  if (extension) {
    return `./dist/resources/extensions/${extension[1]}.d.ts`
  }

  const resource = /^\.\/resources\/(.+)$/.exec(subpath)
  if (resource) {
    return `./dist/resources/${resource[1]}/index.d.ts`
  }

  const service = /^\.\/([^/]+)$/.exec(subpath)
  if (service && service[1] !== 'resources' && service[1] !== 'extensions') {
    return `./dist/services/${service[1]}.d.ts`
  }

  throw new Error(`no declaration rule matches subpath "${subpath}"; add a rule or fix its package.json entry`)
}

function resolveThroughTypeScript(specifier: string): string | undefined {
  const {resolvedModule} = ts.resolveModuleName(specifier, testFile, compilerOptions, ts.sys)
  return resolvedModule?.resolvedFileName
}

// One program for every declared `types` file. Building it once keeps the value comparison cheap.
let cachedProgram: undefined | {checker: ts.TypeChecker; program: ts.Program}
function getProgram() {
  if (!cachedProgram) {
    const rootNames = cases.map(c => resolve(root, c.types)).filter(file => existsSync(file))
    const program = ts.createProgram({options: compilerOptions, rootNames})
    cachedProgram = {checker: program.getTypeChecker(), program}
  }

  return cachedProgram
}

// A symbol is a value export when it, or the symbol an alias points to, has the Value flag. `export type` specifiers
// are excluded even if they point at a class or const, because the runtime module never has those names.
function isValueExport(checker: ts.TypeChecker, symbol: ts.Symbol): boolean {
  const isTypeOnlySpecifier = (symbol.declarations ?? []).some(declaration =>
    ts.isExportSpecifier(declaration)
      && (declaration.isTypeOnly || declaration.parent.parent.isTypeOnly))
  if (isTypeOnlySpecifier) {
    return false
  }

  // TypeScript exposes its symbol kinds as bit flags, so bitwise tests are the intended API here.
  // eslint-disable-next-line no-bitwise -- SymbolFlags is a bit mask.
  const target = (symbol.flags & ts.SymbolFlags.Alias) === 0 ? symbol : checker.getAliasedSymbol(symbol)
  // eslint-disable-next-line no-bitwise -- SymbolFlags is a bit mask.
  return (target.flags & ts.SymbolFlags.Value) !== 0
}

function declaredValueExports(typesFile: string): string[] {
  const {checker, program} = getProgram()
  const sourceFile = program.getSourceFile(typesFile)
  if (!sourceFile) {
    throw new Error(`types file not loaded into program: ${typesFile}`)
  }

  const moduleSymbol = checker.getSymbolAtLocation(sourceFile)
  if (!moduleSymbol) {
    throw new Error(`no module symbol for: ${typesFile}`)
  }

  return checker
    .getExportsOfModule(moduleSymbol)
    .filter(symbol => isValueExport(checker, symbol))
    .map(symbol => symbol.name)
    .sort()
}

describe('package types targets', () => {
  it('has concrete subpaths to check', () => {
    expect(cases.length).toBeGreaterThan(30)
  })

  // The expected declaration is derived from the subpath, not from package.json. Deriving it from `types` or `default`
  // lets a self-consistent wrong pair pass, since both sides would come from the same wrong entry.
  it.each(cases)('$subpath declares its types at the path derived from the subpath', ({default: runtime, subpath, types}) => {
    const expected = expectedDeclaration(subpath)

    expect(types).toBe(expected)
    expect(runtime).toBe(expected.replace(/\.d\.ts$/, '.js'))
    expect(existsSync(resolve(root, expected))).toBe(true)
  })

  it.each(cases)('$specifier resolves through TypeScript to its derived declaration', ({specifier, subpath}) => {
    const expected = resolve(root, expectedDeclaration(subpath))
    const resolved = resolveThroughTypeScript(specifier)

    expect(canonical(resolved ?? '')).toBe(canonical(expected))
  })

  it.each(cases)('$specifier value exports match the runtime module', async ({default: runtime, types}) => {
    const typesFile = resolve(root, types)
    const declared = declaredValueExports(typesFile)
    const mod = await import(pathToFileURL(resolve(root, runtime)).href)

    expect(declared.length).toBeGreaterThan(0)
    expect(declared).toEqual(Object.keys(mod).sort())
  })

  it('excludes type-only names from the experimental-feature value exports', () => {
    expect(experimentalFeature).toBeDefined()
    const values = declaredValueExports(resolve(root, (experimentalFeature as (typeof cases)[number]).types))

    expect(values).toContain('listExperimentalFeatures')
    expect(values).not.toContain('ExperimentalFeatureScope')
  })
})
