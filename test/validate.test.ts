import { describe, expect, it } from "vitest";
import { validateFetchResponse } from "../src/shared/validate";

const base = {
  status: 200,
  contentType: "text/html",
  byteLength: 1024,
} as const;

describe("validateFetchResponse", () => {
  it("accepts a normal small HTML response", () => {
    expect(validateFetchResponse(base)).toEqual({ ok: true });
  });

  it("accepts octet-stream (GitHub's common attachment content-type)", () => {
    expect(
      validateFetchResponse({ ...base, contentType: "application/octet-stream" }),
    ).toEqual({ ok: true });
  });

  it("accepts a missing content-type", () => {
    expect(validateFetchResponse({ ...base, contentType: null })).toEqual({
      ok: true,
    });
  });

  it("reports 401/403 as an authorization problem", () => {
    const r401 = validateFetchResponse({ ...base, status: 401 });
    const r403 = validateFetchResponse({ ...base, status: 403 });
    expect(r401.ok).toBe(false);
    expect(r403.ok).toBe(false);
    if (!r401.ok) expect(r401.reason).toMatch(/authorized/i);
  });

  it("reports 404 distinctly", () => {
    const r = validateFetchResponse({ ...base, status: 404 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/not found/i);
  });

  it("rejects other non-2xx statuses", () => {
    const r = validateFetchResponse({ ...base, status: 500 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/HTTP 500/);
  });

  it("rejects an empty body", () => {
    const r = validateFetchResponse({ ...base, byteLength: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/empty/i);
  });

  it("rejects bodies over the size limit", () => {
    const r = validateFetchResponse({
      ...base,
      byteLength: 10,
      maxBytes: 5,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/too large/i);
  });

  it("accepts a body exactly at the limit", () => {
    expect(
      validateFetchResponse({ ...base, byteLength: 5, maxBytes: 5 }),
    ).toEqual({ ok: true });
  });

  it("rejects clearly binary media content-types", () => {
    for (const ct of ["image/png", "application/pdf", "application/zip"]) {
      const r = validateFetchResponse({ ...base, contentType: ct });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toMatch(/does not look like HTML/i);
    }
  });
});
