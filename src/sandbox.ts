/**
 * Sandboxed renderer.
 *
 * This page is declared under `sandbox.pages` in the manifest, so Chrome loads
 * it with the `content_security_policy.sandbox` policy: an opaque origin
 * (no `allow-same-origin`) that cannot reach GitHub cookies or the extension
 * APIs, and `default-src 'none'` / `connect-src 'none'` that block all network
 * access. Inline scripts in the attachment run, but in this isolated context.
 *
 * It receives the attachment HTML from the preview page via postMessage and
 * writes it into the document. `document.write` is required (rather than
 * `innerHTML`) so that inline `<script>` tags in the attachment execute.
 */

import {
  type RenderMessage,
  type SandboxReadyMessage,
} from "./shared/messages";

let rendered = false;

function isRenderMessage(value: unknown): value is RenderMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as RenderMessage).type === "RENDER_HTML" &&
    typeof (value as RenderMessage).html === "string"
  );
}

window.addEventListener("message", (event: MessageEvent) => {
  if (!isRenderMessage(event.data)) return;
  if (rendered) return; // render at most once; document.write replaces this script
  rendered = true;

  document.open();
  document.write(event.data.html);
  document.close();
});

// Announce readiness only after the listener above is registered, so the
// preview page never posts the HTML before we can receive it.
const ready: SandboxReadyMessage = { type: "SANDBOX_READY" };
window.parent.postMessage(ready, "*");
