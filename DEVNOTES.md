# Development notes

Findings for the four pre-implementation questions from the spec. Items 2–4 are
design conclusions that should be **confirmed once on a real private repo**
during manual testing (see README → Manual testing); the expected outcome is
recorded here.

## 1. DOM structure of an HTML attachment link in a comment

Non-image attachments are rendered inside the comment markdown body
(`.comment-body` / `.markdown-body`) as a plain anchor:

```html
<a href="https://github.com/user-attachments/files/<id>/report.html">report.html</a>
```

- Modern uploads use `https://github.com/user-attachments/files/<id>/<filename>`.
- Older uploads used `https://github.com/<owner>/<repo>/files/<id>/<filename>`.
- The visible link text is normally the original filename, so both the href and
  the text end with `.html`/`.htm`.

Because the exact markup/classes change over time, detection deliberately does
**not** depend on GitHub CSS classes. It keys off the robust signals only:
`.html`/`.htm` on the href or link text **and** an allowed host
(`github.com` / `*.githubusercontent.com`). See `src/shared/detect.ts`.

## 2. Can the background service worker fetch with `credentials: "include"`?

Yes. An MV3 background service worker may fetch cross-origin to any host listed
in `host_permissions`, and `credentials: "include"` attaches the browser's
GitHub session cookies. The extension's host permission also bypasses CORS for
those hosts. This is why the fetch happens in the background, not the content
script (a page-context fetch would be subject to the GitHub page's CORS rules
and would expose attachment bytes to the page origin).

## 3. Is the response the HTML body, or a "download" response?

It is the HTML body. GitHub serves attachments with
`Content-Disposition: attachment` and frequently `Content-Type:
application/octet-stream`. `Content-Disposition` only changes how a *navigation*
is handled (download vs. render); a programmatic `fetch()` reads the raw bytes
regardless. That is why `validateFetchResponse` does **not** require
`text/html` and only rejects clearly-binary media types.

Note: `github.com/user-attachments/...` URLs typically `302`-redirect to a
signed `objects.githubusercontent.com` URL. `redirect: "follow"` plus the
`*.githubusercontent.com` host permission handle this transparently.

## 4. Does the logged-in user's session work for private repos?

Yes. `credentials: "include"` reuses the browser's existing GitHub session, so a
reviewer already signed in with access to the private repo can fetch the
attachment with no PAT or extra auth. Missing access surfaces as `401`/`403`,
which the UI reports as "Not authorized — sign in…".

## Security model summary

- Attachment HTML is never inserted into the GitHub page DOM.
- It is rendered only inside `src/sandbox.html`, declared under
  `sandbox.pages`, which runs at an opaque origin (no `allow-same-origin`) and
  under a strict CSP: `default-src 'none'`, `connect-src 'none'` (no network),
  scripts limited to inline (`'unsafe-inline'`, no `'unsafe-eval'`).
- The sandbox token set is `allow-scripts` only — no `allow-modals` (so
  `alert`/`confirm` are suppressed), no `allow-popups`, no `allow-forms`.
- HTML is held in `chrome.storage.session` (cleared on browser close), capped at
  `MAX_STORED_PREVIEWS` records; never persisted to disk.
- Permissions are minimal: `storage`, `tabs`, and host access limited to GitHub
  domains.
