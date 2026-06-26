/**
 * Background service worker.
 *
 * Responsibilities:
 *  - Receive preview requests from the content script.
 *  - Fetch the attachment with the user's GitHub session (`credentials:
 *    "include"`). Fetching here (not in the content script) keeps the request
 *    off the GitHub page's origin and lets the extension's host_permissions
 *    bypass CORS.
 *  - Validate the response (HTTP status, size, content-type).
 *  - Store the HTML in `chrome.storage.session` (cleared on browser close).
 *  - Open the preview page in a new tab.
 */

import { MAX_ATTACHMENT_BYTES } from "./shared/config";
import { formatBytes } from "./shared/format";
import {
  isPreviewRequest,
  type PreviewResponse,
} from "./shared/messages";
import {
  MAX_STORED_PREVIEWS,
  STORAGE_PREFIX,
  storageKeyFor,
  type StoredPreview,
} from "./shared/storage";
import { validateFetchResponse } from "./shared/validate";

const PREVIEW_PAGE_PATH = "src/preview.html";
const LOG_PREFIX = "[gh-html-preview]";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isPreviewRequest(message)) return false;

  handlePreviewRequest(message.url, message.filename)
    .then(sendResponse)
    .catch((error: unknown) => {
      console.error(`${LOG_PREFIX} unexpected error handling preview`, error);
      sendResponse({
        ok: false,
        error: "Unexpected error while preparing the preview. See the service worker console.",
      } satisfies PreviewResponse);
    });

  // Returning true keeps the message channel open for the async sendResponse.
  return true;
});

async function handlePreviewRequest(
  url: string,
  filename: string,
): Promise<PreviewResponse> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: "include", redirect: "follow" });
  } catch (error) {
    console.error(`${LOG_PREFIX} fetch failed`, { url, error });
    return {
      ok: false,
      error: "Failed to fetch the attachment. Check your network connection and try again.",
    };
  }

  // Reject early when the server declares an oversized body, before buffering.
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_ATTACHMENT_BYTES) {
    console.warn(`${LOG_PREFIX} declared content-length too large`, {
      url,
      declaredLength,
    });
    return {
      ok: false,
      error: `The attachment is too large (${formatBytes(declaredLength)} > ${formatBytes(MAX_ATTACHMENT_BYTES)} limit).`,
    };
  }

  const buffer = await response.arrayBuffer();
  const validation = validateFetchResponse({
    status: response.status,
    contentType: response.headers.get("content-type"),
    byteLength: buffer.byteLength,
  });
  if (!validation.ok) {
    console.warn(`${LOG_PREFIX} response rejected`, {
      url,
      status: response.status,
      reason: validation.reason,
    });
    return { ok: false, error: validation.reason };
  }

  const record: StoredPreview = {
    html: new TextDecoder("utf-8").decode(buffer),
    filename,
    url,
    fetchedAt: new Date().toISOString(),
  };
  const id = crypto.randomUUID();

  try {
    await chrome.storage.session.set({ [storageKeyFor(id)]: record });
    await evictOldPreviews();
  } catch (error) {
    console.error(`${LOG_PREFIX} failed to store preview`, error);
    return {
      ok: false,
      error: "Failed to store the preview (it may exceed the session storage quota).",
    };
  }

  try {
    await chrome.tabs.create({
      url: chrome.runtime.getURL(`${PREVIEW_PAGE_PATH}?id=${id}`),
    });
  } catch (error) {
    console.error(`${LOG_PREFIX} failed to open preview tab`, error);
    // Roll back the stored record so we do not leak it for a tab that never opened.
    await chrome.storage.session.remove(storageKeyFor(id)).catch(() => undefined);
    return { ok: false, error: "Failed to open a new tab for the preview." };
  }

  return { ok: true, id };
}

/**
 * Keep at most {@link MAX_STORED_PREVIEWS} records, evicting the oldest by
 * `fetchedAt`. Bounds session memory if the reviewer opens many previews.
 */
async function evictOldPreviews(): Promise<void> {
  const all = await chrome.storage.session.get(null);
  const previews = Object.entries(all).filter(([key]) =>
    key.startsWith(STORAGE_PREFIX),
  ) as Array<[string, StoredPreview]>;

  if (previews.length <= MAX_STORED_PREVIEWS) return;

  const sortedOldestFirst = [...previews].sort((a, b) =>
    a[1].fetchedAt.localeCompare(b[1].fetchedAt),
  );
  const evictKeys = sortedOldestFirst
    .slice(0, previews.length - MAX_STORED_PREVIEWS)
    .map(([key]) => key);
  await chrome.storage.session.remove(evictKeys);
}
