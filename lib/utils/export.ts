import { type Order } from "@/lib/types";
import { format } from "date-fns";
import { formatCurrency } from "./date";

export function convertOrdersToCSV(orders: any[]): string {
    // Define headers
    const headers = [
        "Invoice Date",
        "Invoice Number",
        "Customer Name",
        "Customer Phone",
        "Subtotal (Taxable)",
        "GST Amount",
        "Total Amount",
        "Status"
    ];

    // Helper to escape CSV fields
    const escapeCsv = (str: string | number | null | undefined) => {
        if (str === null || str === undefined) return "";
        const stringValue = String(str);
        if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
            return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
    };

    // Map data to rows
    const rows = orders.map(order => {
        const date = format(new Date(order.created_at), "dd-MM-yyyy");
        const invoiceNumber = order.invoice_number || order.order_number || "N/A";
        const customerName = order.customer?.name || "Unknown";
        const customerPhone = order.customer?.phone || "";

        // Calculate taxable amount (subtotal)
        // If subtotal is not stored directly, back-calculate from total if needed, 
        // but usually keys like 'subtotal' or 'total_amount' - 'gst_amount' exist.
        // Based on previous files, 'subtotal' and 'gst_amount' keys exist on Order type.
        const taxable = order.subtotal || (order.total_amount - (order.gst_amount || 0));
        const gst = order.gst_amount || 0;
        const total = order.total_amount || 0;
        const status = order.status;

        return [
            date,
            invoiceNumber,
            customerName,
            customerPhone,
            taxable,
            gst,
            total,
            status
        ].map(escapeCsv).join(",");
    });

    // Combine headers and rows
    return [headers.join(","), ...rows].join("\n");
}

export function downloadCSV(content: string, filename: string) {
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
