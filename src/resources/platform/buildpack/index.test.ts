/* eslint-disable camelcase -- Platform API wire format */
import type {BuildpackInstallation} from '@heroku/types/3.sdk'

import {
  afterEach, describe, expect, it, vi,
} from 'vitest'

import type {ResourceCtx} from '../../../core/extend-resource.js'

import {HerokuSDK} from '../../../core/heroku-sdk.js'
import {
  BuildpackAlreadySetError, BuildpackIndexOutOfRangeError, BuildpackNotFoundError, BuildpackNoUsableUrlError,
} from './errors.js'
import {
  addBuildpack, buildpackExtensions, clearBuildpacks, listBuildpacks, removeBuildpack, setBuildpack,
} from './index.js'

type TestInstallation = BuildpackInstallation

function installation(url?: unknown, ordinal = 0, name?: unknown): TestInstallation {
  const buildpack: Record<string, unknown> = {}
  if (url !== undefined) buildpack.url = url
  if (name !== undefined) buildpack.name = name
  return {buildpack, ordinal} as TestInstallation
}

function buildCtx(stubs: {
  appInfo?: ReturnType<typeof vi.fn>
  buildpackList?: ReturnType<typeof vi.fn>
  buildpackUpdate?: ReturnType<typeof vi.fn>
  configVarInfo?: ReturnType<typeof vi.fn>
  ociImageInfo?: ReturnType<typeof vi.fn>
  releaseList?: ReturnType<typeof vi.fn>
} = {}) {
  const platform = {
    app: {info: stubs.appInfo ?? vi.fn().mockResolvedValue({generation: 'cedar'})},
    buildpackInstallation: {
      list: stubs.buildpackList ?? vi.fn().mockResolvedValue([]),
      update: stubs.buildpackUpdate ?? vi.fn().mockResolvedValue([]),
    },
    configVar: {infoForApp: stubs.configVarInfo ?? vi.fn().mockResolvedValue({})},
    ociImage: {info: stubs.ociImageInfo ?? vi.fn().mockResolvedValue([])},
    release: {list: stubs.releaseList ?? vi.fn().mockResolvedValue([])},
    withHeaders: vi.fn(function (this: unknown) {
      return this
    }),
    withOptions: vi.fn(function (this: unknown) {
      return this
    }),
  }
  platform.withHeaders.mockReturnValue(platform)
  platform.withOptions.mockReturnValue(platform)
  return {ctx: {platform: platform as never} as Pick<ResourceCtx, 'platform'>, platform}
}

describe('listBuildpacks', () => {
  it('looks up app generation by default and returns configured classic installations', async () => {
    const configured = [installation('https://example.test/a', 0, 'a')]
    const {ctx, platform} = buildCtx({buildpackList: vi.fn().mockResolvedValue(configured)})

    await expect(listBuildpacks(ctx, 'example-app')).resolves.toEqual(configured)
    expect(platform.app.info).toHaveBeenCalledExactlyOnceWith('example-app')
    expect(platform.withHeaders).toHaveBeenCalledExactlyOnceWith({Accept: 'application/vnd.heroku+json; version=3.sdk'})
    expect(platform.buildpackInstallation.list).toHaveBeenCalledExactlyOnceWith('example-app')
    expect(platform.release.list).not.toHaveBeenCalled()
  })

  it('uses explicit classic generation without looking up the app', async () => {
    const configured = [installation('https://example.test/a')]
    const {ctx, platform} = buildCtx({buildpackList: vi.fn().mockResolvedValue(configured)})

    await expect(listBuildpacks(ctx, 'example-app', {generation: 'cedar'})).resolves.toEqual(configured)
    expect(platform.app.info).not.toHaveBeenCalled()
  })

  it('strips classic buildpack URNs without mutating the source response', async () => {
    const configured = Object.freeze([
      Object.freeze({buildpack: Object.freeze({name: 'Ruby', url: 'urn:buildpack:heroku/ruby'}), ordinal: 2}),
      Object.freeze({buildpack: Object.freeze({}), ordinal: 4}),
    ]) as unknown as BuildpackInstallation[]
    const firstInstallation = configured[0]
    const firstBuildpack = configured[0].buildpack
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue(configured)})

    const result = await listBuildpacks(ctx, 'example-app', {generation: 'cedar'})

    expect(result).toEqual([
      {buildpack: {name: 'Ruby', url: 'heroku/ruby'}, ordinal: 2},
      {buildpack: {}, ordinal: 4},
    ])
    expect(result).not.toBe(configured)
    expect(result[0]).not.toBe(firstInstallation)
    expect(result[0].buildpack).not.toBe(firstBuildpack)
    expect(configured[0].buildpack.url).toBe('urn:buildpack:heroku/ruby')
    expect('url' in result[1].buildpack).toBe(false)
  })

  it('detects Fir generation from app info when generation is omitted', async () => {
    const {ctx, platform} = buildCtx({
      appInfo: vi.fn().mockResolvedValue({generation: 'fir'}),
      releaseList: vi.fn().mockResolvedValue([]),
    })

    await expect(listBuildpacks(ctx, 'example-app')).resolves.toEqual([])
    expect(platform.app.info).toHaveBeenCalledExactlyOnceWith('example-app')
    expect(platform.buildpackInstallation.list).not.toHaveBeenCalled()
  })

  it('uses the latest release OCI image id and maps the first OCI result with array ordinals', async () => {
    const releaseList = vi.fn().mockResolvedValue([
      {id: 'release-id-is-not-the-image-id', oci_image: {id: 'image-id'}},
    ])
    const ociImageInfo = vi.fn().mockResolvedValue([{
      buildpacks: [
        {homepage: 'https://example.test/ruby', id: 'urn:buildpack:heroku/ruby'},
        {homepage: 'https://example.test/node', id: ''},
      ],
    }, {buildpacks: [{id: 'https://ignored.test'}]}])
    const {ctx, platform} = buildCtx({ociImageInfo, releaseList})

    await expect(listBuildpacks(ctx, 'example-app', {generation: 'fir'})).resolves.toEqual([
      {buildpack: {name: 'urn:buildpack:heroku/ruby', url: 'heroku/ruby'}, ordinal: 0},
      {buildpack: {url: 'https://example.test/node'}, ordinal: 1},
    ])
    expect(platform.app.info).not.toHaveBeenCalled()
    expect(platform.withOptions).toHaveBeenCalledExactlyOnceWith({headers: {Range: 'version ..; max=10, order=desc'}})
    expect(releaseList).toHaveBeenCalledExactlyOnceWith('example-app')
    expect(ociImageInfo).toHaveBeenCalledExactlyOnceWith('example-app', 'image-id')
  })

  it('strips Fir buildpack URNs without mutating release or image responses', async () => {
    const releases = Object.freeze([
      Object.freeze({id: 'release-id', oci_image: Object.freeze({id: 'image-id'})}),
    ])
    const imageBuildpack = Object.freeze({id: 'urn:buildpack:heroku/ruby'})
    const image = Object.freeze({buildpacks: Object.freeze([imageBuildpack])})
    const images = Object.freeze([image])
    const releaseList = vi.fn().mockResolvedValue(releases)
    const ociImageInfo = vi.fn().mockResolvedValue(images)
    const {ctx} = buildCtx({ociImageInfo, releaseList})

    const result = await listBuildpacks(ctx, 'example-app', {generation: 'fir'})

    expect(result).toEqual([{
      buildpack: {name: 'urn:buildpack:heroku/ruby', url: 'heroku/ruby'}, ordinal: 0,
    }])
    expect(result).not.toBe(images)
    expect(result[0].buildpack).not.toBe(imageBuildpack)
    expect(imageBuildpack.id).toBe('urn:buildpack:heroku/ruby')
    expect(releases[0].oci_image.id).toBe('image-id')
  })

  it.each([
    {images: [], label: 'no releases', releases: []},
    {images: [], label: 'a latest release with no image', releases: [{oci_image: null}]},
  ])('returns an empty list for $label', async ({images, releases}) => {
    const releaseList = vi.fn().mockResolvedValue(releases)
    const ociImageInfo = vi.fn().mockResolvedValue(images)
    const {ctx} = buildCtx({ociImageInfo, releaseList})

    await expect(listBuildpacks(ctx, 'example-app', {generation: 'fir'})).resolves.toEqual([])
    expect(ociImageInfo).not.toHaveBeenCalled()
  })

  it('returns an empty list when OCI image lookup has no result', async () => {
    const {ctx} = buildCtx({
      ociImageInfo: vi.fn().mockResolvedValue([]),
      releaseList: vi.fn().mockResolvedValue([{oci_image: {id: 'image-id'}}]),
    })

    await expect(listBuildpacks(ctx, 'example-app', {generation: 'fir'})).resolves.toEqual([])
  })

  it('preserves optional classic fields without filling absent values', async () => {
    const configured = [installation(undefined, 4)]
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue(configured)})

    const result = await listBuildpacks(ctx, 'example-app', {generation: 'cedar'})

    expect(result).toEqual(configured)
    expect(JSON.stringify(result)).toBe('[{"buildpack":{},"ordinal":4}]')
  })

  it('does not invent a URL when a Fir image buildpack has neither id nor homepage', async () => {
    const {ctx} = buildCtx({
      ociImageInfo: vi.fn().mockResolvedValue([{buildpacks: [{}]}]),
      releaseList: vi.fn().mockResolvedValue([{oci_image: {id: 'image-id'}}]),
    })

    const result = await listBuildpacks(ctx, 'example-app', {generation: 'fir'})

    expect(result).toEqual([{buildpack: {}, ordinal: 0}])
    expect(JSON.stringify(result)).toBe('[{"buildpack":{},"ordinal":0}]')
  })
})

describe('addBuildpack and setBuildpack', () => {
  it('normalizes URNs in mutation update requests and responses', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([installation('urn:buildpack:heroku/nodejs')])
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation('urn:buildpack:heroku/ruby')]),
      buildpackUpdate,
    })

    await expect(addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/nodejs'}))
      .resolves.toEqual([installation('heroku/nodejs')])
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {
      updates: [{buildpack: 'heroku/ruby'}, {buildpack: 'https://example.test/nodejs'}],
    })
  })

  it('adds at the end when index is omitted', async () => {
    const current = [installation('https://example.test/a', 0)]
    const updated = [...current, installation('https://example.test/b', 1)]
    const buildpackUpdate = vi.fn().mockResolvedValue(updated)
    const {ctx, platform} = buildCtx({buildpackList: vi.fn().mockResolvedValue(current), buildpackUpdate})

    await expect(addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/b'})).resolves.toEqual(updated)
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {
      updates: [{buildpack: 'https://example.test/a'}, {buildpack: 'https://example.test/b'}],
    })
    expect(platform.withOptions).toHaveBeenCalledExactlyOnceWith({headers: {Range: ''}})
  })

  it('uses zero-based offsets directly and appends for an offset beyond the array', async () => {
    const current = [installation('https://example.test/a', 0), installation('https://example.test/c', 2)]
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue(current), buildpackUpdate})

    await addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/first', index: 0})
    expect(buildpackUpdate).toHaveBeenLastCalledWith('example-app', {
      updates: [
        {buildpack: 'https://example.test/first'},
        {buildpack: 'https://example.test/a'},
        {buildpack: 'https://example.test/c'},
      ],
    })

    await addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/b', index: 1})
    expect(buildpackUpdate).toHaveBeenLastCalledWith('example-app', {
      updates: [
        {buildpack: 'https://example.test/a'},
        {buildpack: 'https://example.test/b'},
        {buildpack: 'https://example.test/c'},
      ],
    })

    await addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/d', index: 8})
    expect(buildpackUpdate).toHaveBeenLastCalledWith('example-app', {
      updates: [
        {buildpack: 'https://example.test/a'},
        {buildpack: 'https://example.test/c'},
        {buildpack: 'https://example.test/d'},
      ],
    })
  })

  it('uses a supplied readonly snapshot including an empty snapshot without fetching', async () => {
    const snapshot = [installation('https://example.test/a')]
    const buildpackList = vi.fn()
    const {ctx} = buildCtx({buildpackList})

    await addBuildpack(ctx, 'example-app', {
      buildpack: 'https://example.test/b',
      installations: snapshot,
    })
    expect(buildpackList).not.toHaveBeenCalled()
    expect(snapshot).toEqual([installation('https://example.test/a')])

    const empty = buildCtx({buildpackList})
    await addBuildpack(empty.ctx, 'example-app', {buildpack: 'https://example.test/a', installations: []})
    expect(buildpackList).not.toHaveBeenCalled()
  })

  it('reuses supplied set and remove snapshots without mutating either input', async () => {
    const snapshot = [installation('https://example.test/a')]
    const buildpackList = vi.fn()
    const {ctx} = buildCtx({buildpackList})

    await setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/b', installations: snapshot})
    await removeBuildpack(ctx, 'example-app', {index: 0, installations: snapshot})

    expect(buildpackList).not.toHaveBeenCalled()
    expect(snapshot).toEqual([installation('https://example.test/a')])
  })

  it('rejects duplicate registry aliases against URNs before PUT', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation('urn:buildpack:hone/test')]),
      buildpackUpdate,
    })

    await expect(addBuildpack(ctx, 'example-app', {
      buildpack: 'https://registry.example.test/hone/test.tgz',
      originalBuildpack: 'hone/test',
    })).rejects.toBeInstanceOf(BuildpackAlreadySetError)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('uses the original registry slug for set duplicate checks too', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation('urn:buildpack:hone/test')]),
      buildpackUpdate,
    })

    await expect(setBuildpack(ctx, 'example-app', {
      buildpack: 'https://registry.example.test/hone/test.tgz',
      originalBuildpack: 'hone/test',
    })).rejects.toBeInstanceOf(BuildpackAlreadySetError)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('sets the first installation by default, keeps the tail, and accepts offset zero', async () => {
    const current = [installation('https://example.test/a', 0), installation('https://example.test/b', 1)]
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue(current), buildpackUpdate})

    await setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/c'})
    expect(buildpackUpdate).toHaveBeenLastCalledWith('example-app', {
      updates: [{buildpack: 'https://example.test/c'}, {buildpack: 'https://example.test/b'}],
    })

    await setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/d', index: 0})
    expect(buildpackUpdate).toHaveBeenLastCalledWith('example-app', {
      updates: [{buildpack: 'https://example.test/d'}, {buildpack: 'https://example.test/b'}],
    })
  })

  it('appends when set offset is beyond the array', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation('https://example.test/a')]),
      buildpackUpdate,
    })

    await setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/b', index: 2})
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {
      updates: [{buildpack: 'https://example.test/a'}, {buildpack: 'https://example.test/b'}],
    })
  })

  it('allows replacing malformed entries and rejects malformed entries retained in the PUT', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({
      buildpackList: vi.fn()
        .mockResolvedValueOnce([installation('https://example.test/a'), installation('   ', 1)])
        .mockResolvedValueOnce([installation()]),
      buildpackUpdate,
    })

    await expect(addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/b'}))
      .rejects.toThrow('Buildpack at position 2 has no usable URL. Replace or remove it, then try again.')
    expect(buildpackUpdate).not.toHaveBeenCalled()

    await expect(setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/repaired'})).resolves.toEqual([])
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {
      updates: [{buildpack: 'https://example.test/repaired'}],
    })
  })

  it.each([undefined, null, 42, '   '])('rejects a retained URL that is not a usable string (%s)', async url => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation(url)]),
      buildpackUpdate,
    })

    await expect(addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/new'}))
      .rejects.toThrow('Buildpack at position 1 has no usable URL. Replace or remove it, then try again.')
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('allows removal to repair a malformed installation when no malformed entry remains', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([installation('https://example.test/kept')])
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation(), installation('https://example.test/kept')]),
      buildpackUpdate,
    })

    await expect(removeBuildpack(ctx, 'example-app', {index: 0})).resolves.toMatchObject({
      cleared: false,
      installations: [installation('https://example.test/kept')],
    })
  })
})

describe('removeBuildpack and clearBuildpacks', () => {
  it('removes a non-last buildpack by zero-based index without checking config vars', async () => {
    const current = [installation('https://example.test/a'), installation('https://example.test/b')]
    const updated = [current[1]]
    const configVarInfo = vi.fn()
    const buildpackUpdate = vi.fn().mockResolvedValue(updated)
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue(current), buildpackUpdate, configVarInfo})

    await expect(removeBuildpack(ctx, 'example-app', {index: 0})).resolves.toEqual({cleared: false, installations: updated})
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {updates: [{buildpack: 'https://example.test/b'}]})
    expect(configVarInfo).not.toHaveBeenCalled()
  })

  it('removes by exact URL or URN-stripped buildpack identity', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation('urn:buildpack:heroku/ruby')]),
      buildpackUpdate,
    })

    await expect(removeBuildpack(ctx, 'example-app', {buildpack: 'heroku/ruby', checkConfigVars: false})).resolves.toMatchObject({
      cleared: true,
      installations: [],
    })
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {updates: []})
  })

  it('throws a typed not-found error when removal identity is absent', async () => {
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([installation('https://example.test/a')])})

    await expect(removeBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/missing'}))
      .rejects.toBeInstanceOf(BuildpackNotFoundError)
  })

  it('rejects invalid add/set indexes before reading configured installations', async () => {
    const buildpackList = vi.fn()
    const {ctx} = buildCtx({buildpackList})

    await expect(addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/a', index: -1}))
      .rejects.toBeInstanceOf(BuildpackIndexOutOfRangeError)
    await expect(setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/a', index: Number.NaN}))
      .rejects.toBeInstanceOf(BuildpackIndexOutOfRangeError)
    expect(buildpackList).not.toHaveBeenCalled()
  })

  it('rejects invalid remove indexes before reading configured installations', async () => {
    const buildpackList = vi.fn()
    const {ctx} = buildCtx({buildpackList})

    await expect(removeBuildpack(ctx, 'example-app', {index: -1}))
      .rejects.toBeInstanceOf(BuildpackIndexOutOfRangeError)
    expect(buildpackList).not.toHaveBeenCalled()
  })

  it('requires exactly one remove selector, counts zero as supplied, and errors on out-of-range offsets', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([installation('https://example.test/a')]), buildpackUpdate})

    // @ts-expect-error exactly one selector is required
    await expect(removeBuildpack(ctx, 'example-app', {})).rejects.toThrow('Specify exactly one of index or buildpack.')
    // @ts-expect-error index and buildpack selectors are mutually exclusive
    await expect(removeBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/a', index: 0}))
      .rejects.toThrow('Specify exactly one of index or buildpack.')
    await expect(removeBuildpack(ctx, 'example-app', {index: 2})).rejects.toBeInstanceOf(BuildpackIndexOutOfRangeError)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('accepts a supplied empty remove snapshot without fetching', async () => {
    const buildpackList = vi.fn()
    const {ctx} = buildCtx({buildpackList})

    await expect(removeBuildpack(ctx, 'example-app', {index: 0, installations: []}))
      .rejects.toThrow('Buildpack index 0 is out of range.')
    expect(buildpackList).not.toHaveBeenCalled()
  })

  it('rejects an already-aborted signal before any configured-list request', async () => {
    const buildpackList = vi.fn()
    const {ctx} = buildCtx({buildpackList})
    const controller = new AbortController()
    controller.abort()

    await expect(addBuildpack(ctx, 'example-app', {
      buildpack: 'https://example.test/a',
      signal: controller.signal,
    })).rejects.toThrow()
    expect(buildpackList).not.toHaveBeenCalled()
  })

  it('clears the last installation, checks config vars, and returns the warning', async () => {
    const configVarInfo = vi.fn().mockResolvedValue({BUILDPACK_URL: 'https://legacy.test', LANGUAGE_PACK_URL: 'legacy'})
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([installation('https://example.test/a')]), buildpackUpdate, configVarInfo})

    await expect(removeBuildpack(ctx, 'example-app', {index: 0})).resolves.toEqual({
      cleared: true,
      configVarWarning: 'BUILDPACK_URL',
      installations: [],
    })
    expect(configVarInfo).toHaveBeenCalledExactlyOnceWith('example-app')
  })

  it('skips the post-PUT config read when checkConfigVars is false', async () => {
    const configVarInfo = vi.fn()
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([installation('https://example.test/a')]), buildpackUpdate, configVarInfo})

    await expect(removeBuildpack(ctx, 'example-app', {checkConfigVars: false, index: 0}))
      .resolves.toEqual({cleared: true, installations: []})
    expect(configVarInfo).not.toHaveBeenCalled()
  })

  it('clears all buildpacks, preserves warning precedence, and supports skipping config reads', async () => {
    const configVarInfo = vi.fn().mockResolvedValue({BUILDPACK_URL: '', LANGUAGE_PACK_URL: 'legacy'})
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({buildpackUpdate, configVarInfo})

    await expect(clearBuildpacks(ctx, 'example-app')).resolves.toEqual({
      configVarWarning: 'LANGUAGE_PACK_URL',
    })
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {updates: []})
    expect(configVarInfo).toHaveBeenCalledExactlyOnceWith('example-app')

    configVarInfo.mockClear()
    await expect(clearBuildpacks(ctx, 'example-app', {checkConfigVars: false})).resolves.toEqual({})
    expect(configVarInfo).not.toHaveBeenCalled()
  })

  it('keeps request sequence failures ordered and does not check config after a failed PUT', async () => {
    const readError = new Error('read failed')
    const putError = new Error('put failed')
    const failedRead = buildCtx({buildpackList: vi.fn().mockRejectedValue(readError)})
    await expect(addBuildpack(failedRead.ctx, 'example-app', {buildpack: 'https://example.test/a'})).rejects.toBe(readError)
    expect(failedRead.platform.buildpackInstallation.update).not.toHaveBeenCalled()

    const configVarInfo = vi.fn()
    const failedPut = buildCtx({buildpackUpdate: vi.fn().mockRejectedValue(putError), configVarInfo})
    await expect(clearBuildpacks(failedPut.ctx, 'example-app')).rejects.toBe(putError)
    expect(configVarInfo).not.toHaveBeenCalled()

    const configError = new Error('config read failed')
    const successfulPut = buildCtx({
      buildpackUpdate: vi.fn().mockResolvedValue([]),
      configVarInfo: vi.fn().mockRejectedValue(configError),
    })
    await expect(clearBuildpacks(successfulPut.ctx, 'example-app')).rejects.toBe(configError)
    expect(successfulPut.platform.buildpackInstallation.update).toHaveBeenCalledExactlyOnceWith('example-app', {updates: []})
  })
})

describe('buildpackExtensions transport', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('registers buildpack methods and scopes Fir listing and update headers to their requests', async () => {
    const requests: Request[] = []
    const putBodies: string[] = []
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input, init)
      requests.push(request)
      if (request.method === 'GET' && request.url.endsWith('/buildpack-installations')) {
        return Response.json([])
      }

      if (request.method === 'GET' && request.url.endsWith('/releases')) {
        return Response.json([{id: 'release-id', oci_image: {id: 'image-id'}}], {
          headers: {'next-range': 'version older..'},
        })
      }

      if (request.method === 'GET' && request.url.endsWith('/oci-images/image-id')) {
        return Response.json([{buildpacks: [{id: 'urn:buildpack:heroku/ruby'}]}])
      }

      if (request.method === 'PUT' && request.url.endsWith('/buildpack-installations')) {
        putBodies.push(await request.clone().text())
        return Response.json([{buildpack: {url: 'urn:buildpack:heroku/ruby'}, ordinal: 0}])
      }

      throw new Error(`Unexpected request: ${request.method} ${request.url}`)
    }))

    const sdk = new HerokuSDK({clientOptions: {token: 'test-token'}, extensions: [buildpackExtensions] as const})
    await expect(sdk.platform.buildpack.list('example-app', {generation: 'fir'})).resolves.toEqual([
      {buildpack: {name: 'urn:buildpack:heroku/ruby', url: 'heroku/ruby'}, ordinal: 0},
    ])
    const controller = new AbortController()
    const {signal} = controller
    await expect(sdk.platform.buildpack.add('example-app', {buildpack: 'https://example.test/ruby', signal}))
      .resolves.toEqual([{buildpack: {url: 'heroku/ruby'}, ordinal: 0}])

    expect(requests[3].signal?.aborted).toBe(false)
    controller.abort()
    expect(requests[3].signal?.aborted).toBe(true)
    expect(requests.map(({headers, method, url}) => ({
      accept: headers.get('accept'), method, range: headers.get('range'), url: new URL(url).pathname,
    }))).toEqual([
      {
        accept: 'application/vnd.heroku+json; version=3.sdk', method: 'GET', range: 'version ..; max=10, order=desc', url: '/apps/example-app/releases',
      },
      {
        accept: 'application/vnd.heroku+json; version=3.sdk', method: 'GET', range: null, url: '/apps/example-app/oci-images/image-id',
      },
      {
        accept: 'application/vnd.heroku+json; version=3.sdk', method: 'GET', range: null, url: '/apps/example-app/buildpack-installations',
      },
      {
        accept: 'application/vnd.heroku+json; version=3.sdk', method: 'PUT', range: '', url: '/apps/example-app/buildpack-installations',
      },
    ])
    expect(JSON.parse(putBodies[0])).toEqual({updates: [{buildpack: 'https://example.test/ruby'}]})
    expect(requests.filter(request => request.url.endsWith('/releases'))).toHaveLength(1)
  })

  it('registers set, remove, and clear methods through HerokuSDK', async () => {
    const requests: Request[] = []
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input, init)
      requests.push(request)
      const {pathname} = new URL(request.url)
      if (request.method === 'GET' && pathname.endsWith('/buildpack-installations')) {
        return Response.json([{buildpack: {url: 'urn:buildpack:heroku/ruby'}, ordinal: 0}])
      }

      if (request.method === 'PUT' && pathname.endsWith('/buildpack-installations')) {
        const body = await request.clone().json() as {updates: unknown[]}
        return Response.json(body.updates.length === 0
          ? []
          : [{buildpack: {url: 'urn:buildpack:heroku/nodejs'}, ordinal: 0}])
      }

      if (request.method === 'GET' && pathname.endsWith('/config-vars')) return Response.json({})
      throw new Error(`Unexpected request: ${request.method} ${request.url}`)
    }))

    const sdk = new HerokuSDK({clientOptions: {token: 'test-token'}, extensions: [buildpackExtensions] as const})
    await expect(sdk.platform.buildpack.set('example-app', {buildpack: 'https://example.test/nodejs'}))
      .resolves.toEqual([{buildpack: {url: 'heroku/nodejs'}, ordinal: 0}])
    await expect(sdk.platform.buildpack.remove('example-app', {index: 0}))
      .resolves.toEqual({cleared: true, installations: []})
    await expect(sdk.platform.buildpack.clear('example-app')).resolves.toEqual({})

    expect(requests.map(({method, url}) => [method, new URL(url).pathname])).toEqual([
      ['GET', '/apps/example-app/buildpack-installations'],
      ['PUT', '/apps/example-app/buildpack-installations'],
      ['GET', '/apps/example-app/buildpack-installations'],
      ['PUT', '/apps/example-app/buildpack-installations'],
      ['GET', '/apps/example-app/config-vars'],
      ['PUT', '/apps/example-app/buildpack-installations'],
      ['GET', '/apps/example-app/config-vars'],
    ])
  })

  it('preserves typed SDK errors through the registered extension', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>(async input => {
      const request = input instanceof Request ? input : new Request(input)
      if (request.method === 'GET' && request.url.endsWith('/buildpack-installations')) {
        return Response.json([{buildpack: {url: 'https://example.test/ruby'}, ordinal: 0}])
      }

      throw new Error(`Unexpected request: ${request.method} ${request.url}`)
    }))

    const sdk = new HerokuSDK({clientOptions: {token: 'test-token'}, extensions: [buildpackExtensions] as const})
    await expect(sdk.platform.buildpack.add('example-app', {
      buildpack: 'https://example.test/ruby',
      originalBuildpack: 'heroku/ruby',
    })).rejects.toBeInstanceOf(BuildpackAlreadySetError)
    await expect(sdk.platform.buildpack.remove('example-app', {buildpack: 'https://example.test/missing'}))
      .rejects.toBeInstanceOf(BuildpackNotFoundError)
    await expect(sdk.platform.buildpack.remove('example-app', {index: 2}))
      .rejects.toBeInstanceOf(BuildpackIndexOutOfRangeError)
  })
})

// Position 2 (1-based) is the malformed record in the retained-URL cases below.
const healthy = () => installation('https://example.test/a', 0)
const malformed = () => installation(undefined, 1)

describe('retained usable URL checks report pre-change positions', () => {
  it('reports the pre-change 1-based position for add at index 1 on [malformed, healthy]', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([malformed(), healthy()]), buildpackUpdate})

    const error = await addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/new', index: 1})
      .catch((error_: unknown) => error_)
    expect(error).toBeInstanceOf(BuildpackNoUsableUrlError)
    expect((error as BuildpackNoUsableUrlError).position).toBe(1)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('reports the pre-change position for set at index 2 on a malformed record at position 2', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([healthy(), malformed(), installation('https://example.test/c', 2)]),
      buildpackUpdate,
    })

    await expect(setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/new', index: 2}))
      .rejects.toThrow('Buildpack at position 2 has no usable URL. Replace or remove it, then try again.')
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('excludes the slot that set replaces, so a malformed record being replaced does not block the change', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([healthy(), malformed()]), buildpackUpdate})

    await expect(setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/repaired', index: 1})).resolves.toEqual([])
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {
      updates: [{buildpack: 'https://example.test/a'}, {buildpack: 'https://example.test/repaired'}],
    })
  })

  it('excludes the slot that remove deletes, so removing a malformed record succeeds without a PUT of it', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([healthy()])
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([healthy(), malformed()]), buildpackUpdate})

    await expect(removeBuildpack(ctx, 'example-app', {index: 1})).resolves.toMatchObject({cleared: false})
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {updates: [{buildpack: 'https://example.test/a'}]})
  })

  it('rejects remove at index 0 when a different malformed record remains at position 2', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([healthy(), malformed()]), buildpackUpdate})

    const error = await removeBuildpack(ctx, 'example-app', {index: 0}).catch((error_: unknown) => error_)
    expect(error).toBeInstanceOf(BuildpackNoUsableUrlError)
    expect((error as BuildpackNoUsableUrlError).position).toBe(2)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('reports the pre-change position when add inserts before the malformed record (post-splice would be 3)', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([healthy(), malformed()]), buildpackUpdate})

    const error = await addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/new', index: 0})
      .catch((error_: unknown) => error_)
    expect(error).toBeInstanceOf(BuildpackNoUsableUrlError)
    expect((error as BuildpackNoUsableUrlError).position).toBe(2)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('does not exclude the insertion slot: add at index 0 on [malformed, healthy] reports position 1', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([malformed(), healthy()]), buildpackUpdate})

    const error = await addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/new', index: 0})
      .catch((error_: unknown) => error_)
    expect((error as BuildpackNoUsableUrlError).position).toBe(1)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('reports the first malformed record when several are retained', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([healthy(), malformed(), healthy(), malformed()]),
      buildpackUpdate,
    })

    const error = await addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/new'})
      .catch((error_: unknown) => error_)
    expect((error as BuildpackNoUsableUrlError).position).toBe(2)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it.each([
    ['whitespace-only url', '   '],
    ['bare urn prefix', 'urn:buildpack:'],
  ])('treats a retained record with a %s as having no usable URL', async (_label, badUrl) => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([healthy(), installation(badUrl, 1)]),
      buildpackUpdate,
    })

    const error = await setBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/new', index: 0})
      .catch((error_: unknown) => error_)
    expect((error as BuildpackNoUsableUrlError).position).toBe(2)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('reports the malformed position when remove selects a buildpack by name and a malformed record precedes it', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([malformed(), healthy()]), buildpackUpdate})

    const error = await removeBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/a'})
      .catch((error_: unknown) => error_)
    expect(error).toBeInstanceOf(BuildpackNoUsableUrlError)
    expect((error as BuildpackNoUsableUrlError).position).toBe(1)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it.each([
    ['add', '', (ctx: Pick<ResourceCtx, 'platform'>, buildpack: string) => addBuildpack(ctx, 'example-app', {buildpack})],
    ['add', '   ', (ctx: Pick<ResourceCtx, 'platform'>, buildpack: string) => addBuildpack(ctx, 'example-app', {buildpack})],
    ['add', 'urn:buildpack:', (ctx: Pick<ResourceCtx, 'platform'>, buildpack: string) => addBuildpack(ctx, 'example-app', {buildpack})],
    ['set', '', (ctx: Pick<ResourceCtx, 'platform'>, buildpack: string) => setBuildpack(ctx, 'example-app', {buildpack, index: 0})],
    ['set', '   ', (ctx: Pick<ResourceCtx, 'platform'>, buildpack: string) => setBuildpack(ctx, 'example-app', {buildpack, index: 0})],
    ['set', 'urn:buildpack:', (ctx: Pick<ResourceCtx, 'platform'>, buildpack: string) => setBuildpack(ctx, 'example-app', {buildpack, index: 0})],
  ])('rejects %s with buildpack %j before any platform request', async (_op, buildpack, run) => {
    const buildpackList = vi.fn().mockResolvedValue([healthy()])
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({buildpackList, buildpackUpdate})

    await expect(run(ctx, buildpack)).rejects.toThrow('Buildpack must be a non-empty URL or buildpack identifier.')
    expect(buildpackList).not.toHaveBeenCalled()
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('exposes a stable id, body, name, and position on BuildpackNoUsableUrlError', () => {
    const error = new BuildpackNoUsableUrlError(3)
    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('BuildpackNoUsableUrlError')
    expect(error.id).toBe('no_usable_url')
    expect(error.position).toBe(3)
    expect(error.body).toEqual({
      id: 'no_usable_url',
      message: 'Buildpack at position 3 has no usable URL. Replace or remove it, then try again.',
      position: 3,
    })
  })

  it('keeps clear working with an empty list after retained checks were added', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({buildpackUpdate})

    await expect(clearBuildpacks(ctx, 'example-app', {checkConfigVars: false})).resolves.toEqual({})
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {updates: []})
  })
})

// A name-only installed record: the Platform identity is the slug, and the URL input does not match it by text.
const nameOnly = () => installation('urn:buildpack:hone/test', 0, 'hone/test')

describe('set repairs a malformed slot with a caller-supplied resolved identity', () => {
  it('replaces a malformed name-only record at the same slot whose name matches the new value', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    // No usable URL, but the record still carries the name that matches the resolved identity.
    const malformedNamed = installation(undefined, 1, 'hone/test')
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([healthy(), malformedNamed]),
      buildpackUpdate,
    })

    await expect(setBuildpack(ctx, 'example-app', {
      buildpack: registryUrl,
      index: 1,
      originalBuildpack: 'hone/test',
      resolvedIdentity: 'hone/test',
    })).resolves.toEqual([])
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {
      updates: [{buildpack: 'https://example.test/a'}, {buildpack: registryUrl}],
    })
  })

  it('still blocks a duplicate installed in a different slot', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([nameOnly(), malformed()]),
      buildpackUpdate,
    })

    await expect(setBuildpack(ctx, 'example-app', {
      buildpack: registryUrl,
      index: 1,
      originalBuildpack: 'hone/test',
      resolvedIdentity: 'hone/test',
    })).rejects.toThrow('The buildpack hone/test is already set on your app.')
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('still blocks a replaced slot that has a usable URL matching the new value', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([healthy(), nameOnly()]),
      buildpackUpdate,
    })

    await expect(setBuildpack(ctx, 'example-app', {
      buildpack: registryUrl,
      index: 1,
      originalBuildpack: 'hone/test',
      resolvedIdentity: 'hone/test',
    })).rejects.toThrow('The buildpack hone/test is already set on your app.')
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })
})

const registryUrl = 'https://buildpack-registry.s3.amazonaws.com/buildpacks/hone/test.tgz'

describe('duplicate detection with a caller-supplied resolved identity', () => {
  it('rejects add of a URL input for an installed name-only record when resolvedIdentity matches it', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([nameOnly()]), buildpackUpdate})

    await expect(addBuildpack(ctx, 'example-app', {buildpack: registryUrl, resolvedIdentity: 'hone/test'}))
      .rejects.toThrow(BuildpackAlreadySetError)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('rejects set of a URL input for an installed name-only record when resolvedIdentity matches it', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation('https://example.test/a', 0), nameOnly()]),
      buildpackUpdate,
    })

    await expect(setBuildpack(ctx, 'example-app', {buildpack: registryUrl, index: 0, resolvedIdentity: 'hone/test'}))
      .rejects.toThrow(BuildpackAlreadySetError)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })

  it('pins that without resolvedIdentity a URL input does not match a name-only record (explicit SDK limit)', async () => {
    const buildpackUpdate = vi.fn().mockResolvedValue([])
    const {ctx} = buildCtx({buildpackList: vi.fn().mockResolvedValue([nameOnly()]), buildpackUpdate})

    await expect(addBuildpack(ctx, 'example-app', {buildpack: registryUrl})).resolves.toEqual([])
    expect(buildpackUpdate).toHaveBeenCalledExactlyOnceWith('example-app', {
      updates: [{buildpack: 'hone/test'}, {buildpack: registryUrl}],
    })
  })

  it('still rejects a duplicate by URL when resolvedIdentity is absent', async () => {
    const buildpackUpdate = vi.fn()
    const {ctx} = buildCtx({
      buildpackList: vi.fn().mockResolvedValue([installation('https://example.test/a', 0)]),
      buildpackUpdate,
    })

    await expect(addBuildpack(ctx, 'example-app', {buildpack: 'https://example.test/a'})).rejects.toThrow(BuildpackAlreadySetError)
    expect(buildpackUpdate).not.toHaveBeenCalled()
  })
})
