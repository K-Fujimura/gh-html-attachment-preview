/**
 * Content script injected into GitHub PR / Issue pages.
 *
 * Responsibilities:
 *  - Find `.html`/`.htm` attachment links in comments.
 *  - Add a "Preview HTML" button next to each.
 *  - Re-scan as GitHub mutates the DOM (lazy-loaded comments, edits, navigation).
 *  - Forward the click to the background worker, which does the privileged fetch.
 *
 * The content script never fetches the attachment or renders its HTML; that
 * keeps untrusted markup out of the GitHub page's DOM and origin.
 */

import { hasHtmlExtension, isHtmlAttachmentLink } from "./shared/detect";
import {
  type PreviewRequest,
  type PreviewResponse,
} from "./shared/messages";

const PROCESSED_ATTR = "data-ghhp-processed";
const BUTTON_CLASS = "ghhp-preview-button";
const ERROR_CLASS = "ghhp-error";
const LOG_PREFIX = "[gh-html-preview]";

const STYLE = `
.${BUTTON_CLASS} {
  margin-left: 6px;
  padding: 0 8px;
  height: 22px;
  font-size: 12px;
  line-height: 20px;
  vertical-align: middle;
  /* Use Primer button tokens so foreground/background track the theme together
     (plain bg/fg tokens can invert contrast on hover and hide the label). */
  color: var(--button-default-fgColor-rest, var(--fgColor-default, #1f2328));
  background-color: var(--button-default-bgColor-rest, var(--bgColor-default, #f6f8fa));
  border: 1px solid var(--button-default-borderColor-rest, var(--borderColor-default, rgba(31, 35, 40, 0.15)));
  border-radius: 6px;
  cursor: pointer;
}
.${BUTTON_CLASS}:hover {
  background-color: var(--button-default-bgColor-hover, #f3f4f6);
  border-color: var(--button-default-borderColor-hover, var(--borderColor-default, rgba(31, 35, 40, 0.15)));
}
.${BUTTON_CLASS}:disabled { cursor: default; opacity: 0.7; }
.${ERROR_CLASS} {
  margin-left: 6px;
  font-size: 12px;
  color: var(--fgColor-danger, #cf222e);
}
`;

function injectStyleOnce(): void {
  const id = "ghhp-style";
  if (document.getElementById(id)) return;
  const style = document.createElement("style");
  style.id = id;
  style.textContent = STYLE;
  document.head.append(style);
}

/** Best-effort filename for display: prefer the link text, fall back to the URL. */
function filenameFromAnchor(anchor: HTMLAnchorElement): string {
  const text = anchor.textContent?.trim() ?? "";
  if (hasHtmlExtension(text)) return text;
  try {
    const segments = new URL(anchor.href).pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1];
    return last ? decodeURIComponent(last) : "attachment.html";
  } catch {
    return "attachment.html";
  }
}

function showError(button: HTMLButtonElement, message: string): void {
  console.warn(`${LOG_PREFIX} ${message}`);
  button.textContent = "Preview HTML";
  button.title = message;

  const sibling = button.nextElementSibling;
  const note =
    sibling instanceof HTMLElement && sibling.classList.contains(ERROR_CLASS)
      ? sibling
      : (() => {
          const span = document.createElement("span");
          span.className = ERROR_CLASS;
          button.after(span);
          return span;
        })();
  note.textContent = message;
}

function clearError(button: HTMLButtonElement): void {
  button.removeAttribute("title");
  const sibling = button.nextElementSibling;
  if (sibling instanceof HTMLElement && sibling.classList.contains(ERROR_CLASS)) {
    sibling.remove();
  }
}

async function onPreviewClick(
  anchor: HTMLAnchorElement,
  button: HTMLButtonElement,
): Promise<void> {
  clearError(button);
  button.disabled = true;
  button.textContent = "Previewing...";

  const request: PreviewRequest = {
    type: "PREVIEW_HTML",
    url: anchor.href,
    filename: filenameFromAnchor(anchor),
  };

  try {
    const response = (await chrome.runtime.sendMessage(
      request,
    )) as PreviewResponse | undefined;
    if (response?.ok) {
      button.textContent = "Preview HTML";
    } else {
      showError(button, response?.error ?? "Preview failed.");
    }
  } catch (error) {
    console.error(`${LOG_PREFIX} messaging failed`, error);
    showError(button, "Preview failed (extension messaging error). Reload the page and retry.");
  } finally {
    button.disabled = false;
  }
}

function createPreviewButton(anchor: HTMLAnchorElement): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = BUTTON_CLASS;
  button.textContent = "Preview HTML";
  button.addEventListener("click", (event) => {
    event.preventDefault();
    void onPreviewClick(anchor, button);
  });
  return button;
}

/**
 * Examine one anchor and decorate it if it is an unprocessed HTML attachment.
 * Every examined anchor is marked processed (matching or not) so repeated
 * mutation-driven scans stay cheap; GitHub does not repurpose existing anchors.
 */
function maybeDecorate(anchor: HTMLAnchorElement): void {
  if (anchor.hasAttribute(PROCESSED_ATTR)) return;
  anchor.setAttribute(PROCESSED_ATTR, "true");

  if (!isHtmlAttachmentLink(anchor.href, anchor.textContent ?? "")) return;
  anchor.after(createPreviewButton(anchor));
}

function scan(root: ParentNode): void {
  if (root instanceof HTMLAnchorElement) maybeDecorate(root);
  root
    .querySelectorAll<HTMLAnchorElement>("a[href]")
    .forEach((anchor) => maybeDecorate(anchor));
}

function start(): void {
  injectStyleOnce();
  scan(document.body);

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement) scan(node);
      });
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

start();
