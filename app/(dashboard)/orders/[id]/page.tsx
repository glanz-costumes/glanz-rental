"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState, useEffect, useMemo, memo } from "react";
import { ArrowLeft, CheckCircle, Edit, AlertCircle, User, Phone, MapPin, ExternalLink, Calendar, FileText, PlayCircle, Clock, CalendarDays, Package, IndianRupee, Sparkles, Shield, Flag } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useOrder, useStartRental, useRefundSecurityDeposit, useCollectSecurityDeposit, useUpdateSecurityDeposit } from "@/lib/queries/orders";
import { formatDate, formatDateTime, calculateDays, formatCurrency, isOrderLate } from "@/lib/utils/date";
import { useToast } from "@/components/ui/toast";
import { useQueryClient } from "@tanstack/react-query";
import { InvoiceShare } from "@/components/invoice/invoice-share";
import { useUserStore } from "@/lib/stores/useUserStore";
import { OrderReturnSection } from "@/components/orders/order-return-section";
import { OrderTimeline } from "@/components/orders/order-timeline";
import { PageNavbar } from "@/components/layout/page-navbar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { CollectionUI } from "@/components/orders/collection-ui";

export default function OrderDetailsPage() {
  // ===== ALL HOOKS MUST BE CALLED FIRST - BEFORE ANY CONDITIONAL RETURNS =====

  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const { user } = useUserStore();
  const queryClient = useQueryClient();

  const orderId = params.id as string;

  // Query hooks - call unconditionally (useOrder handles invalid IDs gracefully)
  const validOrderId = (!orderId || orderId === "undefined" || orderId === "null") ? "" : orderId;
  const { data: order, isLoading, error: orderError } = useOrder(validOrderId);
  const startRentalMutation = useStartRental();
  const refundDepositMutation = useRefundSecurityDeposit();
  const collectDepositMutation = useCollectSecurityDeposit();
  const updateDepositMutation = useUpdateSecurityDeposit();

  // State hooks - call unconditionally
  const [showInvoiceDialog, setShowInvoiceDialog] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [collectAmount, setCollectAmount] = useState("");

  // Memoized error code - call unconditionally
  const errorCode = useMemo(() => (orderError as any)?.code || (orderError as any)?.status, [orderError]);

  // Memoize computed values - call unconditionally (safe even if order is null)
  const days = useMemo(() => {
    if (!order?.start_date || !order?.end_date) return 0;
    return calculateDays(order.start_date, order.end_date);
  }, [order?.start_date, order?.end_date]);

  const isCompleted = useMemo(() => order?.status === "completed", [order?.status]);
  const isScheduled = useMemo(() => order?.status === "scheduled", [order?.status]);

  const endDate = useMemo(() => {
    if (!order) return null;
    return (order as any).end_datetime || order.end_date;
  }, [order]);

  const isLate = useMemo(() => {
    if (!endDate || isCompleted || isScheduled) return false;
    return isOrderLate(endDate);
  }, [endDate, isCompleted, isScheduled]);

  const gstEnabled = useMemo(() => user?.gst_enabled ?? false, [user?.gst_enabled]);
  const gstRate = useMemo(() => user?.gst_rate || 5.00, [user?.gst_rate]);

  // Memoize damage fees breakdown for performance
  const damageFeesBreakdown = useMemo(() => {
    if (!order?.items) return { itemsWithDamage: [], totalDamageFee: 0 };

    const itemsWithDamage = order.items.filter((item: any) => (item.damage_fee || 0) > 0);
    const totalDamageFee = order.damage_fee_total || 0;

    return { itemsWithDamage, totalDamageFee };
  }, [order?.items, order?.damage_fee_total]);

  // Memoize return status calculations for performance
  const returnStatus = useMemo(() => {
    if (!order?.items || order.items.length === 0) {
      return { totalQuantity: 0, returnedQuantity: 0, missingQuantity: 0 };
    }

    const totalQuantity = order.items.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0);
    const returnedQuantity = order.items.reduce((sum: number, item: any) => sum + (Number(item.returned_quantity) || 0), 0);
    const missingQuantity = totalQuantity - returnedQuantity;

    return { totalQuantity, returnedQuantity, missingQuantity };
  }, [order?.items]);

  // Memoize subtotal calculation - fallback if not in database
  const calculatedSubtotal = useMemo(() => {
    if (!order?.items || order.items.length === 0) return 0;
    return order.items.reduce((sum: number, item: any) => {
      const lineTotal = item.line_total || (item.quantity * item.price_per_day) || 0;
      return sum + lineTotal;
    }, 0);
  }, [order?.items]);

  // Memoize GST calculation - fallback if not in database
  const calculatedGstAmount = useMemo(() => {
    if (!gstEnabled) return 0;
    const subtotal = order?.subtotal || calculatedSubtotal;
    const gstIncluded = user?.gst_included ?? false;

    if (gstIncluded) {
      // GST is included in price, extract it
      return subtotal - (subtotal / (1 + (gstRate / 100)));
    } else {
      // GST is added on top
      return subtotal * (gstRate / 100);
    }
  }, [order?.subtotal, calculatedSubtotal, gstEnabled, gstRate, user?.gst_included]);

  // Use database values if available, otherwise use calculated values
  const displaySubtotal = order?.subtotal ?? calculatedSubtotal;
  const displayGstAmount = order?.gst_amount ?? calculatedGstAmount;
  const displayTotalAmount = order?.total_amount ?? (displaySubtotal + (gstEnabled && !user?.gst_included ? displayGstAmount : 0));


  // Effect hooks - call unconditionally
  // Print functionality removed - no longer needed

  // Memoized status badge - call unconditionally
  const statusBadge = useMemo(() => {
    if (!order) return null;

    const badgeClass = "px-4 py-2 rounded-xl font-bold text-sm shadow-sm flex items-center gap-2";

    if (isScheduled) {
      return (
        <Badge className={`${badgeClass} bg-blue-500 text-white`}>
          <Calendar className="h-4 w-4" />
          Scheduled
        </Badge>
      );
    }
    if (isCompleted) {
      return (
        <Badge className={`${badgeClass} bg-green-500 text-white`}>
          <CheckCircle className="h-4 w-4" />
          Completed
        </Badge>
      );
    }
    if (order.status === "partially_returned") {
      return (
        <Badge className={`${badgeClass} bg-orange-500 text-white`}>
          <Package className="h-4 w-4" />
          Partially Returned
        </Badge>
      );
    }
    if (isLate) {
      return (
        <Badge className={`${badgeClass} bg-red-500 text-white pulse-glow`}>
          <AlertCircle className="h-4 w-4" />
          Late Return
        </Badge>
      );
    }
    if (order.status === "active") {
      return (
        <Badge className={`${badgeClass} bg-orange-500 text-white`}>
          <PlayCircle className="h-4 w-4" />
          Ongoing
        </Badge>
      );
    }
    if (order.status === "cancelled") {
      return (
        <Badge className={`${badgeClass} bg-gray-500 text-white`}>
          <AlertCircle className="h-4 w-4" />
          Cancelled
        </Badge>
      );
    }
    if (order.status === "flagged") {
      return (
        <Badge className={`${badgeClass} bg-amber-500 text-white`}>
          <Flag className="h-4 w-4" />
          Review Required
        </Badge>
      );
    }
    if (order.status === "pending_return") {
      return (
        <Badge className={`${badgeClass} bg-purple-500 text-white`}>
          <Package className="h-4 w-4" />
          Pending Return
        </Badge>
      );
    }
    return (
      <Badge className={`${badgeClass} bg-gray-500 text-white`}>
        {order.status}
      </Badge>
    );
  }, [order, isScheduled, isCompleted, isLate]);

  // Callback - call unconditionally
  const handleStartRental = async () => {
    if (!orderId || !validOrderId) return;
    try {
      await startRentalMutation.mutateAsync(orderId);
      showToast("Rental started successfully!", "success");
      router.refresh();
    } catch (error: any) {
      showToast(error.message || "Failed to start rental", "error");
    }
  };

  // ===== NOW ALL HOOKS ARE CALLED - SAFE TO DO CONDITIONAL RETURNS =====

  // Fix #2: Guard against invalid orderId
  if (!orderId || orderId === "undefined" || orderId === "null") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f7f9fb] via-white to-[#f7f9fb] p-4">
        <Card className="p-8 text-center bg-white/80 backdrop-blur-sm border-2 border-red-200 rounded-xl shadow-lg max-w-md mx-auto animate-fade-in">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <p className="text-red-700 font-bold text-lg mb-2">Invalid Order ID</p>
          <p className="text-sm text-gray-500 mb-4">
            The order ID in the URL is invalid: <code className="bg-gray-100 px-2 py-1 rounded font-mono">{orderId || "missing"}</code>
          </p>
          <Link href="/orders">
            <Button className="mt-4 premium-hover bg-gradient-to-r from-[#273492] to-[#1f2a7a]">Back to Orders</Button>
          </Link>
        </Card>
      </div>
    );
  }

  // Optimized loading state - Fast rendering
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f7f9fb] via-white to-[#f7f9fb] flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#273492] mx-auto" style={{ willChange: "transform" }} />
          <p className="text-gray-600 font-medium">Loading order details...</p>
        </div>
      </div>
    );
  }

  // Premium error state - Fast rendering
  if (orderError && errorCode !== "PGRST116" && errorCode !== 404) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f7f9fb] via-white to-[#f7f9fb] p-4">
        <Card className="p-8 text-center bg-white/80 backdrop-blur-sm border-2 border-red-200 rounded-xl shadow-lg max-w-md mx-auto animate-fade-in">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <p className="text-red-700 font-bold text-lg mb-2">Error loading order</p>
          <p className="text-sm text-red-600 mb-6">
            {orderError.message || "An error occurred while loading the order"}
          </p>
          <div className="flex gap-3 justify-center">
            <Link href="/orders">
              <Button variant="outline" className="premium-hover">Back to Orders</Button>
            </Link>
            <Button onClick={() => window.location.reload()} className="premium-hover">
              Retry
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Premium not found state - Fast rendering
  if (!order) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#f7f9fb] via-white to-[#f7f9fb] p-4">
        <Card className="p-8 text-center bg-white/80 backdrop-blur-sm border-2 border-gray-200 rounded-xl shadow-lg max-w-md mx-auto animate-fade-in">
          <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-700 font-bold text-lg mb-2">Order not found</p>
          <p className="text-sm text-gray-500 mb-6">
            The order you're looking for doesn't exist or you don't have permission to view it.
          </p>
          <Link href="/orders">
            <Button className="mt-4 premium-hover bg-gradient-to-r from-[#273492] to-[#1f2a7a]">
              Back to Orders
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  // Main render - order is guaranteed to exist here (after all conditional returns)

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f7f9fb] via-white to-[#f7f9fb] pb-24">
      {/* Premium Background Pattern - Fixed, won't cause re-renders */}
      <div className="fixed inset-0 -z-10 opacity-30 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(39,52,146,0.05),transparent_50%)]" />
      </div>

      {/* Modern Professional Navbar */}
      <PageNavbar
        title={order.invoice_number || "Order Details"}
        subtitle={`Order #${order.invoice_number}`}
        backHref="/orders"
        actions={
          <div className="flex items-center gap-2">
            <Link href={`/orders/${orderId}/edit`}>
              <button
                className="flex items-center justify-center w-10 h-10 rounded-xl hover:bg-gray-100 active:bg-gray-200 transition-all duration-200 text-gray-700 hover:text-gray-900 premium-hover"
                aria-label="Edit order"
              >
                <Edit className="h-5 w-5" />
              </button>
            </Link>
            {isScheduled && (
              <button
                onClick={handleStartRental}
                disabled={startRentalMutation.isPending}
                className="px-4 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 flex items-center gap-2 shadow-lg hover:shadow-xl premium-hover"
              >
                {startRentalMutation.isPending ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    <span>Starting...</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="h-4 w-4" />
                    <span>Start Rental</span>
                  </>
                )}
              </button>
            )}
          </div>
        }
      />

      <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">
        {/* Main Content Grid - Shopify-like Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Main Content (2/3 width on desktop) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Premium Order Status & Info Card - GPU Accelerated */}
            <Card
              className="p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg rounded-xl premium-hover"
              style={{
                animation: "fadeInUp 0.5s ease-out forwards",
                opacity: 0,
                willChange: "transform, opacity",
              }}
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-gray-900 via-[#273492] to-gray-900 bg-clip-text text-transparent mb-1">
                    {order.invoice_number}
                  </h2>
                  <p className="text-sm text-gray-500 font-medium">
                    {order.booking_date
                      ? formatDateTime(order.booking_date)
                      : formatDateTime(order.created_at)}
                  </p>
                </div>
                <div style={{
                  animation: "fadeInUp 0.5s ease-out 0.1s forwards",
                  opacity: 0,
                  willChange: "transform, opacity",
                }}>
                  {statusBadge}
                </div>
              </div>

              {/* Premium Customer Info */}
              {order.customer && (
                <div className="pt-6 border-t border-gray-200/60">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#273492]/20 to-[#273492]/10 flex items-center justify-center shadow-sm premium-hover">
                        <User className="h-6 w-6 text-[#273492]" />
                      </div>
                      <div>
                        <Link
                          href={`/customers/${order.customer.id}`}
                          className="text-base font-bold text-gray-900 hover:text-[#273492] transition-all duration-200 flex items-center gap-2 group"
                        >
                          {order.customer.name || "Unknown Customer"}
                          <ExternalLink className="h-4 w-4 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                        </Link>
                        {order.customer.phone && (
                          <a
                            href={`tel:${order.customer.phone}`}
                            className="text-sm text-gray-600 hover:text-[#273492] transition-all duration-200 flex items-center gap-2 mt-1"
                          >
                            <Phone className="h-4 w-4" />
                            <span className="font-semibold">{order.customer.phone}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </Card>

            {/* Premium Rental Period Card - GPU Accelerated */}
            <Card
              className="p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg rounded-xl premium-hover"
              style={{
                animation: "fadeInUp 0.5s ease-out 0.2s forwards",
                opacity: 0,
                willChange: "transform, opacity",
              }}
            >
              <h3 className="text-lg font-bold text-gray-900 mb-5 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#273492]" />
                Rental Period
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`p-5 rounded-xl border-2 transition-all duration-300 premium-hover ${isLate ? "bg-red-50/50 border-red-200" : "bg-gradient-to-br from-gray-50 to-blue-50/30 border-gray-200"
                  }`}>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Start Date</p>
                  <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-[#273492]" />
                    {formatDateTime((order as any).start_datetime || order.start_date)}
                  </p>
                </div>
                <div className={`p-5 rounded-xl border-2 transition-all duration-300 premium-hover ${isLate ? "bg-red-50/50 border-red-200 pulse-glow" : "bg-gradient-to-br from-gray-50 to-blue-50/30 border-gray-200"
                  }`}>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">End Date</p>
                  <p className={`text-sm font-bold flex items-center gap-2 ${isLate ? "text-red-600" : "text-gray-900"
                    }`}>
                    <CalendarDays className="h-4 w-4" />
                    {formatDateTime((order as any).end_datetime || order.end_date)}
                  </p>
                </div>
              </div>
              <div className="mt-5 pt-5 border-t border-gray-200/60 flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-[#273492]" />
                  <span className="text-sm text-gray-600 font-medium">
                    Duration: <span className="font-bold text-gray-900">{days} {days === 1 ? "day" : "days"}</span>
                  </span>
                </div>
                {isLate && order.late_fee && order.late_fee > 0 && (
                  <Badge className="bg-red-500 text-white px-3 py-1.5 pulse-glow shadow-sm">
                    Late Fee: {formatCurrency(order.late_fee)}
                  </Badge>
                )}
              </div>
            </Card>

            {/* Return Section - Show for all non-cancelled orders */}
            {/* Checkbox disabled for scheduled orders, enabled for active/ongoing orders */}
            {order.status !== "cancelled" && (
              <div>
                {/* ✅ CRITICAL FIX: Show warning if items are missing */}
                {(!order.items || order.items.length === 0) && (
                  <Card className="p-4 mb-4 bg-yellow-50 border-yellow-200 border-2 rounded-xl">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="text-yellow-800 font-semibold mb-1">⚠️ No Items Found</p>
                        <p className="text-yellow-700 text-sm">
                          This order appears to have no items. This may indicate:
                        </p>
                        <ul className="text-yellow-700 text-sm mt-2 ml-4 list-disc space-y-1">
                          <li>Items were not saved during order creation</li>
                          <li>Database connection issue during item insertion</li>
                          <li>Row Level Security (RLS) policy blocking item access</li>
                        </ul>
                        <p className="text-yellow-700 text-sm mt-2 font-medium">
                          Please check the browser console for error details or contact support.
                        </p>
                      </div>
                    </div>
                  </Card>
                )}

                <OrderReturnSection
                  order={order}
                  disabled={isScheduled} // Disable checkbox for scheduled orders, enable for active/ongoing
                  onReturnComplete={() => {
                    // Invalidate and refetch order data to show updated return information
                    queryClient.invalidateQueries({ queryKey: ["order", orderId] });
                    queryClient.invalidateQueries({ queryKey: ["order-timeline", orderId] });
                    queryClient.refetchQueries({ queryKey: ["order", orderId] });
                    queryClient.refetchQueries({ queryKey: ["order-timeline", orderId] });
                    router.refresh();
                  }}
                />
              </div>
            )}

            {/* Premium Scheduled Order Action Card - GPU Accelerated */}
            {isScheduled && (
              <Card
                className="p-6 bg-gradient-to-br from-blue-50/80 to-blue-100/50 border-2 border-blue-200 rounded-xl shadow-lg"
                style={{
                  animation: "fadeInUp 0.5s ease-out 0.3s forwards",
                  opacity: 0,
                  willChange: "transform, opacity",
                }}
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-blue-500 flex items-center justify-center shadow-sm">
                    <Calendar className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-blue-900">Scheduled Rental</h3>
                    <p className="text-xs text-blue-600 mt-0.5 font-medium">Ready to begin rental period</p>
                  </div>
                </div>
                <p className="text-sm text-gray-700 mb-5 font-medium">
                  Scheduled to start: <span className="font-bold">{formatDateTime((order as any).start_datetime || order.start_date)}</span>
                </p>
                <Button
                  onClick={handleStartRental}
                  disabled={startRentalMutation.isPending}
                  className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white rounded-xl h-12 font-bold shadow-lg hover:shadow-xl premium-hover transition-all duration-200"
                >
                  {startRentalMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent mr-2" />
                      Starting Rental...
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-5 w-5 mr-2" />
                      Start Rental Now
                    </>
                  )}
                </Button>
              </Card>
            )}

            {/* Order Timeline */}
            <div>
              <OrderTimeline orderId={orderId} />
            </div>
          </div>

          {/* Right Column - Premium Summary & Actions (1/3 width on desktop) */}
          <div className="lg:col-span-1 space-y-6">
            {/* Premium Order Summary - Scrolls with page */}
            <Card
              className="p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg rounded-xl premium-hover"
              style={{
                animation: "fadeInUp 0.5s ease-out 0.1s forwards",
                opacity: 0,
                willChange: "transform, opacity",
              }}
            >
              <h3 className="text-lg font-bold text-gray-900 mb-5 flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#273492]" />
                Summary
              </h3>
              <div className="space-y-4">
                {/* Order Totals - Always visible */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">Order Totals</p>

                  {/* Subtotal */}
                  <div className="flex items-center justify-between py-1">
                    <span className="text-sm text-gray-600 font-medium">Subtotal</span>
                    <span className="text-sm font-bold text-gray-900">
                      {formatCurrency(displaySubtotal)}
                    </span>
                  </div>

                  {/* GST */}
                  {displayGstAmount > 0 && (
                    <div className="flex items-center justify-between py-1">
                      <span className="text-sm text-gray-600 font-medium">GST ({gstRate}%)</span>
                      <span className="text-sm font-bold text-gray-900">
                        {formatCurrency(displayGstAmount)}
                      </span>
                    </div>
                  )}

                  {/* Grand Total */}
                  <div className="flex items-center justify-between py-2 border-t border-gray-300 mt-2">
                    <span className="text-base font-bold text-gray-900">Grand Total</span>
                    <span className="text-lg font-bold text-[#273492]">
                      {formatCurrency(displayTotalAmount)}
                    </span>
                  </div>
                </div>

                {/* Security Deposit Section - Show if exists */}
                {(order.security_deposit_amount || 0) > 0 && (
                  <div className="space-y-2 bg-blue-50/30 -mx-2 px-2 py-3 rounded border-t border-gray-200 pt-4">
                    <p className="text-xs font-semibold text-gray-700 mb-2 uppercase tracking-wide">Security Deposit Accounting</p>

                    {/* Security Deposit */}
                    <div className="flex items-center justify-between py-1">
                      <span className="text-xs text-gray-600 font-medium">Security Deposit</span>
                      <span className="text-xs font-bold text-green-600">
                        +{formatCurrency(order.security_deposit_amount || 0)}
                      </span>
                    </div>

                    {/* Deductions */}
                    <div className="pl-3 space-y-1 border-l-2 border-gray-300">
                      {/* Rental Amount */}
                      <div className="flex items-center justify-between py-0.5">
                        <span className="text-xs text-gray-500">Rental Amount</span>
                        <span className="text-xs font-semibold text-red-600">
                          -{formatCurrency(displaySubtotal)}
                        </span>
                      </div>

                      {/* GST */}
                      {displayGstAmount > 0 && (
                        <div className="flex items-center justify-between py-0.5">
                          <span className="text-xs text-gray-500">GST ({gstRate}%)</span>
                          <span className="text-xs font-semibold text-red-600">
                            -{formatCurrency(displayGstAmount)}
                          </span>
                        </div>
                      )}

                      {/* Damage Fees */}
                      {(order.damage_fee_total || 0) > 0 && (
                        <div className="flex items-center justify-between py-0.5">
                          <span className="text-xs text-gray-500">Damage Fees</span>
                          <span className="text-xs font-semibold text-red-600">
                            -{formatCurrency(order.damage_fee_total || 0)}
                          </span>
                        </div>
                      )}

                      {/* Late Fees */}
                      {(order.late_fee || 0) > 0 && (
                        <div className="flex items-center justify-between py-0.5">
                          <span className="text-xs text-gray-500">Late Fees</span>
                          <span className="text-xs font-semibold text-red-600">
                            -{formatCurrency(order.late_fee || 0)}
                          </span>
                        </div>
                      )}

                      {/* Already Refunded */}
                      {(order.security_deposit_refunded_amount || 0) > 0 && (
                        <div className="flex items-center justify-between py-0.5">
                          <span className="text-xs text-gray-500">Already Refunded</span>
                          <span className="text-xs font-semibold text-blue-600">
                            -{formatCurrency(order.security_deposit_refunded_amount || 0)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Final Balance & Action Button */}
                    {(() => {
                      const deposit = order.security_deposit_amount || 0;
                      const rentalAmount = displaySubtotal;
                      const gst = displayGstAmount;
                      const damages = order.damage_fee_total || 0;
                      const lateFees = order.late_fee || 0;
                      const alreadyRefunded = order.security_deposit_refunded_amount || 0;
                      const alreadyCollected = order.additional_amount_collected || 0;

                      // Balance = Deposit - (Rental + GST + Damages + Late Fees) - Already Refunded + Already Collected
                      const balance = deposit - rentalAmount - gst - damages - lateFees - alreadyRefunded + alreadyCollected;

                      // If balance > 0: We owe customer (Refund)
                      // If balance < 0: Customer owes us (Collect)
                      // If balance = 0: Settled
                      const needsRefund = balance > 0;
                      const needsCollection = balance < 0;
                      const amountToHandle = Math.abs(balance);
                      const isSettled = balance === 0;

                      return (
                        <>
                          <div className={`flex items-center justify-between py-2 mt-2 border-t border-gray-300 ${needsRefund ? 'bg-green-50' : needsCollection ? 'bg-red-50' : 'bg-gray-50'} -mx-2 px-2 rounded`}>
                            <span className="text-sm font-bold text-gray-900">
                              {needsRefund ? 'Amount to Refund' : needsCollection ? 'Amount to Collect' : 'Balance'}
                            </span>
                            <span className={`text-base font-bold ${needsRefund ? 'text-green-600' : needsCollection ? 'text-red-600' : 'text-gray-600'}`}>
                              {formatCurrency(amountToHandle)}
                              {isSettled && ' ✓'}
                            </span>
                          </div>

                          {/* Action Button - Only show if not settled and not already processed */}
                          {!isSettled && (
                            <div className="mt-3">
                              {needsCollection ? (
                                <CollectionUI
                                  orderId={order.id}
                                  totalToCollect={amountToHandle}
                                  alreadyCollected={alreadyCollected}
                                  onCollect={async (amount) => {
                                    try {
                                      const supabase = (await import("@/lib/supabase/client")).createClient();
                                      const newTotal = alreadyCollected + amount;

                                      const { error } = await (supabase
                                        .from("orders") as any)
                                        .update({ additional_amount_collected: newTotal })
                                        .eq("id", order.id);

                                      if (error) throw error;

                                      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
                                      queryClient.refetchQueries({ queryKey: ["order", orderId] });
                                      showToast(`Collected ${formatCurrency(amount)} successfully!`, "success");
                                    } catch (error: any) {
                                      showToast(error.message || "Failed to record collection", "error");
                                    }
                                  }}
                                />
                              ) : needsRefund ? (
                                <Button
                                  onClick={async () => {
                                    try {
                                      await refundDepositMutation.mutateAsync({
                                        orderId: order.id,
                                        amount: amountToHandle,
                                      });
                                      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
                                      queryClient.refetchQueries({ queryKey: ["order", orderId] });
                                      showToast(`Refunded ${formatCurrency(amountToHandle)} successfully!`, "success");
                                    } catch (error: any) {
                                      showToast(error.message || "Failed to process refund", "error");
                                    }
                                  }}
                                  disabled={refundDepositMutation.isPending}
                                  className="w-full bg-green-500 hover:bg-green-600 text-white font-semibold py-3 rounded-lg"
                                >
                                  {refundDepositMutation.isPending ? (
                                    <>
                                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2 inline-block" />
                                      Processing...
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle className="h-4 w-4 mr-2 inline-block" />
                                      Refund {formatCurrency(amountToHandle)}
                                    </>
                                  )}
                                </Button>
                              ) : null}
                            </div>
                          )}
                        </>
                      );
                    })()}


                  </div>
                )}
              </div>
            </Card>


            {/* Security Deposit Card - Always Visible with Breakdown */}
            <Card
              className="p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg rounded-xl premium-hover"
            >
              <h3 className="text-lg font-bold text-gray-900 mb-5 flex items-center gap-2">
                <Shield className="h-5 w-5 text-[#273492]" />
                Security Deposit
              </h3>
              <div className="space-y-3">
                {/* Deposit Amount - Read Only Display */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between py-2">
                    <span className="text-sm font-medium text-gray-700">Deposit Amount</span>
                    <span className="text-2xl font-bold text-gray-900">
                      {formatCurrency(order.security_deposit_amount || 0)}
                    </span>
                  </div>

                  {/* Remaining Balance - Prominent Display */}
                  {(order.security_deposit_amount || 0) > 0 && (
                    <div className="flex items-center justify-between py-3 px-4 bg-blue-50 border border-blue-200 rounded-lg">
                      <span className="text-sm font-bold text-blue-900">Available to Refund</span>
                      <span className="text-2xl font-bold text-blue-600">
                        {formatCurrency(
                          Math.max(0,
                            (order.security_deposit_amount || 0) -
                            (order.subtotal || order.total_amount || 0) -
                            (order.gst_amount || 0) -
                            (order.damage_fee_total || 0) -
                            (order.late_fee || 0) -
                            (order.security_deposit_refunded_amount || 0)
                          )
                        )}
                      </span>
                    </div>
                  )}
                </div>

                {/* Deposit Breakdown - Simplified */}
                {(order.security_deposit_amount || 0) > 0 && (
                  <div className="space-y-2 pt-3 border-t border-gray-200">
                    {/* Total Deductions */}
                    {(() => {
                      const totalDeductions =
                        (order.subtotal || order.total_amount || 0) +
                        (order.gst_amount || 0) +
                        (order.damage_fee_total || 0) +
                        (order.late_fee || 0);

                      if (totalDeductions > 0) {
                        return (
                          <div className="flex items-center justify-between py-2">
                            <span className="text-sm text-gray-600">Total Deductions</span>
                            <span className="text-sm font-bold text-red-600">
                              -{formatCurrency(totalDeductions)}
                            </span>
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                )}

                {/* Collection Status */}
                <div className="flex items-center justify-between py-2 border-t border-gray-200">
                  <span className="text-sm text-gray-600 font-medium">Status</span>
                  <span>
                    {(() => {
                      const deposit = order.security_deposit_amount || 0;
                      const rentalAmount = order.subtotal || order.total_amount || 0;
                      const gst = order.gst_amount || 0;
                      const damages = order.damage_fee_total || 0;
                      const lateFees = order.late_fee || 0;
                      const refunded = order.security_deposit_refunded_amount || 0;

                      // Calculate what should be refunded (after all deductions)
                      const shouldBeRefunded = Math.max(0, deposit - rentalAmount - gst - damages - lateFees);
                      const isFullyRefunded = refunded >= shouldBeRefunded && shouldBeRefunded > 0;

                      if (order.security_deposit_refunded || isFullyRefunded) {
                        return (
                          <Badge className="bg-green-100 text-green-700 px-3 py-1">
                            Fully Refunded
                          </Badge>
                        );
                      } else if (refunded > 0) {
                        return (
                          <Badge className="bg-orange-100 text-orange-700 px-3 py-1">
                            Partially Refunded
                          </Badge>
                        );
                      } else if (order.security_deposit_collected) {
                        return (
                          <Badge className="bg-blue-100 text-blue-700 px-3 py-1">
                            Collected
                          </Badge>
                        );
                      } else {
                        return (
                          <Badge className="bg-yellow-100 text-yellow-700 px-3 py-1">
                            Pending Collection
                          </Badge>
                        );
                      }
                    })()}
                  </span>
                </div>

                {/* Refund Date */}
                {order.security_deposit_refund_date && (
                  <div className="flex items-center justify-between py-2 border-t border-gray-200">
                    <span className="text-sm text-gray-600 font-medium">Last Refund</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {formatDateTime(order.security_deposit_refund_date)}
                    </span>
                  </div>
                )}

                {/* Action Buttons */}
                {(order.security_deposit_amount || 0) > 0 && (
                  <div className="pt-3 border-t border-gray-200 flex gap-2">
                    {/* Collect Button */}
                    {!order.security_deposit_collected && !order.security_deposit_refunded && (
                      <Button
                        onClick={async () => {
                          try {
                            await collectDepositMutation.mutateAsync(order.id);
                            showToast("Deposit marked as collected!", "success");
                          } catch (error: any) {
                            showToast(error.message || "Failed to mark deposit as collected", "error");
                          }
                        }}
                        disabled={collectDepositMutation.isPending}
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        {collectDepositMutation.isPending ? "Collecting..." : "Mark Collected"}
                      </Button>
                    )}

                    {/* Refund Button - Show if collected, has balance, and items returned */}
                    {order.security_deposit_collected && !order.security_deposit_refunded && (() => {
                      // Check if any items have been returned or order is completed/cancelled
                      const hasReturns = order.items?.some((item: any) =>
                        item.return_status === 'returned' ||
                        item.return_status === 'partial' ||
                        (item.returned_quantity && item.returned_quantity > 0)
                      );
                      const isOrderFlagged = order.status === 'completed' || order.status === 'cancelled';
                      const canRefund = hasReturns || isOrderFlagged;

                      // Calculate refundable amount
                      const refundableAmount =
                        (order.security_deposit_amount || 0) -
                        (order.subtotal || order.total_amount || 0) -
                        (order.gst_amount || 0) -
                        (order.damage_fee_total || 0) -
                        (order.late_fee || 0) -
                        (order.security_deposit_refunded_amount || 0);

                      // Hide button if nothing to refund
                      if (refundableAmount <= 0) return null;

                      return (
                        <Button
                          onClick={async () => {
                            if (!confirm(`Refund ${formatCurrency(refundableAmount)}?`)) return;

                            try {
                              await refundDepositMutation.mutateAsync({
                                orderId: order.id,
                                amount: refundableAmount,
                              });
                              showToast(`Successfully refunded ${formatCurrency(refundableAmount)}!`, "success");
                            } catch (error: any) {
                              showToast(error.message || "Failed to refund deposit", "error");
                            }
                          }}
                          disabled={refundDepositMutation.isPending || !canRefund}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                          title={!canRefund ? "Refund available after product return or order completion" : ""}
                        >
                          {refundDepositMutation.isPending ? "Refunding..." : "Refund Deposit"}
                        </Button>
                      );
                    })()}
                  </div>
                )}
              </div>
            </Card>


            {/* Premium Invoice Actions */}
            <Card
              className="p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg rounded-xl premium-hover"
              style={{
                animation: "fadeInUp 0.5s ease-out 0.2s forwards",
                opacity: 0,
                willChange: "transform, opacity",
              }}
            >
              <h3 className="text-lg font-bold text-gray-900 mb-5 flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#273492]" />
                Invoice
              </h3>
              <InvoiceShare
                order={order}
                user={user}
                showInvoice={showInvoiceDialog}
                onShowInvoiceChange={setShowInvoiceDialog}
              />
            </Card>

            {/* Premium Additional Info */}
            <Card
              className="p-6 bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg rounded-xl premium-hover"
              style={{
                animation: "fadeInUp 0.5s ease-out 0.3s forwards",
                opacity: 0,
                willChange: "transform, opacity",
              }}
            >
              <h3 className="text-lg font-bold text-gray-900 mb-5">Details</h3>
              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-gray-200/60">
                  <span className="text-gray-600 font-medium">Order ID</span>
                  <span className="font-mono text-gray-900 text-xs bg-gray-100 px-2 py-1 rounded">{order.id.slice(0, 8)}...</span>
                </div>
                {order.staff && (
                  <div className="flex items-center justify-between py-2 border-b border-gray-200/60">
                    <span className="text-gray-600 font-medium">Created by</span>
                    <span className="text-gray-900 font-semibold">{order.staff.full_name || order.staff.username}</span>
                  </div>
                )}
                {order.branch && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600 font-medium">Branch</span>
                    <span className="text-gray-900 font-semibold">{order.branch.name}</span>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div >

      {/* Image Lightbox for Product Images */}
      {
        selectedImage && (
          <ImageLightbox
            imageUrl={selectedImage}
            isOpen={!!selectedImage}
            onClose={() => setSelectedImage(null)}
            alt="Product image"
          />
        )
      }
    </div >
  );
}
