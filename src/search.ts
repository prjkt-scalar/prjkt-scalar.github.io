const LETTERS = /[\p{L}\p{N}]+/gu;

export function toPatterns(query: string) {
  return (query.match(LETTERS) ?? []).map(
    (word) => new RegExp([...word].join('[^\\p{L}\\p{N}\\n]*'), 'giu'),
  );
}

export const matches = (text: string, patterns: RegExp[]) =>
  patterns.every((pattern) => text.search(pattern) >= 0);

export function highlight(nodes: Text[], patterns: RegExp[]) {
  if (!('highlights' in CSS)) return;
  const highlight = new Highlight();
  for (const node of nodes) {
    for (const match of patterns.flatMap((pattern) => [...node.data.matchAll(pattern)])) {
      const range = new Range();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      highlight.add(range);
    }
  }
  CSS.highlights.set('match', highlight);
}
