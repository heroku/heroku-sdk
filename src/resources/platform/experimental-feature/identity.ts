/**
 * Reject a feature name or app identity that is empty, whitespace-only, or made only of dots. Such
 * values would otherwise build a `..` or empty path segment and reach the wrong endpoint.
 *
 * An empty-string app is never passed here: resolvers treat it as absent before this guard runs.
 *
 * @throws `Error` when the identity is empty, whitespace-only, or dot-only.
 */
export function assertFeatureIdentity(value: string, label: 'App identity' | 'Feature name'): void {
  const trimmed = value.trim()
  if (trimmed === '' || /^\.+$/.test(trimmed)) {
    throw new Error(`${label} must not be empty or dot-only`)
  }
}
