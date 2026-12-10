export class BuildpackAlreadySetError extends Error {
  public readonly id = 'already_set'

  constructor(public readonly buildpack: string) {
    super(`The buildpack ${buildpack} is already set on your app.`)
    this.name = 'BuildpackAlreadySetError'
  }

  public get body() {
    return {id: this.id, message: this.message}
  }
}

export class BuildpackNotFoundError extends Error {
  public readonly id = 'not_found'

  constructor(public readonly buildpack: string) {
    super('Buildpack not found. Nothing was removed.')
    this.name = 'BuildpackNotFoundError'
  }

  public get body() {
    return {id: this.id, message: this.message}
  }
}

/**
 * A retained installation has no usable URL, so the buildpack list cannot be written.
 * `position` is 1-based and refers to the list before the requested change.
 */
export class BuildpackNoUsableUrlError extends Error {
  public readonly id = 'no_usable_url'

  constructor(public readonly position: number) {
    super(`Buildpack at position ${position} has no usable URL. Replace or remove it, then try again.`)
    this.name = 'BuildpackNoUsableUrlError'
  }

  public get body() {
    return {id: this.id, message: this.message, position: this.position}
  }
}

export class BuildpackIndexOutOfRangeError extends Error {
  public readonly id = 'index_out_of_range'

  constructor(public readonly index: number, public readonly length?: number) {
    super(`Buildpack index ${index} is out of range.`)
    this.name = 'BuildpackIndexOutOfRangeError'
  }

  public get body() {
    return {id: this.id, message: this.message}
  }
}
