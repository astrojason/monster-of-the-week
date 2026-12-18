import { describe, it, expect, vi, afterEach } from "vitest";
import { readAsDataUrl } from "./imageData";

afterEach(() => vi.unstubAllGlobals());

describe("readAsDataUrl", () => {
  it("reads a file as a data URL", async () => {
    expect(await readAsDataUrl(new File(["hi"], "a.png", { type: "image/png" }))).toBe("data:image/png;base64,aGk=");
  });

  it("rejects with the reader's error instead of silently never finishing", async () => {
    class FailingReader {
      error = new Error("disk unreadable");
      onerror: (() => void) | null = null;
      onload: (() => void) | null = null;
      readAsDataURL() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal("FileReader", FailingReader);
    await expect(readAsDataUrl(new File(["x"], "a.png"))).rejects.toThrow("disk unreadable");
  });
});
