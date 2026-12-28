const LETTERS = /[\p{L}\p{N}]+/gu;

/** Returns a pattern for each word, which skips spaces and dashes in the text. */
export function toPatterns(query: string) {
  return (query.match(LETTERS) ?? []).map(
    (word) => new RegExp([...word].join('[^\\p{L}\\p{N}\\n]*'), 'giu'),
  );
}

export const matches = (text: string, patterns: RegExp[]) =>
  patterns.every((pattern) => text.search(pattern) >= 0);
