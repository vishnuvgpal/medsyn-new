/**
 * Shared ConversationDocument format-family map (feature 44).
 *
 * Maps a `documentType` (the lower-cased file extension) onto the format
 * family used by the CSS `format-*` classes in the documents panel, document
 * cards and message attachment pills. Lives in exactly one module so
 * `DoctorsDocumentCard.vue` and `DoctorsMessageBubble.vue` cannot drift.
 */

export const CONVERSATION_DOCUMENT_FORMAT_FAMILY: Readonly<Record<string, string>> = {
  pdf: 'pdf',
  docx: 'doc',
  txt: 'txt',
  md: 'txt',
  jpg: 'img',
  jpeg: 'img',
  png: 'img',
  svg: 'img',
  webp: 'img',
}

/**
 * Resolve the CSS format family for a document type.
 *
 * @param params.documentType - The lower-cased file extension.
 * @returns The format family (`pdf` / `doc` / `img` / `txt`), defaulting to
 *   `txt` for an unrecognised type.
 */
export function conversationDocumentFormatFamily(params: { documentType: string }): string {
  return CONVERSATION_DOCUMENT_FORMAT_FAMILY[params.documentType] ?? 'txt'
}
