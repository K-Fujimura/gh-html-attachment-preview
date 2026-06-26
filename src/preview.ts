/**
 * Preview page (privileged extension page).
 *
 * Reads the stored attachment from `chrome.storage.session`, shows metadata,
 * and hands the HTML to the sandboxed iframe for rendering. This page is the
 * only context with both storage access and a DOM, so it brokers between the
 * background's stored record and the script-isolated sandbox.
 */

import {
  type RenderMessage,
  type SandboxReadyMessage,
} from "./shared/messages";
import { storageKeyFor, type StoredPreview } from "./shared/storage";

const SANDBOX_PAGE = "./sandbox.html";
const LOG_PREFIX = "[gh-html-preview]";

function text(value: string): Text {
  return document.createTextNode(value);
}

function renderError(container: HTMLElement, message: string): void {
  container.replaceChildren();
  const div = document.createElement("div");
  div.className = "error";
  div.append(text(message));
  container.append(div);
}

function renderMeta(container: HTMLElement, record: StoredPreview): void {
  container.replaceChildren();

  const title = document.createElement("div");
  title.className = "title";
  title.append(text(record.filename));

  const list = document.createElement("dl");

  const sourceLink = document.createElement("a");
  sourceLink.href = record.url;
  sourceLink.target = "_blank";
  sourceLink.rel = "noreferrer";
  sourceLink.append(text(record.url));

  const rows: Array<[string, Node]> = [
    ["Source", sourceLink],
    ["Fetched", text(formatTimestamp(record.fetchedAt))],
  ];
  for (const [label, value] of rows) {
    const dt = document.createElement("dt");
    dt.append(text(label));
    const dd = document.createElement("dd");
    dd.append(value);
    list.append(dt, dd);
  }

  const notice = document.createElement("div");
  notice.className = "notice";
  notice.append(
    text("Scripts run in an isolated sandbox (no network, cookies, or modals)."),
  );

  container.append(title, list, notice);
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

function isSandboxReady(value: unknown): value is SandboxReadyMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as SandboxReadyMessage).type === "SANDBOX_READY"
  );
}

async function main(): Promise<void> {
  const meta = document.getElementById("meta");
  const frame = document.getElementById("frame");
  if (!(meta instanceof HTMLElement) || !(frame instanceof HTMLIFrameElement)) {
    console.error(`${LOG_PREFIX} preview page is missing required elements`);
    return;
  }

  const id = new URLSearchParams(location.search).get("id");
  if (!id) {
    renderError(meta, "Missing preview id in the URL.");
    return;
  }

  let record: StoredPreview | undefined;
  try {
    const key = storageKeyFor(id);
    const data = await chrome.storage.session.get(key);
    record = data[key] as StoredPreview | undefined;
  } catch (error) {
    console.error(`${LOG_PREFIX} failed to read stored preview`, error);
    renderError(meta, "Failed to read the stored preview.");
    return;
  }

  if (!record) {
    renderError(
      meta,
      "This preview is no longer available (the browser session may have ended). Re-open it from GitHub.",
    );
    return;
  }

  renderMeta(meta, record);

  // Wait for the sandbox to signal readiness before sending the HTML, so the
  // message is never lost to a race with the iframe's script registration.
  window.addEventListener("message", (event: MessageEvent) => {
    if (event.source !== frame.contentWindow) return;
    if (!isSandboxReady(event.data)) return;
    const message: RenderMessage = { type: "RENDER_HTML", html: record.html };
    frame.contentWindow?.postMessage(message, "*");
  });

  frame.src = SANDBOX_PAGE;
}

void main();
