import {readdir} from 'node:fs/promises'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {
  describe,
  expect,
  expectTypeOf,
  it,
} from 'vitest'

import type {ResourceExtension} from '../../core/extend-resource.js'
import type {
  AddOrInviteOptions,
  AddOrInviteResult,
  BeforeMutation,
  BeforeRemove,
  JoinSelfOptions,
  ListWithInvitationsOptions,
  RemoveSelfOptions,
  TeamMemberWithStatus,
} from './platform.js'

import * as barrel from './platform.js'

const teamMemberExtension = barrel.teamMemberExtensions

const currentFile = fileURLToPath(import.meta.url)
const currentDir = dirname(currentFile)
const PLATFORM_DIR = join(currentDir, '..', 'platform')

async function findExtensionExports(): Promise<Map<string, ResourceExtension>> {
  // Each platform resource is a folder with at least an index.ts (and
  // possibly other .ts files for sub-concepts). Walk one level deep
  // to pick up every non-test .ts file.
  const sourceFiles: string[] = []
  const topLevel = await readdir(PLATFORM_DIR, {withFileTypes: true})
  for (const entry of topLevel) {
    if (entry.isDirectory()) {
      // eslint-disable-next-line no-await-in-loop
      const inner = await readdir(join(PLATFORM_DIR, entry.name), {withFileTypes: true})
      for (const file of inner) {
        if (file.isFile() && file.name.endsWith('.ts') && !file.name.endsWith('.test.ts')) {
          sourceFiles.push(join(entry.name, file.name))
        }
      }
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
      sourceFiles.push(entry.name)
    }
  }

  const exports = new Map<string, ResourceExtension>()
  for (const file of sourceFiles) {
    // eslint-disable-next-line no-await-in-loop
    const mod = await import(join(PLATFORM_DIR, file))
    for (const [exportName, value] of Object.entries(mod)) {
      if (exportName.endsWith('Extensions') && isResourceExtension(value)) {
        exports.set(exportName, value)
      }
    }
  }

  return exports
}

function isResourceExtension(value: unknown): value is ResourceExtension {
  return Boolean(value
    && typeof value === 'object'
    && 'service' in value
    && 'resource' in value
    && 'factory' in value)
}

describe('platform extensions barrel', () => {
  it('re-exports every *Extensions value found in src/resources/platform/*.ts', async () => {
    const sourceExports = await findExtensionExports()
    expect(sourceExports.size).toBeGreaterThan(0)

    const barrelKeys = new Set(Object.keys(barrel))
    for (const exportName of sourceExports.keys()) {
      expect(barrelKeys, `barrel is missing ${exportName}`).toContain(exportName)
    }
  })

  it('every *Extensions in the barrel targets the platform service', () => {
    for (const [name, value] of Object.entries(barrel)) {
      if (!name.endsWith('Extensions')) continue
      expect((value as ResourceExtension).service, `${name} should target platform`).toBe('platform')
    }
  })

  it('exports experimental-feature resolve and info functions', () => {
    expect(typeof barrel.resolveExperimentalFeature).toBe('function')
    expect(typeof barrel.infoExperimentalFeature).toBe('function')
  })

  it('exports membership option types', () => {
    expectTypeOf<JoinSelfOptions>().toEqualTypeOf<{signal?: AbortSignal}>()
    expectTypeOf<BeforeRemove>().toBeFunction()
    expectTypeOf<RemoveSelfOptions>().toEqualTypeOf<{
      beforeRemove?: BeforeRemove
      signal?: AbortSignal
    }>()
  })

  it('exports team-member extension option and result types', () => {
    expectTypeOf<BeforeMutation>().toBeFunction()
    expectTypeOf<AddOrInviteOptions>().toEqualTypeOf<{
      beforeMutation?: BeforeMutation
      signal?: AbortSignal
    }>()
    expectTypeOf<AddOrInviteResult['kind']>().toEqualTypeOf<'invitation' | 'member'>()
    expectTypeOf<ListWithInvitationsOptions>().toEqualTypeOf<{signal?: AbortSignal}>()
    expectTypeOf<TeamMemberWithStatus['status']>().toEqualTypeOf<'' | 'pending'>()
    expectTypeOf(teamMemberExtension.factory({} as Parameters<typeof teamMemberExtension.factory>[0]).addOrInvite)
      .parameters.toEqualTypeOf<[
        teamIdentity: string,
        email: string,
        role: string,
        options?: AddOrInviteOptions,
    ]>()
    expectTypeOf(teamMemberExtension.factory({} as Parameters<typeof teamMemberExtension.factory>[0]).addOrInvite)
      .returns.toEqualTypeOf<Promise<AddOrInviteResult>>()
    expectTypeOf(teamMemberExtension.factory({} as Parameters<typeof teamMemberExtension.factory>[0]).listWithInvitations)
      .parameters.toEqualTypeOf<[teamIdentity: string, options?: ListWithInvitationsOptions]>()
    expectTypeOf(teamMemberExtension.factory({} as Parameters<typeof teamMemberExtension.factory>[0]).listWithInvitations)
      .returns.toEqualTypeOf<Promise<TeamMemberWithStatus[]>>()
  })
})
