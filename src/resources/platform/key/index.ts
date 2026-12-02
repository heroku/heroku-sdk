import {extendResource} from '../../../core/extend-resource.js'
import {clear} from './clear.js'
import {removeByComment} from './remove-by-comment.js'

export {clear} from './clear.js'
export {removeByComment} from './remove-by-comment.js'

export type KeyOptions = {
  signal?: AbortSignal
}

export const keyExtensions = extendResource('platform', 'key', ctx => ({
  clear: (options?: KeyOptions) =>
    clear(ctx, options),
  removeByComment: (comment: string, options?: KeyOptions) =>
    removeByComment(ctx, comment, options),
}))
