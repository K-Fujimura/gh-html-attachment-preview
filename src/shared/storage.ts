/**
 * Shape and key helpers for previews held in `chrome.storage.session`.
 *
 * Session storage is cleared when the browser closes, satisfying the
 * "no persistent storage" security requirement. Keeping the key prefix and the
 * record type here lets the background (writer) and preview page (reader) agree
 * without importing each other.
 */

/** Prefix for every stored preview key, so we can enumerate/evict them. */
export const STORAGE_PREFIX = "preview:";

/** How many previews to retain before evicting the oldest, to bound memory. */
export const MAX_STORED_PREVIEWS = 20;

/** Build the storage key for a preview id. */
export function storageKeyFor(id: string): string {
  return `${STORAGE_PREFIX}${id}`;
}

/** A single attachment captured for preview. */
export interface StoredPreview {
  readonly html: string;
  readonly filename: string;
  readonly url: string;
  /** ISO-8601 timestamp of when the attachment was fetched. */
  readonly fetchedAt: string;
}
