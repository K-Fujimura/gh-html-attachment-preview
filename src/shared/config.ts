/**
 * Static configuration shared across the content script, background worker,
 * and unit tests.
 *
 * Why one module: the detection rules and fetch limits must stay identical in
 * every context. Divergent copies would let the content script add a button
 * for a link the background later refuses to fetch, which reads as a silent
 * failure to the reviewer.
 */

/** Maximum size (bytes) of an attachment we are willing to fetch and preview. */
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5MB

/**
 * Host suffixes allowed to serve HTML attachments.
 *
 * `github.com` serves the comment page and the `/user-attachments/...`
 * redirect; `*.githubusercontent.com` serves the signed object that the
 * redirect points at. We never fetch arbitrary third-party hosts with the
 * user's GitHub session cookies.
 *
 * GitHub Enterprise Server: append the GHE host here (e.g.
 * "github.example.com") and mirror it in `host_permissions` and the content
 * script `matches` in manifest.json.
 */
export const ALLOWED_HOST_SUFFIXES: readonly string[] = Object.freeze([
  "github.com",
  "githubusercontent.com",
]);

/** File extensions we treat as previewable HTML. */
export const HTML_EXTENSIONS: readonly string[] = Object.freeze([
  ".html",
  ".htm",
]);
