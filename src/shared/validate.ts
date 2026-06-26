import { MAX_ATTACHMENT_BYTES } from "./config";
import { formatBytes } from "./format";

/** Inputs needed to decide whether a fetched attachment is safe to preview. */
export interface FetchValidationInput {
  readonly status: number;
  readonly contentType: string | null;
  readonly byteLength: number;
  /** Override the size limit; defaults to {@link MAX_ATTACHMENT_BYTES}. */
  readonly maxBytes?: number;
}

export type FetchValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string };

/**
 * Content-type fragments that mean the response is definitely NOT HTML.
 *
 * We intentionally do NOT require `text/html`: GitHub frequently serves
 * attachments as `application/octet-stream` with a download disposition, and
 * rejecting those would block legitimate previews. Detection already required
 * a `.html`/`.htm` extension, so we only reject types that are unambiguously
 * binary media.
 */
const NON_HTML_CONTENT_TYPE_HINTS: readonly string[] = Object.freeze([
  "image/",
  "video/",
  "audio/",
  "application/pdf",
  "application/zip",
]);

/**
 * Validate a fetched attachment response before storing it for preview.
 *
 * Order matters: auth/HTTP errors are reported before size/content checks so
 * the reviewer sees the actionable cause ("sign in") rather than a downstream
 * symptom.
 */
export function validateFetchResponse(
  input: FetchValidationInput,
): FetchValidationResult {
  const max = input.maxBytes ?? MAX_ATTACHMENT_BYTES;

  if (input.status === 401 || input.status === 403) {
    return {
      ok: false,
      reason: `Not authorized (HTTP ${input.status}). Sign in to GitHub with access to this repository, then try again.`,
    };
  }
  if (input.status === 404) {
    return { ok: false, reason: "Attachment not found (HTTP 404)." };
  }
  if (input.status < 200 || input.status >= 300) {
    return { ok: false, reason: `Unexpected response (HTTP ${input.status}).` };
  }
  if (input.byteLength === 0) {
    return { ok: false, reason: "The attachment is empty." };
  }
  if (input.byteLength > max) {
    return {
      ok: false,
      reason: `The attachment is too large (${formatBytes(input.byteLength)} > ${formatBytes(max)} limit).`,
    };
  }

  const contentType = (input.contentType ?? "").toLowerCase();
  if (
    contentType &&
    NON_HTML_CONTENT_TYPE_HINTS.some((hint) => contentType.includes(hint))
  ) {
    return {
      ok: false,
      reason: `The attachment does not look like HTML (content-type: ${input.contentType}).`,
    };
  }

  return { ok: true };
}
