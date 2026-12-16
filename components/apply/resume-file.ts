import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from '@/lib/upload-limits';

const RESUME_TYPES: readonly string[] = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export function resumeFileError(file: Pick<File, 'type' | 'size'>): string | null {
  if (!RESUME_TYPES.includes(file.type)) return 'Please upload a PDF or Word document.';
  if (file.size > MAX_UPLOAD_BYTES) return `Resume must be under ${MAX_UPLOAD_LABEL}.`;
  return null;
}
