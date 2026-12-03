export interface LegalListItem {
  // Optional bold lead-in, e.g. "Service providers" in "Service providers who process…".
  lead?: string
  text: string
}

export interface LegalParagraphBlock {
  type: 'paragraph'
  text: string
}

export interface LegalSubheadingBlock {
  type: 'subheading'
  text: string
}

// Emphasised (italic) callout paragraphs.
export interface LegalNoteBlock {
  type: 'note'
  paragraphs: string[]
}

export interface LegalListBlock {
  type: 'list'
  items: LegalListItem[]
}

export interface LegalTableBlock {
  type: 'table'
  headers: string[]
  rows: string[][]
}

export type LegalBlock =
  | LegalParagraphBlock
  | LegalSubheadingBlock
  | LegalNoteBlock
  | LegalListBlock
  | LegalTableBlock

export interface LegalSection {
  heading: string
  blocks: LegalBlock[]
}

export interface LegalDocument {
  title: string
  // Version / last-updated line shown under the title.
  meta: string
  intro?: string[]
  sections: LegalSection[]
}
