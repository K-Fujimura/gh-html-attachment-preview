/**
 * Message contracts between the extension's contexts.
 *
 * content script  --PreviewRequest-->  background  --PreviewResponse-->  content script
 * preview page    --RenderMessage--->  sandbox iframe
 * sandbox iframe  --SandboxReadyMessage-->  preview page
 */

/** Sent from the content script to the background to request a preview. */
export interface PreviewRequest {
  readonly type: "PREVIEW_HTML";
  readonly url: string;
  readonly filename: string;
}

/** The background's reply to a {@link PreviewRequest}. */
export type PreviewResponse =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly error: string };

/** Sent from the preview page to the sandboxed iframe to render attachment HTML. */
export interface RenderMessage {
  readonly type: "RENDER_HTML";
  readonly html: string;
}

/** Sent from the sandboxed iframe once its message listener is registered. */
export interface SandboxReadyMessage {
  readonly type: "SANDBOX_READY";
}

/** Runtime guard so the background never trusts an arbitrary message shape. */
export function isPreviewRequest(value: unknown): value is PreviewRequest {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<PreviewRequest>;
  return (
    candidate.type === "PREVIEW_HTML" &&
    typeof candidate.url === "string" &&
    typeof candidate.filename === "string"
  );
}
