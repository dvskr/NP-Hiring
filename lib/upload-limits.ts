/**
 * Shared upload limits for resume and document submissions across web and guest apply routes.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_UPLOAD_LABEL = '5 MB';
const MAX_MULTIPART_OVERHEAD = 512 * 1024;

export function declaresOversizedUpload(contentLengthHeader: string | null): boolean {
  if (!contentLengthHeader) return false;
  const bytes = Number(contentLengthHeader);
  return Number.isFinite(bytes) && bytes > MAX_UPLOAD_BYTES + MAX_MULTIPART_OVERHEAD;
}
