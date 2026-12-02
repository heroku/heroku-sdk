import type {Key} from '@heroku/types/3.sdk'

import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {KeyOptions} from './index.js'

import {withSignal} from '../../../core/with-signal.js'

export async function removeByComment(
  ctx: Pick<ResourceCtx, 'platform'>,
  comment: string,
  options: KeyOptions = {},
): Promise<Key[]> {
  const {signal} = options
  signal?.throwIfAborted()
  const platform = withSignal(ctx.platform, signal)

  const keys = await platform.key.list()
  if (keys.length === 0) {
    throw new Error('No SSH keys on account')
  }

  const matches = keys.filter(key => key.comment === comment)
  if (matches.length === 0) {
    throw new Error(`SSH Key ${comment} not found.
Found keys: ${keys.map(key => key.comment).join(', ')}.`)
  }

  return Promise.all(matches.map(key => platform.key.delete(key.id)))
}
