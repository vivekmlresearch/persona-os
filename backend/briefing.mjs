// TextRank on bounded, verbatim excerpts. Titles are the evidence for metadata sources.
export function highlights(records, notes) {
  const sentences = [];
  const seen = new Set();
  for (const [index, r] of records.entries()) {
    const parts = notes
      ? String(r.body || r.title)
          .split(/(?<=[.!?])\s+|\n+/)
          .slice(0, 10)
      : [r.title];
    for (const part of parts) {
      const text = part.trim().slice(0, 320);
      if (!text || seen.has(text)) continue;
      seen.add(text);
      const words = new Set(
        text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [],
      );
      for (const stop of [
        "with",
        "this",
        "that",
        "the",
        "and",
        "for",
        "from",
        "you",
        "are",
        "have",
        "was",
        "will",
        "our",
        "your",
      ])
        words.delete(stop);
      sentences.push({ index, text, words });
    }
  }
  const edges = sentences.map(({ words }, i) => {
    const weights = sentences.map((b, j) => {
      if (i === j || !words.size || !b.words.size) return 0;
      let overlap = 0;
      for (const word of words) if (b.words.has(word)) overlap++;
      return overlap / Math.sqrt(words.size * b.words.size);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    return weights.map((w) => (total ? w / total : 0));
  });
  let scores = sentences.map(() => 1);
  for (let step = 0; step < 18; step++) {
    scores = scores.map(
      (_, i) =>
        0.15 +
        0.85 * edges.reduce((sum, row, j) => sum + scores[j] * row[i], 0),
    );
  }
  const selected = new Map();
  for (const { index, text } of sentences
    .map((s, i) => ({ ...s, score: scores[i] }))
    .sort((a, b) => b.score - a.score)) {
    if (!selected.has(index))
      selected.set(index, "[" + (index + 1) + "] " + text);
    if (selected.size === 3) break;
  }
  return [...selected.values()].join("\n");
}
