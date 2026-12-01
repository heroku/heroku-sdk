import type {Key} from '@heroku/types/3.sdk'

import type {ResourceCtx} from '../../../core/extend-resource.js'
import type {KeyOptions} from './index.js'

import {withSignal} from '../../../core/with-signal.js'

export async function clear(
  ctx: Pick<ResourceCtx, 'platform'>,
  options: KeyOptions = {},
): Promise<Key[]> {
  const {signal} = options
  signal?.throwIfAborted()
  const platform = withSignal(ctx.platform, signal)

  const keys = await platform.key.list()

  return Promise.all(keys.map(key => platform.key.delete(key.id)))
}
