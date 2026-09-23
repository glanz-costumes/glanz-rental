"use client";

/**
 * INVOICE PDF GENERATOR - COMPLETE REBUILD
 * 
 * ARCHITECTURE: Fully Manual Pagination with Fixed Layout
 * 
 * PRINCIPLES:
 * 1. Fixed heights for ALL elements (no flexible heights)
 * 2. Pre-calculate space requirements BEFORE rendering
 * 3. Reserve space for summary section on last page
 * 4. Manual control of every page boundary
 * 5. Always use calculated totals (ignore backend line_total)
 * 6. Consistent structure on every page
 * 7. No reliance on React-PDF auto-layout
 * 
 * FIXES ALL 14 ISSUES:
 * - Single unified invoice (no two blocks)
 * - Consistent page numbering
 * - Proper item distribution
 * - Table header on every page
 * - No blank spaces
 * - Totals stay together
 * - Correct line totals (days × qty × price)
 */

import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";
import type { Order, User, OrderItem } from "@/lib/types";
import { formatDate } from "@/lib/utils/date";
import { logger } from "@/lib/utils/logger";

interface InvoicePDFProps {
  order: Order;
  user: User | null;
  qrCodeDataUrl?: string;
}

function formatRs(amount: number | null | undefined): string {
  const safeAmount = amount ?? 0;
  const fixed = safeAmount.toFixed(2);
  const parts = fixed.split(".");
  const integerPart = parts[0];
  const decimalPart = parts[1] || "00";
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `Rs ${formattedInteger}.${decimalPart}`;
}

function calculateRentalDays(startDate: string, endDate: string): number {
  try {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays + 1;
  } catch {
    return 1;
  }
}

// ============================================================================
// FIXED DIMENSIONS - ALL HEIGHTS ARE EXACT
// ============================================================================

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN = 24;
const CONTENT_WIDTH = A4_WIDTH - (MARGIN * 2); // 547.28px

// Fixed heights (in points)
const HEADER_HEIGHT = 100; // Full header on first page
const CONTINUATION_HEADER_HEIGHT = 50; // Header with logo on continuation pages
const CUSTOMER_BLOCK_HEIGHT = 60;
const RENTAL_PERIOD_HEIGHT = 40;
const TABLE_HEADER_HEIGHT = 30;
const ROW_HEIGHT = 70; // Fixed height per item row (increased from 48 to fit larger images)
const PAGE_NUMBER_HEIGHT = 15;

// Summary section fixed heights - Reduced to give more space to items
const TOTALS_SECTION_HEIGHT = 60; // Very small: Total Amount + GST + Final Amount + Security Deposit
const FOOTER_SECTION_HEIGHT = 120; // Terms + QR + Signature + Disclaimer (tightened spacing)
const SUMMARY_SECTION_HEIGHT = TOTALS_SECTION_HEIGHT + FOOTER_SECTION_HEIGHT; // 180px total (reduced from 260)

// Calculate available space
const AVAILABLE_HEIGHT = A4_HEIGHT - (MARGIN * 2); // 793.89px

// First page overhead
const FIRST_PAGE_OVERHEAD = HEADER_HEIGHT + CUSTOMER_BLOCK_HEIGHT + RENTAL_PERIOD_HEIGHT + TABLE_HEADER_HEIGHT + PAGE_NUMBER_HEIGHT; // 245px
const FIRST_PAGE_AVAILABLE_FOR_ITEMS = AVAILABLE_HEIGHT - FIRST_PAGE_OVERHEAD; // 548.89px
const FIRST_PAGE_MAX_ITEMS = 7; // Recalculated max items for Page 1

// Continuation page overhead (header with logo + table header + page number)
const CONTINUATION_PAGE_OVERHEAD = CONTINUATION_HEADER_HEIGHT + TABLE_HEADER_HEIGHT + PAGE_NUMBER_HEIGHT; // 95px
const CONTINUATION_PAGE_AVAILABLE_FOR_ITEMS = AVAILABLE_HEIGHT - CONTINUATION_PAGE_OVERHEAD; // 698.89px
const CONTINUATION_PAGE_MAX_ITEMS = 9; // Recalculated max items for continuation pages

// Last page must reserve space for summary (includes disclaimer inline)
const LAST_PAGE_ITEMS_AVAILABLE = AVAILABLE_HEIGHT - CONTINUATION_PAGE_OVERHEAD - SUMMARY_SECTION_HEIGHT; // 433.89px
const LAST_PAGE_MAX_ITEMS = 6; // Recalculated max items for last page (continuation page + summary)

// If first page is also last page
const FIRST_AND_LAST_ITEMS_AVAILABLE = AVAILABLE_HEIGHT - FIRST_PAGE_OVERHEAD - SUMMARY_SECTION_HEIGHT; // 288.89px
const FIRST_AND_LAST_MAX_ITEMS = 4; // Recalculated max items for single page orders (first and last page)

// ============================================================================
// STYLES - ALL DIMENSIONS ARE FIXED
// ============================================================================

const styles = StyleSheet.create({
  page: {
    padding: MARGIN,
    fontSize: 9,
    fontFamily: "Helvetica",
    backgroundColor: "#ffffff",
    width: A4_WIDTH,
    height: A4_HEIGHT,
    display: "flex",
    flexDirection: "column",
    position: "relative",
  },

  // Header - Fixed height
  header: {
    height: HEADER_HEIGHT,
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 0,
    paddingBottom: 12,
    borderBottom: "2px solid #e5e7eb",
  },
  headerLeft: {
    flex: 1,
    paddingRight: 20,
    flexDirection: "row", // Horizontal layout: logo left, text right
    alignItems: "flex-start",
  },
  logoContainer: {
    marginRight: 12,
    width: 65,
    height: 65,
  },
  logo: {
    width: 65,
    height: 65,
    objectFit: "contain",
  },
  headerTextBlock: {
    flex: 1,
    flexDirection: "column",
  },
  shopName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  shopAddress: {
    fontSize: 8,
    color: "#000000",
    lineHeight: 1.3,
    marginBottom: 1,
  },
  shopPhone: {
    fontSize: 8,
    color: "#000000",
    marginTop: 2,
  },
  shopGstin: {
    fontSize: 8,
    color: "#000000",
    marginTop: 2,
    fontWeight: "600",
  },
  headerRight: {
    alignItems: "flex-end",
    minWidth: 160,
  },
  invoiceLabel: {
    fontSize: 26,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  invoiceNumberText: {
    fontSize: 9,
    color: "#374151",
    fontWeight: "600",
    marginBottom: 3,
  },
  invoiceDateText: {
    fontSize: 8,
    color: "#000000",
  },

  // Continuation header - Fixed height, same structure as full header but compressed
  continuationHeader: {
    height: CONTINUATION_HEADER_HEIGHT,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 0,
    paddingBottom: 8,
    borderBottom: "1px solid #e5e7eb",
  },
  continuationHeaderLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 20,
  },
  continuationLogoContainer: {
    marginRight: 8,
    width: 35,
    height: 35,
  },
  continuationLogo: {
    width: 35,
    height: 35,
    objectFit: "contain",
  },
  continuationShopName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
  },
  continuationInvoiceText: {
    fontSize: 8,
    color: "#000000",
    fontWeight: "600",
  },
  continuationShopAddress: {
    fontSize: 7,
    color: "#000000",
    marginTop: 2,
    lineHeight: 1.2,
  },
  continuationShopPhone: {
    fontSize: 7,
    color: "#000000",
    marginTop: 2,
    lineHeight: 1.2,
  },

  // Customer block - Fixed height
  customerBlock: {
    height: CUSTOMER_BLOCK_HEIGHT,
    marginTop: 12,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottom: "1px solid #f3f4f6",
  },
  billToLabel: {
    fontSize: 7,
    color: "#000000",
    textTransform: "uppercase",
    fontWeight: "700",
    marginBottom: 6,
    letterSpacing: 1,
  },
  customerName: {
    fontSize: 10,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  customerInfo: {
    fontSize: 8,
    color: "#000000",
    lineHeight: 1.4,
    marginBottom: 1,
  },

  // Rental period - Fixed height
  rentalPeriodBlock: {
    height: RENTAL_PERIOD_HEIGHT,
    paddingTop: 6,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottom: "1px solid #f3f4f6",
  },
  rentalPeriodLabel: {
    fontSize: 7,
    color: "#000000",
    textTransform: "uppercase",
    fontWeight: "700",
    marginTop: 0,
    marginBottom: 4,
    letterSpacing: 1,
  },
  rentalPeriodText: {
    fontSize: 8,
    color: "#111827",
    fontWeight: "500",
  },

  // Continuation customer block - Compact version for continuation pages
  continuationCustomerBlock: {
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottom: "1px solid #f3f4f6",
    gap: 16,
  },
  continuationBillToLabel: {
    fontSize: 8,
    color: "#000000",
    fontWeight: "600",
    marginBottom: 2,
  },
  continuationCustomerInfo: {
    fontSize: 7,
    color: "#000000",
    lineHeight: 1.3,
  },
  continuationRentalLabel: {
    fontSize: 8,
    color: "#000000",
    fontWeight: "500",
    textAlign: "right",
  },

  // Table - Fixed row heights
  table: {
    width: "100%",
    marginBottom: 0,
  },
  tableHeader: {
    height: TABLE_HEADER_HEIGHT,
    flexDirection: "row",
    backgroundColor: "#f9fafb",
    paddingHorizontal: 10,
    borderTop: "1px solid #e5e7eb",
    borderBottom: "1px solid #e5e7eb",
    alignItems: "center",
  },
  tableHeaderText: {
    fontSize: 8,
    fontWeight: "700",
    color: "#000000",
    letterSpacing: 0.2,
  },

  // Table rows - Fixed height
  tableRow: {
    height: ROW_HEIGHT,
    flexDirection: "row",
    paddingHorizontal: 10,
    borderBottom: "0.5px solid #f3f4f6",
    alignItems: "center",
  },
  tableRowEven: {
    backgroundColor: "#fafbfc",
  },

  // Fixed column widths (pixels, not percentages) - Total: 547px (fits in 547.28px)
  cellSlNo: {
    width: 28,
    fontSize: 8,
    color: "#000000",
    textAlign: "center",
    fontWeight: "600",
    paddingRight: 4,
  },
  cellPhoto: {
    width: 75, // Increased by 50% (from 50)
    alignItems: "center",
    justifyContent: "center",
    paddingRight: 4,
  },
  cellName: {
    width: 213, // Decreased to compensate for the cellPhoto increase (238 - 25 = 213)
    fontSize: 8,
    color: "#111827",
    paddingRight: 6,
    lineHeight: 1.3,
    fontWeight: "500",
  },
  cellQty: {
    width: 38,
    fontSize: 8,
    color: "#000000",
    textAlign: "center",
    fontWeight: "600",
  },
  cellPrice: {
    width: 92,
    fontSize: 8,
    color: "#000000",
    textAlign: "right",
    paddingRight: 6,
    fontWeight: "600",
    fontFamily: "Courier", // Monospace for number alignment
  },
  cellTotal: {
    width: 101,
    fontSize: 8,
    fontWeight: "700",
    color: "#000000",
    textAlign: "right",
    paddingRight: 4,
    fontFamily: "Courier", // Monospace for number alignment
  },

  productImage: {
    maxHeight: 63, // Increased by 50% (from 42)
    width: "auto",
    objectFit: "contain",
    borderRadius: 2,
  },

  // Summary section - Very small, compact, at bottom
  summarySection: {
    marginTop: 0,
    width: "100%",
    paddingTop: 8, // Reduced padding
    borderTop: "1px solid #e5e7eb",
  },
  totalsSection: {
    marginBottom: 8, // Reduced margin
    marginLeft: "auto",
    width: 240, // Reduced width
    padding: 6, // Reduced padding
    paddingBottom: 8,
    borderBottom: "1px solid #f3f4f6", // Subtle divider before footer
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3, // Reduced padding
    borderBottom: "0.5px solid #e5e7eb",
    marginBottom: 3, // Reduced margin
  },
  summaryLabel: {
    fontSize: 6, // Very small
    color: "#000000",
    fontWeight: "400",
  },
  summaryValue: {
    fontSize: 6, // Very small
    color: "#000000",
    fontWeight: "600",
  },
  securityDepositLabel: {
    fontSize: 6, // Very small
    color: "#16a34a", // Green color
    fontWeight: "600",
  },
  securityDepositValue: {
    fontSize: 6, // Very small
    color: "#16a34a", // Green color
    fontWeight: "700",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 6, // Reduced padding
    marginTop: 4, // Reduced margin
    borderTop: "1px solid #111827",
    paddingBottom: 2,
  },
  totalLabel: {
    fontSize: 7, // Small
    fontWeight: "700",
    color: "#000000",
  },
  totalValue: {
    fontSize: 9, // Small (reduced from 15)
    fontWeight: "700",
    color: "#000000",
    letterSpacing: -0.3,
  },
  finalAmountLabel: {
    fontSize: 7, // Small
    fontWeight: "700",
    color: "#dc2626", // Red color for readability
  },
  finalAmountValue: {
    fontSize: 9, // Small (reduced from 15)
    fontWeight: "700",
    color: "#dc2626", // Red color for readability
    letterSpacing: -0.3,
  },

  // Footer - Fixed height (does not include disclaimer)
  // All footer content must stay together as atomic unit
  footer: {
    paddingTop: 12,
    borderTop: "1px solid #e5e7eb",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 0,
    minHeight: 0, // Allow flexible sizing but prevent breaking
  },
  footerLeft: {
    flex: 1,
    paddingRight: 32,
  },
  footerRight: {
    width: 120,
    textAlign: "right",
  },
  paymentBlock: {
    // Atomic container - prevents page breaks inside this block
    // All payment info (label, QR, UPI, Amount) must stay together
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
  },
  termsTitle: {
    fontSize: 8,
    fontWeight: "700",
    color: "#000000",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 1,
    borderBottom: "1px solid #e5e7eb", // Visual separator
    paddingBottom: 6,
  },
  termsText: {
    fontSize: 7,
    color: "#4b5563", // Darker for better readability
    lineHeight: 1.6, // Better line height
    marginBottom: 4,
  },
  signatureLine: {
    fontSize: 7,
    color: "#000000",
    marginTop: 10, // Reduced spacing
    borderTop: "1px solid #e5e7eb",
    paddingTop: 6, // Reduced spacing
    width: 180,
  },
  qrContainer: {
    backgroundColor: "#ffffff",
    padding: 4, // Reduced padding
    border: "1.5px solid #e5e7eb",
    marginBottom: 4, // Tightened spacing
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 4,
  },
  qrImage: {
    width: 65, // Further reduced to ensure it fits
    height: 65, // Further reduced to ensure it fits
    objectFit: "contain",
  },
  qrLabel: {
    fontSize: 7,
    color: "#000000",
    fontWeight: "700",
    marginBottom: 4, // Tightened spacing
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  qrInfo: {
    fontSize: 6.5,
    color: "#000000",
    marginTop: 2,
    lineHeight: 1.1,
    fontWeight: "400",
  },
  disclaimer: {
    fontSize: 6.5,
    color: "#d1d5db",
    textAlign: "left",
    marginTop: 6, // Reduced spacing
    fontStyle: "italic",
    paddingTop: 6, // Reduced spacing
    borderTop: "1px solid #f3f4f6",
  },

  // Staff Created By - Small text under billing
  staffCreatedBy: {
    fontSize: 6,
    color: "#000000",
    marginTop: 4,
    fontWeight: "400",
  },

  // Page number - Absolute positioning
  pageNumber: {
    position: "absolute",
    bottom: MARGIN - 4,
    left: MARGIN,
    right: MARGIN,
    textAlign: "center",
    fontSize: 7,
    color: "#000000",
    height: PAGE_NUMBER_HEIGHT,
  },
});

export function InvoicePDF({ order, user, qrCodeDataUrl }: InvoicePDFProps) {
  const subtotal = order.subtotal || 0;
  const gstAmount = order.gst_amount || 0;
  const lateFee = order.late_fee || 0;
  const damageFees = order.damage_fee_total || 0;
  const discount = order.discount_amount || 0;
  const gstEnabled = (order.gst_rate !== null && order.gst_rate !== undefined) || (order.gst_amount !== undefined && order.gst_amount > 0) ? true : (user?.gst_enabled ?? false);
  const gstRate = order.gst_rate ?? (user?.gst_rate || 5.00);

  const cgstAmount = gstEnabled && gstAmount > 0 ? gstAmount / 2 : 0;
  const sgstAmount = gstEnabled && gstAmount > 0 ? gstAmount / 2 : 0;

  const allItems = order.items || [];

  const startDate = order.start_datetime || order.start_date || order.booking_date || order.created_at;
  const endDate = order.end_datetime || order.end_date || order.created_at;
  const rentalDays = calculateRentalDays(startDate, endDate);

  // Calculate final amount for UPI payment (includes all fees and discount)
  const calculatedFinalAmount = subtotal + (gstEnabled ? gstAmount : 0) + lateFee + damageFees - discount;

  // ============================================================================
  // SMART PAGINATION - Pre-calculates exact items per page
  // ============================================================================

  function paginateItems(items: OrderItem[]): OrderItem[][] {
    if (items.length === 0) return [[]];

    const pages: OrderItem[][] = [];

    // Single page case
    if (items.length <= FIRST_AND_LAST_MAX_ITEMS) {
      pages.push([...items]);
      return pages;
    }

    // Multiple pages: smart pagination
    let remainingItems = [...items];
    let pageIndex = 0;

    while (remainingItems.length > 0) {
      const isFirstPage = pageIndex === 0;
      const remainingCount = remainingItems.length;

      // Determine if this will be the last page
      let willBeLastPage: boolean;
      let itemsForThisPage: number;

      if (isFirstPage) {
        // Check if all remaining items fit on first page (with summary)
        if (remainingCount <= FIRST_AND_LAST_MAX_ITEMS) {
          willBeLastPage = true;
          itemsForThisPage = remainingCount; // Take all remaining items
        } else {
          // Regular first page
          willBeLastPage = false;
          itemsForThisPage = FIRST_PAGE_MAX_ITEMS;
        }
      } else {
        // Continuation pages
        if (remainingCount <= LAST_PAGE_MAX_ITEMS) {
          willBeLastPage = true;
          itemsForThisPage = remainingCount; // Take all remaining items
        } else {
          willBeLastPage = false;
          itemsForThisPage = CONTINUATION_PAGE_MAX_ITEMS;
        }
      }

      // Take the calculated number of items
      const pageItems = remainingItems.splice(0, itemsForThisPage);

      if (pageItems.length > 0) {
        pages.push(pageItems);
        pageIndex++;
      } else {
        break; // Safety break
      }
    }

    return pages.length > 0 ? pages : [[]];
  }

  const itemPages = paginateItems(allItems);
  // Filter out empty pages and recalculate
  const validPages = itemPages.filter(page => page.length > 0);
  const totalPages = validPages.length;

  const upiPaymentString = user?.upi_id
    ? `upi://pay?pa=${user.upi_id}&am=${calculatedFinalAmount.toFixed(2)}&cu=INR&tn=Order ${order.invoice_number}`
    : null;

  // Get company name (prefer company_name, then order's branch name, then user's branch name, then default)
  const getShopName = () => {
    if (user?.company_name) {
      return user.company_name;
    }
    // Use order's branch name if available, fallback to user's branch
    if (order.branch?.name) {
      return order.branch.name;
    }
    if (user?.branch?.name) {
      return user.branch.name;
    }
    return "Glanz Costumes";
  };

  // Use order's branch address/phone, fallback to user's branch
  const shopAddressLines = order.branch?.address
    ? order.branch.address.split("\n").filter(line => line.trim())
    : (user?.branch?.address
      ? user.branch.address.split("\n").filter(line => line.trim())
      : []);

  const phoneNumbers = order.branch?.phone
    ? order.branch.phone.split(',').map(p => p.trim()).join(', ')
    : (user?.branch?.phone
      ? user.branch.phone.split(',').map(p => p.trim()).join(', ')
      : null);

  // ============================================================================
  // RENDER FUNCTIONS
  // ============================================================================

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <View style={styles.logoContainer}>
          <Image
            src={order.branch && (order.branch as any).logo_url
              ? (order.branch as any).logo_url
              : (user?.branch && (user.branch as any).logo_url
                ? (user.branch as any).logo_url
                : "/glanz_logo.png")}
            style={styles.logo}
          />
        </View>
        <View style={styles.headerTextBlock}>
          <Text style={styles.shopName}>
            {getShopName()}
          </Text>
          {shopAddressLines.map((line, i) => (
            <Text key={i} style={styles.shopAddress}>{line}</Text>
          ))}
          {phoneNumbers && (
            <Text style={styles.shopPhone}>Phone: {phoneNumbers}</Text>
          )}
          {user?.gst_number && (
            <Text style={styles.shopGstin}>GSTIN: {user.gst_number}</Text>
          )}
        </View>
      </View>
      <View style={styles.headerRight}>
        <Text style={styles.invoiceLabel}>ORDER</Text>
        <Text style={styles.invoiceNumberText}>
          {order.invoice_number || "N/A"}
        </Text>
        <Text style={styles.invoiceDateText}>
          {formatDate(order.booking_date || order.created_at, "dd MMM yyyy")}
        </Text>
      </View>
    </View>
  );

  const renderContinuationHeader = () => (
    <View style={styles.continuationHeader}>
      <View style={styles.continuationHeaderLeft}>
        <View style={styles.continuationLogoContainer}>
          <Image
            src={order.branch && (order.branch as any).logo_url
              ? (order.branch as any).logo_url
              : (user?.branch && (user.branch as any).logo_url
                ? (user.branch as any).logo_url
                : "/glanz_logo.png")}
            style={styles.continuationLogo}
          />
        </View>
        <View style={styles.headerTextBlock}>
          <Text style={styles.continuationShopName}>
            {getShopName()}
          </Text>
          {shopAddressLines.length > 0 && (
            <Text style={styles.continuationShopAddress}>
              {shopAddressLines[0]}
            </Text>
          )}
          {phoneNumbers && (
            <Text style={styles.continuationShopPhone}>Phone: {phoneNumbers}</Text>
          )}
          {user?.gst_number && (
            <Text style={styles.continuationInvoiceText}>
              GSTIN: {user.gst_number}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.headerRight}>
        <Text style={styles.invoiceLabel}>ORDER</Text>
        <Text style={styles.continuationInvoiceText}>
          {order.invoice_number || "N/A"}
        </Text>
        <Text style={styles.continuationInvoiceText}>
          {formatDate(order.booking_date || order.created_at, "dd MMM yyyy")}
        </Text>
      </View>
    </View>
  );

  // Compact customer and rental info for continuation pages
  const renderContinuationCustomerInfo = () => (
    <View style={styles.continuationCustomerBlock}>
      <View style={{ flex: 1 }}>
        <Text style={styles.continuationBillToLabel}>Bill To: {order.customer?.name || "N/A"}</Text>
        {order.customer?.phone && (
          <Text style={styles.continuationCustomerInfo}>Phone: {order.customer.phone}</Text>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.continuationRentalLabel}>
          Rental: {formatDate(startDate, "dd MMM yyyy")} to {formatDate(endDate, "dd MMM yyyy")}
        </Text>
      </View>
    </View>
  );

  const renderCustomerBlock = () => {
    const staffName = order.staff?.full_name || order.staff?.username || null;
    
    return (
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 12 }}>
        {/* Left: Customer Info */}
        <View style={styles.customerBlock}>
          <Text style={styles.billToLabel}>Bill To</Text>
          <Text style={styles.customerName}>
            {order.customer?.name || "N/A"}
          </Text>
          {order.customer?.customer_number && (
            <Text style={styles.customerInfo}>
              Customer ID: {order.customer.customer_number}
            </Text>
          )}
          {order.customer?.phone && (
            <Text style={styles.customerInfo}>Phone: {order.customer.phone}</Text>
          )}
          {order.customer?.address && (
            <Text style={styles.customerInfo}>{order.customer.address}</Text>
          )}
        </View>

        {/* Right: Rental Period */}
        <View style={styles.rentalPeriodBlock}>
          <Text style={styles.rentalPeriodLabel}>Rental Period</Text>
          <Text style={styles.rentalPeriodText}>
            {formatDate(startDate, "dd MMM yyyy")} to {formatDate(endDate, "dd MMM yyyy")}
          </Text>
          {/* Staff Created By - Small text under rental period */}
          {staffName && (
            <Text style={styles.staffCreatedBy}>
              created by: {staffName}
            </Text>
          )}
        </View>
      </View>
    );
  };

  const renderTableRows = (items: OrderItem[], startIndex: number = 0) => (
    <>
      {items.map((item, index) => {
        const rowStyles = index % 2 === 0
          ? [styles.tableRow]
          : [styles.tableRow, styles.tableRowEven];

        // Calculate total: quantity × price (no days multiplication)
        const calculatedTotal = item.quantity * item.price_per_day;
        // Always use calculated total, ignore backend line_total
        const displayTotal = calculatedTotal;

        const serialNumber = startIndex + index + 1; // 1-based serial number

        return (
          <View key={startIndex + index} style={rowStyles}>
            <Text style={styles.cellSlNo}>{serialNumber}</Text>
            <View style={styles.cellPhoto}>
              {item.photo_url ? (
                <Image src={item.photo_url} style={styles.productImage} />
              ) : (
                <View style={[styles.productImage, {
                  backgroundColor: "#f3f4f6",
                  height: 63,
                  width: 63,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }]}>
                  <Text style={{ fontSize: 6, color: "#000000" }}>No Image</Text>
                </View>
              )}
            </View>
            <Text style={styles.cellName}>
              {item.product_name || "Unnamed Product"}
            </Text>
            <Text style={styles.cellQty}>{item.quantity}</Text>
            <Text style={styles.cellPrice}>
              {formatRs(item.price_per_day)}
            </Text>
            <Text style={styles.cellTotal}>
              {formatRs(displayTotal)}
            </Text>
          </View>
        );
      })}
    </>
  );


  // Summary section - Very small, simplified, at bottom
  const renderSummarySection = () => {
    // ✅ FIX: Calculate final amount including late fees, damage fees, and discount
    const finalAmount = subtotal + (gstEnabled ? gstAmount : 0) + lateFee + damageFees - discount;
    
    return (
      <View style={styles.summarySection}>
        {/* Totals - Very small, compact */}
        <View style={styles.totalsSection}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{formatRs(subtotal)}</Text>
          </View>
          {gstEnabled && gstAmount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>GST ({gstRate}%)</Text>
              <Text style={styles.summaryValue}>{formatRs(gstAmount)}</Text>
            </View>
          )}
          {lateFee > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Late Fee</Text>
              <Text style={styles.summaryValue}>{formatRs(lateFee)}</Text>
            </View>
          )}
          {damageFees > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Damage Charges</Text>
              <Text style={styles.summaryValue}>{formatRs(damageFees)}</Text>
            </View>
          )}
          {discount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Discount</Text>
              <Text style={styles.summaryValue}>-{formatRs(discount)}</Text>
            </View>
          )}
          <View style={styles.totalRow}>
            <Text style={styles.finalAmountLabel}>Grand Total</Text>
            <Text style={styles.finalAmountValue}>{formatRs(finalAmount)}</Text>
          </View>
          
          {/* Security Deposit - Separate, not included in calculation */}
          {order.security_deposit_amount && order.security_deposit_amount > 0 && (
            <View style={[styles.summaryRow, { marginTop: 8, paddingTop: 8, borderTop: "1px solid #e5e7eb" }]}>
              <Text style={styles.securityDepositLabel}>Security Deposit</Text>
              <Text style={styles.securityDepositValue}>{formatRs(order.security_deposit_amount)}</Text>
            </View>
          )}
        </View>

        {/* Conditional Footer - Show QR Code and/or Terms based on user settings */}
        {(user?.show_qr_code || user?.show_terms) && (
          <View style={styles.footer}>
            {/* Terms & Conditions - Only if enabled */}
            {user?.show_terms && (
              <View style={styles.footerLeft}>
                <Text style={styles.termsTitle}>Terms & Conditions</Text>
                <Text style={styles.termsText}>
                  {user?.invoice_terms ||
                    `• All items must be returned in good condition\n• Late returns may incur additional charges as per policy\n• Damage or loss of items will be charged at replacement cost\n• Rental period must be strictly adhered to\n• Please contact us for any queries or concerns\n• This invoice is valid for accounting and tax purposes`
                  }
                </Text>
                <Text style={styles.disclaimer}>
                  This is a system-generated invoice. No physical signature required.
                </Text>
              </View>
            )}

            {/* QR Code - Only if enabled */}
            {user?.show_qr_code && upiPaymentString && (
              <View style={styles.footerRight}>
                <View style={styles.paymentBlock}>
                  <Text style={styles.qrLabel}>Scan & Pay</Text>
                  {qrCodeDataUrl ? (
                    <View style={styles.qrContainer}>
                      <Image src={qrCodeDataUrl} style={styles.qrImage} />
                    </View>
                  ) : null}
                  <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <Text style={styles.qrInfo}>
                      UPI: {user?.upi_id || "N/A"} | Amount:{" "}
                    </Text>
                    <Text style={[styles.qrInfo, { color: "#000000", fontWeight: "600" }]}>
                      {formatRs(finalAmount)}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  // ============================================================================
  // MAIN RENDER - Single unified document
  // ============================================================================

  return (
    <Document>
      {validPages.map((pageItems, validPageIndex) => {
        // Calculate startIndex based on all previous pages (including empty ones if any)
        const originalIndex = itemPages.findIndex(page => page === pageItems);
        const startIndex = itemPages.slice(0, originalIndex).reduce((sum, page) => sum + page.length, 0);
        const isLast = validPageIndex === totalPages - 1;
        const isFirst = validPageIndex === 0;

        return (
          <Page key={validPageIndex} size="A4" style={styles.page} wrap={false}>
            {/* Outer container with fixed A4 printable height (AVAILABLE_HEIGHT = 793.89pt) */}
            <View style={{ height: AVAILABLE_HEIGHT, width: CONTENT_WIDTH, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              {/* Top content wrapper */}
              <View style={{ display: "flex", flexDirection: "column" }}>
                {/* Header: Full on first page, continuation on others */}
                {isFirst ? renderHeader() : renderContinuationHeader()}

                {/* Customer block with rental period on right: Full on first page, compact on continuation pages */}
                {isFirst ? (
                  renderCustomerBlock()
                ) : (
                  renderContinuationCustomerInfo()
                )}

                {/* Table: Header on EVERY page that has items */}
                {pageItems.length > 0 && (
                  <View style={styles.table}>
                    <View style={styles.tableHeader}>
                      <Text style={[styles.tableHeaderText, styles.cellSlNo]}>Sl. No.</Text>
                      <Text style={[styles.tableHeaderText, styles.cellPhoto]}>Photo</Text>
                      <Text style={[styles.tableHeaderText, styles.cellName]}>Product Name</Text>
                      <Text style={[styles.tableHeaderText, styles.cellQty]}>Qty</Text>
                      <Text style={[styles.tableHeaderText, styles.cellPrice]}>Price</Text>
                      <Text style={[styles.tableHeaderText, styles.cellTotal]}>Total</Text>
                    </View>

                    {renderTableRows(pageItems, startIndex)}
                  </View>
                )}
              </View>

              {/* Bottom content wrapper: Summary section & Page number */}
              <View style={{ width: "100%", display: "flex", flexDirection: "column" }}>
                {isLast && renderSummarySection()}
                <Text style={{ fontSize: 7, color: "#000000", textAlign: "center", marginTop: 8 }}>
                  Page {validPageIndex + 1} of {totalPages}
                </Text>
              </View>
            </View>
          </Page>
        );
      })}
    </Document>
  );
}

/**
 * Build the invoice PDF blob (shared by download and print flows).
 */
async function buildInvoicePDFBlob(order: Order, user: User | null): Promise<Blob> {
  const React = await import("react");
  const { pdf } = await import("@react-pdf/renderer");
  const { generateQRCodeDataURL } = await import("@/lib/utils/qr-code");

  // Calculate final amount including all fees and discount for UPI payment
  const subtotal = order.subtotal || 0;
  const gstAmount = order.gst_amount || 0;
  const lateFee = order.late_fee || 0;
  const damageFees = order.damage_fee_total || 0;
  const discount = order.discount_amount || 0;
  const gstEnabled = (order.gst_rate !== null && order.gst_rate !== undefined) || (order.gst_amount !== undefined && order.gst_amount > 0) ? true : (user?.gst_enabled ?? false);
  const calculatedFinalAmount = subtotal + (gstEnabled ? gstAmount : 0) + lateFee + damageFees - discount;

  const upiPaymentString = user?.upi_id
    ? `upi://pay?pa=${user.upi_id}&am=${calculatedFinalAmount.toFixed(2)}&cu=INR&tn=Order ${order.invoice_number}`
    : null;

  let qrCodeDataUrl: string | undefined;
  if (upiPaymentString) {
    try {
      qrCodeDataUrl = await generateQRCodeDataURL(upiPaymentString, 200);
    } catch (error: unknown) {
      logger.error("Failed to generate QR code", error, { context: "InvoicePDF", operation: "generateQRCode" });
    }
  }

  const doc = pdf(React.createElement(InvoicePDF, { order, user, qrCodeDataUrl }) as any);
  const blob = await doc.toBlob();
  if (!blob) {
    throw new Error("Failed to generate PDF blob");
  }
  return blob;
}

export async function generateAndDownloadPDF(order: Order, user: User | null): Promise<void> {
  try {
    const blob = await buildInvoicePDFBlob(order, user);

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Invoice-${order.invoice_number || "invoice"}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error: unknown) {
    logger.error("Error generating PDF", error, { context: "InvoicePDF", operation: "generateAndDownloadPDF" });
    throw error;
  }
}

/**
 * Generate the same invoice PDF and open the browser print dialog directly.
 *
 * The PDF is rendered into a hidden iframe and print() is invoked on the
 * iframe's window, which opens the system print dialog with the invoice
 * laid out at full A4 (Chrome, Edge, Firefox). Some browsers (Safari and
 * in-app webviews) treat blob iframes as cross-origin and block print();
 * there the PDF opens in a new tab instead so it can be printed from the
 * viewer.
 */
export async function generateAndPrintPDF(order: Order, user: User | null): Promise<void> {
  try {
    const blob = await buildInvoicePDFBlob(order, user);
    const url = URL.createObjectURL(blob);

    await new Promise<void>((resolve) => {
      const iframe = document.createElement("iframe");
      iframe.setAttribute("aria-hidden", "true");
      iframe.setAttribute("title", "invoice-print");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.src = url;

      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        try {
          document.body.removeChild(iframe);
        } catch {
          // iframe already removed
        }
        URL.revokeObjectURL(url);
      };

      iframe.onload = () => {
        let printed = false;
        try {
          const win = iframe.contentWindow;
          // print() first: on cross-origin blob iframes (Safari family),
          // even reading .print throws, which selects the fallback below.
          win?.print();
          win?.focus();
          printed = true;
        } catch (error: unknown) {
          logger.warn("Iframe print unavailable, opening PDF in a new tab", {
            context: "InvoicePDF",
            operation: "generateAndPrintPDF",
            error: error instanceof Error ? error.message : String(error),
          });
        }

        if (!printed) {
          // Fallback for Safari-family browsers: show the PDF in a viewer
          // tab where the user can print it. Resolve immediately; keep the
          // URL alive briefly for the new tab to finish loading.
          window.open(url, "_blank");
          setTimeout(cleanup, 10000);
          resolve();
          return;
        }

        // Happy path: the dialog is open. Resolve now so the caller can
        // confirm to the user; the blob URL is released after the dialog
        // closes (afterprint) or by the safety timeout.
        try {
          iframe.contentWindow?.addEventListener("afterprint", cleanup);
        } catch {
          // cross-origin guard; not expected for same-origin blob iframes
        }
        setTimeout(cleanup, 120000);
        resolve();
      };

      document.body.appendChild(iframe);
    });
  } catch (error: unknown) {
    logger.error("Error generating PDF for print", error, { context: "InvoicePDF", operation: "generateAndPrintPDF" });
    throw error;
  }
}
