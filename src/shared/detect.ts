import { ALLOWED_HOST_SUFFIXES, HTML_EXTENSIONS } from "./config";

/**
 * Pure link-detection helpers.
 *
 * These run in the content script but are kept side-effect free so they can be
 * unit tested without a DOM.
 */

/** Strip a query string and fragment, returning the lowercased remainder. */
function withoutQueryOrHash(value: string): string {
  return value.toLowerCase().split(/[?#]/, 1)[0];
}

/**
 * True when `value` (an href or visible link text) ends with `.html`/`.htm`,
 * ignoring any query string or fragment.
 */
export function hasHtmlExtension(value: string): boolean {
  const trimmed = withoutQueryOrHash(value.trim());
  return HTML_EXTENSIONS.some((ext) => trimmed.endsWith(ext));
}

/**
 * True when `rawUrl`'s host equals, or is a subdomain of, one of the allowed
 * host suffixes. Anything that fails URL parsing is rejected.
 */
export function isAllowedHost(
  rawUrl: string,
  allowedSuffixes: readonly string[] = ALLOWED_HOST_SUFFIXES,
): boolean {
  let host: string;
  try {
    host = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return false;
  }
  return allowedSuffixes.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
}

/**
 * Decide whether an anchor points at a previewable HTML attachment.
 *
 * Per spec, the primary signal is the `.html`/`.htm` extension on either the
 * href or the visible link text. We additionally require an allowed host so we
 * never fetch arbitrary third-party URLs with the user's GitHub cookies.
 */
export function isHtmlAttachmentLink(
  href: string,
  linkText: string,
  allowedSuffixes: readonly string[] = ALLOWED_HOST_SUFFIXES,
): boolean {
  if (!href) return false;
  if (!isAllowedHost(href, allowedSuffixes)) return false;
  return hasHtmlExtension(href) || hasHtmlExtension(linkText);
}
