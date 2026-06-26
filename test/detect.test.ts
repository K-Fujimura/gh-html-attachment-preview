import { describe, expect, it } from "vitest";
import {
  hasHtmlExtension,
  isAllowedHost,
  isHtmlAttachmentLink,
} from "../src/shared/detect";

describe("hasHtmlExtension", () => {
  it("accepts .html and .htm, case-insensitively", () => {
    expect(hasHtmlExtension("report.html")).toBe(true);
    expect(hasHtmlExtension("report.htm")).toBe(true);
    expect(hasHtmlExtension("REPORT.HTML")).toBe(true);
  });

  it("ignores query strings and fragments", () => {
    expect(hasHtmlExtension("report.html?token=abc")).toBe(true);
    expect(hasHtmlExtension("https://x/report.html#section")).toBe(true);
  });

  it("rejects other extensions", () => {
    expect(hasHtmlExtension("notes.txt")).toBe(false);
    expect(hasHtmlExtension("diagram.pdf")).toBe(false);
    expect(hasHtmlExtension("page.html.txt")).toBe(false);
    expect(hasHtmlExtension("")).toBe(false);
  });
});

describe("isAllowedHost", () => {
  it("accepts github.com and its subdomains", () => {
    expect(isAllowedHost("https://github.com/a/b/files/1/x.html")).toBe(true);
    expect(isAllowedHost("https://github.com/user-attachments/files/1/x.html")).toBe(true);
  });

  it("accepts githubusercontent.com subdomains", () => {
    expect(isAllowedHost("https://objects.githubusercontent.com/x")).toBe(true);
    expect(isAllowedHost("https://raw.githubusercontent.com/x")).toBe(true);
  });

  it("rejects look-alike and unrelated hosts", () => {
    expect(isAllowedHost("https://github.com.evil.com/x.html")).toBe(false);
    expect(isAllowedHost("https://notgithub.com/x.html")).toBe(false);
    expect(isAllowedHost("https://example.com/x.html")).toBe(false);
  });

  it("rejects unparsable input", () => {
    expect(isAllowedHost("not a url")).toBe(false);
    expect(isAllowedHost("")).toBe(false);
  });

  it("honors a custom allow-list (GitHub Enterprise)", () => {
    expect(
      isAllowedHost("https://github.example.com/a/b/x.html", [
        "github.example.com",
      ]),
    ).toBe(true);
    expect(
      isAllowedHost("https://github.com/a/b/x.html", ["github.example.com"]),
    ).toBe(false);
  });
});

describe("isHtmlAttachmentLink", () => {
  it("accepts an HTML attachment on an allowed host", () => {
    expect(
      isHtmlAttachmentLink(
        "https://github.com/user-attachments/files/1/report.html",
        "report.html",
      ),
    ).toBe(true);
  });

  it("accepts when only the link text carries the extension", () => {
    expect(
      isHtmlAttachmentLink(
        "https://github.com/user-attachments/files/1/9f3a",
        "report.html",
      ),
    ).toBe(true);
  });

  it("rejects HTML on a disallowed host", () => {
    expect(
      isHtmlAttachmentLink("https://evil.com/report.html", "report.html"),
    ).toBe(false);
  });

  it("rejects non-HTML attachments", () => {
    expect(
      isHtmlAttachmentLink(
        "https://github.com/user-attachments/files/1/notes.txt",
        "notes.txt",
      ),
    ).toBe(false);
  });

  it("rejects empty hrefs", () => {
    expect(isHtmlAttachmentLink("", "report.html")).toBe(false);
  });
});
