/**
 * Fence markers the talent_search_rerank v2 prompt wraps untrusted sections in.
 * Candidates control the text INSIDE the fence, so without neutralising the
 * markers a bio could close the fence early and write what looks like a fresh
 * instruction block (hunt 2026-11-11, AI-08).
 */
const RERANK_FENCE_MARKERS = /<<<(?:JOB_SEARCH|CANDIDATE_LIST)|JOB_SEARCH|CANDIDATE_LIST/g;

export function neutraliseRerankFenceMarkers(value: string | null | undefined): string {
  return String(value ?? '').replace(RERANK_FENCE_MARKERS, '[redacted]');
}
