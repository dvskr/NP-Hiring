/**
 * The one size limit for a document a person uploads: a resume, a cover
 * letter, a message attachment, or a resume for the free checker.
 *
 * The host refuses a request body over 4.5 MB before any route runs, with a
 * bare error page the forms cannot explain. The file limit sits under that
 * with room for the multipart form around the file, so a file the browser
 * lets through always reaches the route, and the route's own message is the
 * one a person sees.
 *
 * Imported by client components as well as routes: keep it free of Node and
 * server imports.
 */

const MEGABYTE = 1024 * 1024;

/** The host's cap on a function request body (Vercel: 4.5 MB). */
export const HOST_REQUEST_BODY_LIMIT_BYTES: number = 4.5 * MEGABYTE;

/** The largest file a person may upload, in megabytes. */
export const MAX_UPLOAD_MB = 4;

/** The largest file a person may upload, in bytes. */
export const MAX_UPLOAD_BYTES: number = MAX_UPLOAD_MB * MEGABYTE;

/** The limit as the forms and error messages say it. */
export const MAX_UPLOAD_LABEL = `${MAX_UPLOAD_MB} MB`;

/** Room for the multipart boundaries and the small fields beside the file. */
export const UPLOAD_FORM_ALLOWANCE_BYTES: number = 64 * 1024;

/** The largest request body an upload route reads: the file plus its form. */
export const MAX_UPLOAD_REQUEST_BYTES: number = MAX_UPLOAD_BYTES + UPLOAD_FORM_ALLOWANCE_BYTES;

/**
 * True when a request's content-length header says its body is longer than an
 * upload route reads. A missing or unreadable length is not proof of anything:
 * the route still checks the file's own size after reading the form.
 */
export function declaresOversizedUpload(contentLength: string | null): boolean {
  const declared = Number(contentLength);
  return Number.isFinite(declared) && declared > MAX_UPLOAD_REQUEST_BYTES;
}
