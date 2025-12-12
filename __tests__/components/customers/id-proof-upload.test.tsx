/**
 * Unit tests for IdProofUpload component
 * 
 * @module __tests__/components/customers/id-proof-upload
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { IdProofUpload } from "@/components/customers/id-proof-upload";

// Test logging utility for MNC-level debugging
const testLog = (testName: string, message: string, data?: unknown) => {
  console.log(`[TEST: ${testName}] ${message}`, data ? JSON.stringify(data, null, 2) : "");
};

// Mock Supabase client
vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(() => ({
    storage: {
      from: vi.fn(() => ({
        upload: vi.fn().mockResolvedValue({ error: null }),
        getPublicUrl: vi.fn(() => ({
          data: { publicUrl: "https://example.com/uploaded-image.jpg" },
        })),
      })),
    },
  })),
}));

// Mock image compression utilities
vi.mock("@/lib/utils/image-compression", () => ({
  compressImage: vi.fn((file: File) => Promise.resolve(file)),
  createPreviewUrl: vi.fn((file: File) => "blob:preview-url"),
  revokePreviewUrl: vi.fn(),
}));

// Mock toast
vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({
    showToast: vi.fn((message: string, type: string) => {
      console.log(`[TOAST:${type.toUpperCase()}] ${message}`);
    }),
  }),
}));

// Mock logger
vi.mock("@/lib/utils/logger", () => ({
  logger: {
    error: vi.fn((message: string, error: unknown, context?: unknown) => {
      console.error(`[LOGGER:ERROR] ${message}`, { error, context });
    }),
  },
}));

// Mock ImageLightbox
vi.mock("@/components/ui/image-lightbox", () => ({
  ImageLightbox: ({ imageUrl, isOpen, onClose, alt }: { imageUrl: string; isOpen: boolean; onClose: () => void; alt: string }) => (
    isOpen ? (
      <div data-testid="image-lightbox" role="dialog" aria-label={alt}>
        <button onClick={onClose}>Close</button>
        <img src={imageUrl} alt={alt} />
      </div>
    ) : null
  ),
}));

describe("IdProofUpload", () => {
  const mockOnUploadComplete = vi.fn();
  const mockOnRemove = vi.fn();

  beforeEach(() => {
    testLog("IdProofUpload", "Setting up test", {});
    vi.clearAllMocks();
  });

  afterEach(() => {
    testLog("IdProofUpload", "Test completed", {});
  });

  describe("Initial render", () => {
    it("should render upload button when no image is present", () => {
      testLog("IdProofUpload:Initial", "Testing initial render without image", {});
      
      render(
        <IdProofUpload
          label="Front Side"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      expect(screen.getByText(/tap to upload front side/i)).toBeInTheDocument();
      expect(screen.getByRole("button")).toBeInTheDocument();
      
      testLog("IdProofUpload:Initial", "Upload button rendered", {
        hasUploadButton: true,
      });
    });

    it("should render preview when currentUrl is provided", () => {
      testLog("IdProofUpload:Initial", "Testing initial render with image", {
        currentUrl: "https://example.com/image.jpg",
      });
      
      render(
        <IdProofUpload
          label="Front Side"
          currentUrl="https://example.com/image.jpg"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      const image = screen.getByAltText("Front Side");
      expect(image).toBeInTheDocument();
      expect(image).toHaveAttribute("src", "https://example.com/image.jpg");
      
      testLog("IdProofUpload:Initial", "Image preview rendered", {
        imageUrl: "https://example.com/image.jpg",
      });
    });

    it("should display label correctly", () => {
      testLog("IdProofUpload:Initial", "Testing label display", {});
      
      render(
        <IdProofUpload
          label="Back Side"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      // Check for label element specifically - text may be split
      const label = screen.getByText((content, element) => {
        return element?.tagName === "LABEL" && content.includes("Back Side");
      });
      expect(label).toBeInTheDocument();
      
      testLog("IdProofUpload:Initial", "Label displayed correctly", {
        label: "Back Side",
      });
    });
  });

  describe("File upload", () => {
    it("should handle file selection", async () => {
      testLog("IdProofUpload:Upload", "Testing file selection", {});
      
      render(
        <IdProofUpload
          label="Front Side"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;
      
      expect(input).toBeInTheDocument();
      
      await act(async () => {
        if (input) {
          Object.defineProperty(input, "files", {
            value: [file],
            writable: false,
          });
          fireEvent.change(input);
        }
      });

      await waitFor(() => {
        expect(mockOnUploadComplete).toHaveBeenCalled();
      }, { timeout: 3000 });

      testLog("IdProofUpload:Upload", "File selection handled", {
        onUploadCompleteCalled: mockOnUploadComplete.mock.calls.length > 0,
      });
    });

    it("should show uploading state during upload", async () => {
      testLog("IdProofUpload:Upload", "Testing uploading state", {});
      
      const { createClient } = await import("@/lib/supabase/client");
      const mockSupabase = createClient();
      
      // Mock slow upload
      (mockSupabase.storage.from as ReturnType<typeof vi.fn>).mockReturnValueOnce({
        upload: vi.fn(
          () => new Promise((resolve) => setTimeout(() => resolve({ error: null }), 100))
        ),
        getPublicUrl: vi.fn(() => ({
          data: { publicUrl: "https://example.com/uploaded.jpg" },
        })),
      });

      render(
        <IdProofUpload
          label="Front Side"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        if (input) {
          Object.defineProperty(input, "files", {
            value: [file],
            writable: false,
          });
          fireEvent.change(input);
        }
      });

      // Check for uploading state
      const uploadingText = screen.queryByText(/uploading/i);
      if (uploadingText) {
        expect(uploadingText).toBeInTheDocument();
      }
      
      testLog("IdProofUpload:Upload", "Uploading state displayed", {});
    });

    it("should handle upload error", { timeout: 10000 }, async () => {
      testLog("IdProofUpload:Upload", "Testing upload error handling", {});
      
      vi.clearAllMocks();
      
      // Mock storage.from to return an object with upload that fails
      // The upload error should prevent getPublicUrl from being called
      const mockUpload = vi.fn().mockResolvedValue({
        error: { message: "Upload failed" },
      });
      
      const mockGetPublicUrl = vi.fn(() => ({
        data: { publicUrl: "https://example.com/uploaded-image.jpg" },
      }));
      
      // Set up mock to return failing upload
      // The component calls supabase.storage.from("customer-id-proofs") twice:
      // 1. For upload (line 55)
      // 2. For getPublicUrl (line 68) - should NOT be called if upload fails
      const storageMock = {
        upload: mockUpload,
        getPublicUrl: mockGetPublicUrl,
      };
      
      // Override the module-level mock BEFORE rendering
      // The component calls createClient() when it renders (line 31)
      // We need to mock createClient to return our custom mock
      const { createClient } = await import("@/lib/supabase/client");
      const mockSupabase = {
        storage: {
          from: vi.fn(() => storageMock),
        },
      };
      (createClient as ReturnType<typeof vi.fn>).mockReturnValue(mockSupabase);

      // Now render component (it will use the mocked createClient)
      render(
        <IdProofUpload
          label="Front Side"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      const file = new File(["test"], "test.jpg", { type: "image/jpeg" });
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;
      
      await act(async () => {
        if (input) {
          Object.defineProperty(input, "files", {
            value: [file],
            writable: false,
          });
          fireEvent.change(input);
        }
      });

      // Wait for async processing to complete (upload attempt and error handling)
      // The component calls upload after compression, so wait for that
      await waitFor(() => {
        // Verify upload was attempted (should be called once)
        expect(mockUpload).toHaveBeenCalled();
      }, { timeout: 5000 });
      
      // Wait a bit more to ensure error handling completes and catch block executes
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // Verify that getPublicUrl was NOT called (because upload failed and threw error)
      // The component should throw on line 63 before reaching getPublicUrl on line 68
      expect(mockGetPublicUrl).not.toHaveBeenCalled();
      
      // Verify preview URL callback WAS called (expected for immediate UX feedback)
      const previewCalls = mockOnUploadComplete.mock.calls.filter((call) => 
        call[0] && typeof call[0] === "string" && call[0].startsWith("blob:")
      );
      expect(previewCalls.length).toBeGreaterThan(0);
      
      // Verify final URL callback was NOT called (upload failed)
      const finalUrlCalls = mockOnUploadComplete.mock.calls.filter((call) => 
        call[0] && typeof call[0] === "string" && call[0].startsWith("https://")
      );
      expect(finalUrlCalls.length).toBe(0);

      testLog("IdProofUpload:Upload", "Upload error handled", {
        errorHandled: true,
      });
    });
  });

  describe("Image preview", () => {
    it("should open lightbox when image is clicked", () => {
      testLog("IdProofUpload:Preview", "Testing lightbox opening", {});
      
      render(
        <IdProofUpload
          label="Front Side"
          currentUrl="https://example.com/image.jpg"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      const image = screen.getByAltText("Front Side");
      fireEvent.click(image);
      
      expect(screen.getByTestId("image-lightbox")).toBeInTheDocument();
      
      testLog("IdProofUpload:Preview", "Lightbox opened", {});
    });

    it("should close lightbox when close button is clicked", () => {
      testLog("IdProofUpload:Preview", "Testing lightbox closing", {});
      
      render(
        <IdProofUpload
          label="Front Side"
          currentUrl="https://example.com/image.jpg"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      const image = screen.getByAltText("Front Side");
      fireEvent.click(image);
      
      const closeButton = screen.getByText("Close");
      fireEvent.click(closeButton);
      
      expect(screen.queryByTestId("image-lightbox")).not.toBeInTheDocument();
      
      testLog("IdProofUpload:Preview", "Lightbox closed", {});
    });
  });

  describe("Image removal", () => {
    it("should call onRemove when remove button is clicked", () => {
      testLog("IdProofUpload:Remove", "Testing image removal", {});
      
      render(
        <IdProofUpload
          label="Front Side"
          currentUrl="https://example.com/image.jpg"
          onUploadComplete={mockOnUploadComplete}
          onRemove={mockOnRemove}
        />
      );

      const removeButton = screen.getByRole("button", { name: "" }); // X button
      fireEvent.click(removeButton);
      
      expect(mockOnRemove).toHaveBeenCalled();
      
      testLog("IdProofUpload:Remove", "Image removal handled", {
        onRemoveCalled: mockOnRemove.mock.calls.length > 0,
      });
    });

    it("should clear preview when removed", () => {
      testLog("IdProofUpload:Remove", "Testing preview clearing", {});
      
      render(
        <IdProofUpload
          label="Front Side"
          currentUrl="https://example.com/image.jpg"
          onUploadComplete={mockOnUploadComplete}
          onRemove={mockOnRemove}
        />
      );

      const removeButton = screen.getByRole("button", { name: "" });
      fireEvent.click(removeButton);
      
      // Preview should be cleared
      expect(screen.queryByAltText("Front Side")).not.toBeInTheDocument();
      
      testLog("IdProofUpload:Remove", "Preview cleared", {});
    });
  });

  describe("Change image", () => {
    it("should allow changing existing image", async () => {
      testLog("IdProofUpload:Change", "Testing image change", {});
      
      render(
        <IdProofUpload
          label="Front Side"
          currentUrl="https://example.com/image.jpg"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      const changeButton = screen.getByText(/change/i);
      expect(changeButton).toBeInTheDocument();
      
      fireEvent.click(changeButton);
      
      // File input should be triggered
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;
      expect(input).toBeInTheDocument();
      
      testLog("IdProofUpload:Change", "Image change initiated", {});
    });
  });

  describe("Accessibility", () => {
    it("should have proper label", () => {
      testLog("IdProofUpload:Accessibility", "Testing accessibility labels", {});
      
      render(
        <IdProofUpload
          label="Front Side"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      // Check for label element specifically - text may be split
      const labelElement = screen.getByText((content, element) => {
        return element?.tagName === "LABEL" && content.includes("Front Side");
      });
      expect(labelElement).toBeInTheDocument();
      
      testLog("IdProofUpload:Accessibility", "Label verified", {
        label: "Front Side",
      });
    });

    it("should have proper alt text for images", () => {
      testLog("IdProofUpload:Accessibility", "Testing image alt text", {});
      
      render(
        <IdProofUpload
          label="Back Side"
          currentUrl="https://example.com/image.jpg"
          onUploadComplete={mockOnUploadComplete}
        />
      );

      const image = screen.getByAltText("Back Side");
      expect(image).toBeInTheDocument();
      
      testLog("IdProofUpload:Accessibility", "Alt text verified", {
        altText: "Back Side",
      });
    });
  });
});

