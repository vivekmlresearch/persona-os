export function evaluate(question, value, model, ms) {
  const u = value.usage || {};
  const text = value.answer || "";
  const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
  const terms = [...new Set(words(question))].filter(
    (t) =>
      !"the and for you are about give what show please with from this that how can send email pick best three"
        .split(" ")
        .includes(t),
  );
  const response = new Set(words(text));
  const refs = value.papers || value.results;
  const cited = new Set(
    [...text.matchAll(/\[(\d+)\]/g)]
      .map((m) => Number(m[1]))
      .filter((n) => n > 0 && n <= refs?.length),
  );
  const status = value.error
    ? "Failed"
    : value.notice
      ? "Fallback"
      : /cannot fulfill|unable to fulfill|knowledge cutoff|do not have access/i.test(
            text,
          )
        ? "Review"
        : value.requested > refs?.length
          ? "Partial"
          : "Complete";
  return {
    model,
    question: question.slice(0, 90),
    status,
    ms: Math.round(ms),
    input: u.input ?? null,
    output: u.output ?? null,
    inferenceMs: u.inferenceMs || null,
    speed:
      u.inferenceMs && u.output
        ? +((1000 * u.output) / u.inferenceMs).toFixed(1)
        : null,
    coverage:
      text && terms.length
        ? Math.round(
            (100 * terms.filter((t) => response.has(t)).length) / terms.length,
          )
        : null,
    citations: refs?.length && text ? cited.size + "/" + refs.length : null,
    words: text.trim() ? text.trim().split(/\s+/).length : 0,
  };
}
