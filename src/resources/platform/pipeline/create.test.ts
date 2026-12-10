import {
  afterEach, describe, expect, it, vi,
} from 'vitest'

import {HerokuSDK} from '../../../core/heroku-sdk.js'

describe('pipeline.create wire request', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends the per-call Accept header and pipeline body', async () => {
    const requests: Request[] = []
    const bodies: unknown[] = []
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const request = input instanceof Request ? input : new Request(input, init)
      requests.push(request)
      bodies.push(await request.clone().json())
      return new Response(JSON.stringify({id: 'pipeline-id', name: 'example-pipeline'}), {
        headers: {'content-type': 'application/json'},
        status: 201,
      })
    })
    vi.stubGlobal('fetch', fetch)

    const sdk = new HerokuSDK({clientOptions: {token: 'test-token'}})
    const pipelineOptions = {
      generation: {name: 'cedar'},
      name: 'example-pipeline',
      owner: {id: 'owner-id', type: 'user'},
    }

    await sdk.platform
      .withOptions({headers: {Accept: 'application/vnd.heroku+json; version=3.pipelines'}})
      .pipeline.create(pipelineOptions)

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(requests).toHaveLength(1)
    expect(requests[0].url).toBe('https://api.heroku.com/pipelines')
    expect(requests[0].method).toBe('POST')
    expect(requests[0].headers.get('accept')).toBe('application/vnd.heroku+json; version=3.pipelines')
    expect(bodies).toEqual([pipelineOptions])
  })
})
