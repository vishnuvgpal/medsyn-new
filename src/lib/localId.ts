/** Inputs for a local UI key, never an authentication token or server ID. */
export interface LocalIdOptions {
  readonly prefix: string
}

/** Create an opaque UI key without requiring a secure browser context.
 * getRandomValues is available on HTTP, unlike randomUUID. Keep 128 random
 * bits so recreated transcripts and concurrent upload placeholders stay distinct.
 * @param options - Message role or document-placeholder prefix.
 * @returns A prefixed local key; not a credential or backend identifier.
 */
export function createLocalId(options: LocalIdOptions): string {
  const bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(16))
  const suffix: string = Array.from(bytes, (byte: number): string =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  return `${options.prefix}-${suffix}`
}
