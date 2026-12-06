/**
 * Token-aware text chunker for RAG indexing.
 * Approximates ~4 characters per token (standard for English / Markdown / code),
 * targeting ~500 tokens per chunk with ~80 tokens of overlap.
 */

export interface ChunkOptions {
  /** Target chunk size in approximate tokens (default: 500). */
  targetTokens?: number;
  /** Overlap between adjacent chunks in approximate tokens (default: 80). */
  overlapTokens?: number;
  /** Characters per token heuristic (default: 4). */
  charsPerToken?: number;
}

const DEFAULT_TARGET_TOKENS = 500;
const DEFAULT_OVERLAP_TOKENS = 80;
const DEFAULT_CHARS_PER_TOKEN = 4;

/**
 * Splits normalized text into overlapping chunks suitable for embedding.
 * Prefers splitting on paragraph/sentence/word boundaries when available.
 */
export function chunkText(rawText: string, options: ChunkOptions = {}): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  const charsPerToken = options.charsPerToken ?? DEFAULT_CHARS_PER_TOKEN;
  const maxChars = Math.max(200, (options.targetTokens ?? DEFAULT_TARGET_TOKENS) * charsPerToken);
  const overlapChars = Math.min(
    Math.floor(maxChars / 2),
    Math.max(0, (options.overlapTokens ?? DEFAULT_OVERLAP_TOKENS) * charsPerToken)
  );

  if (normalized.length <= maxChars) {
    return [normalized];
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const remaining = normalized.length - start;
    if (remaining <= maxChars) {
      const tail = normalized.slice(start).trim();
      if (tail) {
        chunks.push(tail);
      }
      break;
    }

    const windowEnd = start + maxChars;
    const minBreak = start + Math.floor(maxChars * 0.6);
    const splitAt = findNaturalBreak(normalized, minBreak, windowEnd);

    const chunk = normalized.slice(start, splitAt).trim();
    if (chunk) {
      chunks.push(chunk);
    }

    const nextStart = Math.max(start + 1, splitAt - overlapChars);
    start = advanceToWordBoundary(normalized, nextStart, splitAt);
  }

  return chunks;
}

function findNaturalBreak(text: string, minIndex: number, maxIndex: number): number {
  // 1. Prefer paragraph break
  const paraBreak = text.lastIndexOf('\n\n', maxIndex);
  if (paraBreak >= minIndex) {
    return paraBreak + 2;
  }

  // 2. Single newline
  const lineBreak = text.lastIndexOf('\n', maxIndex);
  if (lineBreak >= minIndex) {
    return lineBreak + 1;
  }

  // 3. Sentence punctuation followed by space
  for (let i = maxIndex; i >= minIndex; i--) {
    const ch = text[i - 1];
    const next = text[i];
    if ((ch === '.' || ch === '!' || ch === '?') && (next === ' ' || next === '\n')) {
      return i;
    }
  }

  // 4. Word space
  const spaceBreak = text.lastIndexOf(' ', maxIndex);
  if (spaceBreak >= minIndex) {
    return spaceBreak + 1;
  }

  // 5. Hard cut fallback
  return maxIndex;
}

function advanceToWordBoundary(text: string, index: number, limit: number): number {
  if (index <= 0 || index >= limit) {
    return index;
  }
  // If we landed mid-word, advance past the partial word so chunks start cleanly
  if (text[index - 1] !== ' ' && text[index - 1] !== '\n') {
    const nextSpace = text.indexOf(' ', index);
    if (nextSpace !== -1 && nextSpace < limit) {
      return nextSpace + 1;
    }
  }
  return index;
}
