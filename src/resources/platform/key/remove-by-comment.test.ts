/* eslint-disable camelcase */
import type {Key} from '@heroku/types/3.sdk'

import {
  describe, expect, it, vi,
} from 'vitest'

import type {ResourceCtx} from '../../../core/extend-resource.js'

import {removeByComment} from './remove-by-comment.js'

function key(overrides: Partial<Key> = {}): Key {
  return {
    comment: 'user@machine',
    created_at: '2024-01-01T00:00:00Z',
    email: 'user@machine',
    fingerprint: 'aa:bb:cc',
    id: 'key-1',
    public_key: 'ssh-rsa AAAA user@machine',
    updated_at: '2024-01-01T00:00:00Z',
    ...overrides,
  }
}

function buildCtx(opts: {
  deleteKey?: ReturnType<typeof vi.fn>
  list?: ReturnType<typeof vi.fn>,
}): Pick<ResourceCtx, 'platform'> {
  const platform : Record<string, unknown> = {
    key: {
      delete: opts.deleteKey ?? vi.fn(),
      list: opts.list ?? vi.fn(),
    },
  }

  platform.withOptions = vi.fn(() => platform)

  return {platform: platform as never}
}

describe('removeByComment', () => {
  it('rejects when the account has no keys', async () => {
    const list = vi.fn().mockResolvedValue([])
    const deleteKey = vi.fn()
    const ctx = buildCtx({deleteKey, list})

    await expect(removeByComment(ctx, 'user@machine')).rejects.toThrow('No SSH keys on account')
    expect(list).toHaveBeenCalledOnce()
    expect(deleteKey).not.toHaveBeenCalled()
  })

  it('deletes a single matching key and returns it', async () => {
    const singleKey = key({comment: 'user@machine', id: 'key-1'})
    const list = vi.fn().mockResolvedValue([singleKey])
    const deleteKey = vi.fn().mockResolvedValue(singleKey)
    const ctx = buildCtx({deleteKey, list})

    await expect(removeByComment(ctx, 'user@machine')).resolves.toEqual([singleKey])
    expect(deleteKey).toHaveBeenCalledExactlyOnceWith('key-1')
  })

  it('deletes every key sharing the comment in parallel and returns them', async () => {
    const keys = [
      key({comment: 'user@machine', id: 'key-1'}),
      key({comment: 'user@machine', id: 'key-2'}),
      key({comment: 'other@machine', id: 'key-3'}),
    ]
    const list = vi.fn().mockResolvedValue(keys)
    const deleteKey = vi.fn().mockImplementation(async (id: string) => keys.find(key => key.id === id))
    const ctx = buildCtx({deleteKey, list})

    await expect(removeByComment(ctx, 'user@machine')).resolves.toEqual([keys[0], keys[1]])
    expect(deleteKey).toHaveBeenCalledTimes(2)
    expect(deleteKey).toHaveBeenNthCalledWith(1, 'key-1')
    expect(deleteKey).toHaveBeenNthCalledWith(2, 'key-2')
    expect(deleteKey).not.toHaveBeenCalledWith('key-3')
  })

  it('rejects when no keys match the comment', async () => {
    const keys = [
      key({comment: 'user@machine', id: 'key-1'}),
      key({comment: 'user@machine', id: 'key-2'}),
    ]
    const list = vi.fn().mockResolvedValue(keys)
    const deleteKey = vi.fn()
    const ctx = buildCtx({deleteKey, list})

    await expect(removeByComment(ctx, 'different@machine')).rejects.toThrow('SSH Key different@machine not found.\nFound keys: user@machine, user@machine.')
    expect(list).toHaveBeenCalledOnce()
    expect(deleteKey).not.toHaveBeenCalled()
  })

  it('binds the signal to the platform client', async () => {
    const ctx = buildCtx({
      list: vi.fn().mockResolvedValue([
        key({comment: 'user@machine', id: 'key-1'}),
      ]),
    })
    const controller = new AbortController()

    await removeByComment(ctx, 'user@machine', {signal: controller.signal})

    expect(ctx.platform.withOptions).toHaveBeenCalledExactlyOnceWith({signal: controller.signal})
  })

  it('throws if the signal is already aborted', async () => {
    const ctx = buildCtx({})
    const controller = new AbortController()
    controller.abort()

    await expect(removeByComment(ctx, 'user@machine', {signal: controller.signal})).rejects.toThrow()
  })
})
