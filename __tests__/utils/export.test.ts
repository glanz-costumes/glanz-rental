/**
 * Tests for lib/utils/export.ts
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { convertOrdersToCSV, downloadCSV } from "@/lib/utils/export";

describe("convertOrdersToCSV", () => {
  it("should convert orders to CSV format", () => {
    const orders = [
      {
        created_at: "2024-01-15T10:00:00Z",
        invoice_number: "INV-001",
        customer: { name: "John Doe", phone: "+919876543210" },
        subtotal: 1000,
        gst_amount: 50,
        total_amount: 1050,
        status: "active",
      },
    ];
    
    const csv = convertOrdersToCSV(orders);
    expect(csv).toContain("Invoice Date");
    expect(csv).toContain("INV-001");
    expect(csv).toContain("John Doe");
  });

  it("should handle orders without customer", () => {
    const orders = [
      {
        created_at: "2024-01-15T10:00:00Z",
        invoice_number: "INV-001",
        subtotal: 1000,
        gst_amount: 50,
        total_amount: 1050,
        status: "active",
      },
    ];
    
    const csv = convertOrdersToCSV(orders);
    expect(csv).toContain("Unknown");
  });

  it("should escape special characters in CSV", () => {
    const orders = [
      {
        created_at: "2024-01-15T10:00:00Z",
        invoice_number: 'INV-001"with quotes',
        customer: { name: "John, Doe", phone: "+919876543210" },
        subtotal: 1000,
        gst_amount: 50,
        total_amount: 1050,
        status: "active",
      },
    ];
    
    const csv = convertOrdersToCSV(orders);
    expect(csv).toContain('"');
  });
});

describe("downloadCSV", () => {
  let createElementSpy: ReturnType<typeof vi.spyOn>;
  let appendChildSpy: ReturnType<typeof vi.spyOn>;
  let removeChildSpy: ReturnType<typeof vi.spyOn>;
  let clickSpy: ReturnType<typeof vi.spyOn>;
  let mockLink: HTMLElement;

  beforeEach(() => {
    mockLink = {
      setAttribute: vi.fn(),
      style: { visibility: "" },
      click: vi.fn(),
    } as any;

    createElementSpy = vi.spyOn(document, "createElement").mockReturnValue(mockLink as any);
    appendChildSpy = vi.spyOn(document.body, "appendChild").mockImplementation(() => mockLink);
    removeChildSpy = vi.spyOn(document.body, "removeChild").mockImplementation(() => mockLink);
    clickSpy = vi.spyOn(mockLink, "click");
    
    global.URL.createObjectURL = vi.fn(() => "blob:mock-url");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should create and trigger download", () => {
    downloadCSV("test,data", "test.csv");
    
    expect(createElementSpy).toHaveBeenCalledWith("a");
    expect(mockLink.setAttribute).toHaveBeenCalledWith("href", "blob:mock-url");
    expect(mockLink.setAttribute).toHaveBeenCalledWith("download", "test.csv");
    expect(appendChildSpy).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    expect(removeChildSpy).toHaveBeenCalled();
  });
});

