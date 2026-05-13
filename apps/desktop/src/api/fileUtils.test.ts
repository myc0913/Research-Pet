import { describe, it, expect } from "vitest";
import { computeFileSha256 } from "./fileUtils";

describe("computeFileSha256", () => {
  it("computes correct SHA256 for a small file", async () => {
    const content = new Uint8Array([72, 101, 108, 108, 111]); // "Hello"
    const file = new File([content], "test.txt");
    const hash = await computeFileSha256(file);
    // SHA256 of "Hello" is 185f8db32271fe25f561a6fc938b2e264306ec304eda518007d1764826381969
    expect(hash).toBe(
      "185f8db32271fe25f561a6fc938b2e264306ec304eda518007d1764826381969",
    );
  });

  it("computes correct SHA256 for an empty file", async () => {
    const file = new File([new Uint8Array(0)], "empty.txt");
    const hash = await computeFileSha256(file);
    // SHA256 of empty is e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
    expect(hash).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("returns different hashes for different content", async () => {
    const file1 = new File(["aaa"], "a.txt");
    const file2 = new File(["bbb"], "b.txt");
    const hash1 = await computeFileSha256(file1);
    const hash2 = await computeFileSha256(file2);
    expect(hash1).not.toBe(hash2);
  });

  it("returns same hash for identical content with different names", async () => {
    const content = new Uint8Array([1, 2, 3, 4, 5]);
    const file1 = new File([content], "first.pdf");
    const file2 = new File([content], "second.pdf");
    const hash1 = await computeFileSha256(file1);
    const hash2 = await computeFileSha256(file2);
    expect(hash1).toBe(hash2);
  });

  it("returns 64-character hex string", async () => {
    const file = new File(["test content"], "test.pdf");
    const hash = await computeFileSha256(file);
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("handles PDF-like content", async () => {
    // Create a valid PDF header followed by dummy content
    const pdfContent = new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 10, 1, 2, 3,
    ]);
    const file = new File([pdfContent], "test.pdf", {
      type: "application/pdf",
    });
    const hash = await computeFileSha256(file);
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});
