"use client";

import { useState } from "react";
import { MessageCircle, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Order, User } from "@/lib/types";
import { generateAndDownloadPDF, generateAndPrintPDF } from "./invoice-pdf";
import { useToast } from "@/components/ui/toast";
import { logger } from "@/lib/utils/logger";

interface InvoiceShareProps {
  order: Order;
  user: User | null;
  showInvoice?: boolean;
  onShowInvoiceChange?: (show: boolean) => void;
}

export function InvoiceShare({ order, user, showInvoice: externalShowInvoice, onShowInvoiceChange }: InvoiceShareProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const { showToast } = useToast();

  const shareOnWhatsApp = async () => {
    const customerPhone = order.customer?.phone?.replace(/\D/g, "") || "";
    if (!customerPhone) {
      showToast("Customer phone number not available", "error");
      return;
    }

    if (customerPhone.length !== 10) {
      showToast("Invalid customer phone number", "error");
      return;
    }

    setIsGenerating(true);
    try {
      // Build items list
      let itemsText = "";
      if (order.items && order.items.length > 0) {
        itemsText = "\n*Items:*\n";
        order.items.forEach((item, index) => {
          itemsText += `${index + 1}. ${item.product_name || "Unnamed Product"}\n`;
          itemsText += `   Price: ₹${item.price_per_day.toLocaleString()}\n`;
          itemsText += `   Quantity: ${item.quantity}\n`;
          itemsText += `   Total: ₹${item.line_total.toLocaleString()}\n\n`;
        });
      }

      const subtotal = order.subtotal || 0;
      const gstAmount = order.gst_amount || 0;
      const lateFee = order.late_fee || 0;
      const gstEnabled = (order.gst_rate !== null && order.gst_rate !== undefined) || (order.gst_amount !== undefined && order.gst_amount > 0) ? true : (user?.gst_enabled ?? false);
      const gstRate = order.gst_rate ?? (user?.gst_rate || 5.00);

      // Generate invoice text with detailed items
      const companyName = user?.company_name || "Glanz Costumes";
      let invoiceText = `*${companyName} - Order*\n\n` +
        `*Order Number:* ${order.invoice_number}\n` +
        `*Customer:* ${order.customer?.name || "N/A"}\n` +
        `*Date:* ${new Date(order.created_at).toLocaleDateString()}\n\n` +
        itemsText +
        `*Summary:*\n` +
        `Subtotal: ₹${subtotal.toLocaleString()}\n`;

      // Only include GST in WhatsApp message if enabled and amount > 0
      if (gstEnabled && gstAmount > 0) {
        invoiceText += `GST (${gstRate}%): ₹${gstAmount.toLocaleString()}\n`;
      }

      const damageFee = order.items?.reduce((sum, item) => sum + (item.damage_fee || 0), 0) || 0;
      if (damageFee > 0) {
        invoiceText += `Damage Charges: ₹${damageFee.toLocaleString()}\n`;
      }

      if (order.security_deposit_amount && order.security_deposit_amount > 0) {
        invoiceText += `Security Deposit: ₹${order.security_deposit_amount.toLocaleString()}`;
        if (order.security_deposit_refunded) {
          invoiceText += ` (Refunded)`;
        } else if (order.security_deposit_collected) {
          invoiceText += ` (Collected)`;
        } else {
          invoiceText += ` (Pending)`;
        }
        invoiceText += `\n`;
      }

      if (lateFee > 0) {
        invoiceText += `Late Fee: ₹${lateFee.toLocaleString()}\n`;
      }

      invoiceText += `\n*Final Total Amount: ₹${order.total_amount.toLocaleString()}*\n\n` +
        `Thank you for your business!`;

      // Open WhatsApp with pre-filled message
      const whatsappUrl = `https://wa.me/91${customerPhone}?text=${encodeURIComponent(invoiceText)}`;
      window.open(whatsappUrl, "_blank");

      showToast("Opening WhatsApp...", "info");
    } catch (error: unknown) {
      logger.error("Error sharing on WhatsApp", error, { context: "InvoiceShare", operation: "shareOnWhatsApp" });
      showToast("Failed to open WhatsApp", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadPDF = async () => {
    setIsGenerating(true);
    try {
      showToast("Generating PDF...", "info");
      await generateAndDownloadPDF(order, user);
      showToast("PDF downloaded successfully", "success");
    } catch (error: unknown) {
      logger.error("Error downloading PDF", error, { context: "InvoiceShare", operation: "downloadPDF" });
      showToast("Failed to generate PDF. Please try again.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const printPDF = async () => {
    setIsPrinting(true);
    try {
      showToast("Preparing invoice for print...", "info");
      await generateAndPrintPDF(order, user);
      showToast("Print dialog opened", "success");
    } catch (error: unknown) {
      logger.error("Error printing PDF", error, { context: "InvoiceShare", operation: "printPDF" });
      showToast("Failed to open print dialog. Try Download instead.", "error");
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <>
      {/* Compact Invoice Actions */}
      <Card className="p-3 sm:p-4 rounded-lg bg-white shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-700">Invoice Actions</h3>
          {isGenerating && (
            <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full animate-spin" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Share WhatsApp Button */}
          <Button
            onClick={shareOnWhatsApp}
            disabled={isGenerating || !order.customer?.phone}
            size="sm"
            className="gap-2 bg-green-500 hover:bg-green-600 text-white border-0 shadow-md hover:shadow-lg"
            title="Share on WhatsApp"
          >
            <MessageCircle className="h-4 w-4" />
            <span className="hidden sm:inline">WhatsApp</span>
          </Button>

          {/* Download PDF Button */}
          <Button
            onClick={downloadPDF}
            variant="outline"
            disabled={isGenerating || isPrinting}
            size="sm"
            className="gap-2"
            title="Download PDF"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Download</span>
          </Button>

          {/* Print Bill Button — same PDF, opens the print dialog directly */}
          <Button
            onClick={printPDF}
            variant="outline"
            disabled={isGenerating || isPrinting}
            size="sm"
            className="gap-2"
            title="Print bill"
          >
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Print</span>
          </Button>
        </div>
      </Card>
    </>
  );
}
