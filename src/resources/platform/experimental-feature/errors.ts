/**
 * Thrown when neither the account nor (if supplied) the app has a feature by that identity.
 * `cause` is the last API error that produced the miss, and `message` keeps the server message.
 */
export class ExperimentalFeatureNotFoundError extends Error {
  public readonly id = 'not_found'
  public readonly resource: string
  public readonly statusCode = 404

  constructor(
    public readonly feature: string,
    message: string,
    options?: {cause?: unknown; resource?: string},
  ) {
    super(message, options)
    this.name = 'ExperimentalFeatureNotFoundError'
    this.resource = options?.resource ?? 'feature'
  }

  public get body() {
    return {id: this.id, message: this.message, resource: this.resource}
  }
}
