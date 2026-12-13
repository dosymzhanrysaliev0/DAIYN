function normalizedPrompt(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\d+/gu, "0")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

function charTrigrams(value) {
  const text = normalizedPrompt(value);
  const grams = new Set();
  for (let index = 0; index <= text.length - 3; index += 1) grams.add(text.slice(index, index + 3));
  return grams;
}

function trigramSimilarity(left, right) {
  const a = charTrigrams(left);
  const b = charTrigrams(right);
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const gram of a) if (b.has(gram)) intersection += 1;
  return (2 * intersection) / (a.size + b.size);
}

export function findSimilarPrompts(questions, { threshold = 0.72, excludeSameVariant = false } = {}) {
  if (!Array.isArray(questions) || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new RangeError("Prompt similarity options are invalid.");
  }
  const candidates = [];
  for (let left = 0; left < questions.length; left += 1) {
    for (let right = left + 1; right < questions.length; right += 1) {
      const first = questions[left];
      const second = questions[right];
      if (excludeSameVariant && Number.isInteger(first.practiceVariant) && first.practiceVariant === second.practiceVariant) continue;
      const similarity = trigramSimilarity(first.prompt, second.prompt);
      if (similarity < threshold) continue;
      candidates.push({
        leftId: first.id,
        rightId: second.id,
        similarity: Number(similarity.toFixed(3)),
        leftPrompt: first.prompt,
        rightPrompt: second.prompt,
      });
    }
  }
  return candidates.sort((left, right) => right.similarity - left.similarity
    || left.leftId.localeCompare(right.leftId)
    || left.rightId.localeCompare(right.rightId));
}
