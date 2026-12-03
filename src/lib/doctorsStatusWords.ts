/**
 * The server reports progress on an answer as free text ("Synthesizing final
 * answer..."). Doctors see friendlier words. Anything not listed here shows
 * the default line, so a new server message never appears raw.
 */
const STATUS_WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^PubMed search started/i, 'Starting the search'],
  [/^Analyzing query and planning search strategy/i, 'Understanding your question'],
  [/^Planning next search/i, 'Planning the next search'],
  [/^Searching for evidence .*Discovery phase/i, 'Searching guidelines and literature'],
  [/^Searching for evidence .*Gap-Filling phase/i, 'Looking for missing evidence'],
  [/^Searching for evidence .*Verification phase/i, 'Double-checking the evidence'],
  [/^Evaluating evidence coverage/i, 'Checking what the evidence covers'],
  [/^Synthesizing final answer/i, 'Writing your answer'],
  [/^Evaluating response compliance/i, 'Reviewing the answer'],
  [/^Amending response based on compliance feedback/i, 'Improving the answer'],
  [/^Reading attached documents/i, 'Reading attached documents'],
]

export const DOCTORS_DEFAULT_STATUS_WORDS: string = 'Working on your answer'

/** What the doctor sees for a status message from the server. */
export function doctorsStatusWords(serverMessage: string | null | undefined): string {
  if (!serverMessage) {
    return DOCTORS_DEFAULT_STATUS_WORDS
  }
  const trimmed: string = serverMessage.trim()
  const match: readonly [RegExp, string] | undefined = STATUS_WORDS.find(
    ([pattern]: readonly [RegExp, string]): boolean => pattern.test(trimmed),
  )
  return match ? match[1] : DOCTORS_DEFAULT_STATUS_WORDS
}
