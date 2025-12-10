/**
 * Tests for lib/utils/qr-code.ts
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateQRCodeDataURL } from "@/lib/utils/qr-code";
import QRCode from "qrcode";

// Mock qrcode
vi.mock("qrcode", () => ({
  default: {
    toDataURL: vi.fn(),
  },
}));

describe("generateQRCodeDataURL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should generate QR code data URL", async () => {
    const mockDataURL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    (QRCode.toDataURL as any).mockResolvedValue(mockDataURL);

    const result = await generateQRCodeDataURL("test-data");
    
    expect(result).toBe(mockDataURL);
    expect(QRCode.toDataURL).toHaveBeenCalledWith("test-data", {
      width: 200,
      margin: 1,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
      errorCorrectionLevel: "M",
    });
  });

  it("should use custom size when provided", async () => {
    const mockDataURL = "data:image/png;base64,test";
    (QRCode.toDataURL as any).mockResolvedValue(mockDataURL);

    await generateQRCodeDataURL("test-data", 300);
    
    expect(QRCode.toDataURL).toHaveBeenCalledWith("test-data", expect.objectContaining({
      width: 300,
    }));
  });

  it("should return empty string on error", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    (QRCode.toDataURL as any).mockRejectedValue(new Error("QR generation failed"));

    const result = await generateQRCodeDataURL("test-data");
    
    expect(result).toBe("");
    expect(consoleErrorSpy).toHaveBeenCalled();
    
    consoleErrorSpy.mockRestore();
  });
});

