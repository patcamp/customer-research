const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "has",
  "he",
  "in",
  "is",
  "it",
  "its",
  "of",
  "on",
  "that",
  "the",
  "to",
  "was",
  "were",
  "will",
  "with",
  "this",
  "our",
  "your",
  "they",
]);

export function normalizeText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function tokenize(value: string) {
  return normalizeText(value.toLowerCase())
    .split(/[^a-z0-9]+/g)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

export function embedText(value: string, dimensions = 48) {
  const vector = Array.from({ length: dimensions }, () => 0);
  const tokens = tokenize(value);
  if (tokens.length === 0) {
    return vector;
  }

  for (const token of tokens) {
    let hash = 0;
    for (let i = 0; i < token.length; i += 1) {
      hash = (hash * 31 + token.charCodeAt(i)) % dimensions;
    }
    vector[Math.abs(hash)] += 1;
  }

  const norm = Math.sqrt(vector.reduce((sum, item) => sum + item * item, 0)) || 1;
  return vector.map((item) => item / norm);
}

export function cosineSimilarity(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) {
    return 0;
  }
  return dot / Math.sqrt(na * nb);
}

export function summarizeCluster(label: string, examples: string[]) {
  const topExample = examples[0] ?? "No evidence provided.";
  return `${label}. Customers repeatedly mention: "${topExample.slice(0, 160)}"`;
}

export function clusterLabel(texts: string[]) {
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const token of tokenize(text)) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  const topTerms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([term]) => term);
  if (topTerms.length === 0) {
    return "General feedback";
  }
  return topTerms.map((word) => word[0].toUpperCase() + word.slice(1)).join(" / ");
}

export function estimateSentiment(text: string) {
  const lower = text.toLowerCase();
  const positives = ["good", "great", "love", "easy", "smooth", "fast", "helpful"];
  const negatives = ["bad", "broken", "slow", "hard", "difficult", "frustrating", "issue", "bug"];
  let score = 0;
  for (const p of positives) {
    if (lower.includes(p)) {
      score += 1;
    }
  }
  for (const n of negatives) {
    if (lower.includes(n)) {
      score -= 1;
    }
  }
  return Math.max(-1, Math.min(1, score / 3));
}
