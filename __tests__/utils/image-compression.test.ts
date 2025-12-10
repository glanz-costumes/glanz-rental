/**
 * Tests for lib/utils/image-compression.ts
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { compressImage, createPreviewUrl, revokePreviewUrl } from "@/lib/utils/image-compression";
import imageCompression from "browser-image-compression";

// Mock browser-image-compression
vi.mock("browser-image-compression", () => ({
  default: vi.fn(),
}));

describe("compressImage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return original file if size is less than 100KB", async () => {
    const smallFile = new File(["test"], "test.jpg", { type: "image/jpeg" });
    // Mock file size to be less than 100KB
    Object.defineProperty(smallFile, "size", { value: 50 * 1024 });

    const result = await compressImage(smallFile);
    expect(result).toBe(smallFile);
    expect(imageCompression).not.toHaveBeenCalled();
  });

  it("should compress file larger than 100KB", async () => {
    const largeFile = new File(["test"], "test.jpg", { type: "image/jpeg" });
    Object.defineProperty(largeFile, "size", { value: 200 * 1024 });

    const compressedFile = new File(["compressed"], "compressed.jpg", { type: "image/jpeg" });
    (imageCompression as any).mockResolvedValue(compressedFile);

    const result = await compressImage(largeFile);
    expect(result).toBe(compressedFile);
    expect(imageCompression).toHaveBeenCalledWith(largeFile, expect.objectContaining({
      maxSizeMB: 0.15,
      maxWidthOrHeight: 1024,
      useWebWorker: true,
    }));
  });

  it("should handle compression timeout", async () => {
    const largeFile = new File(["test"], "test.jpg", { type: "image/jpeg" });
    Object.defineProperty(largeFile, "size", { value: 200 * 1024 });

    // Mock compression to never resolve (simulating timeout)
    (imageCompression as any).mockImplementation(() => new Promise(() => {}));

    // Use fake timers to trigger timeout
    vi.useFakeTimers();
    const compressionPromise = compressImage(largeFile);
    
    // Fast-forward past timeout
    vi.advanceTimersByTime(1600);
    
    const result = await compressionPromise;
    expect(result).toBe(largeFile); // Should return original file on timeout
    
    vi.useRealTimers();
  });

  it("should return original file on compression error", async () => {
    const largeFile = new File(["test"], "test.jpg", { type: "image/jpeg" });
    Object.defineProperty(largeFile, "size", { value: 200 * 1024 });

    (imageCompression as any).mockRejectedValue(new Error("Compression failed"));

    const result = await compressImage(largeFile);
    expect(result).toBe(largeFile);
  });
});

describe("createPreviewUrl", () => {
  it("should create blob URL from file", () => {
    const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
    const url = createPreviewUrl(file);
    
    expect(url).toContain("blob:");
    expect(typeof url).toBe("string");
  });
});

describe("revokePreviewUrl", () => {
  let revokeObjectURLSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    revokeObjectURLSpy = vi.spyOn(URL, "revokeObjectURL");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should revoke blob URL", () => {
    const blobUrl = "blob:http://example.com/abc123";
    revokePreviewUrl(blobUrl);
    
    expect(revokeObjectURLSpy).toHaveBeenCalledWith(blobUrl);
  });

  it("should not revoke non-blob URLs", () => {
    const httpUrl = "http://example.com/image.jpg";
    revokePreviewUrl(httpUrl);
    
    expect(revokeObjectURLSpy).not.toHaveBeenCalled();
  });
});

