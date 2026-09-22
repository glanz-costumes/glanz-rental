"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StandardButton } from "@/components/shared/standard-button";
import { Card } from "@/components/ui/card";
import { AlertCircle, Shield } from "lucide-react";
import Link from "next/link";
import { useUserStore } from "@/lib/stores/useUserStore";
import { useOrderDraftStore, useOrderSubtotal, useOrderGrandTotal, useOrderGst } from "@/lib/stores/useOrderDraftStore";
import { useOrder, useUpdateOrder, useUpdateOrderBilling, useUpdateScheduledOrder } from "@/lib/queries/orders";
import { calculateDays } from "@/lib/utils/date";
import { createClient } from "@/lib/supabase/client";
import { syncCompanySettingsIntoUserStore } from "@/lib/utils/company-settings";
import { canEditScheduledOrder, canEditOrder, calculateRecommendedDeposit } from "@/domain/orders";
import { useToast } from "@/components/ui/toast";
import { handleApiError } from "@/lib/utils/error-handler";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import type { OrderItem, Customer, Order } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { differenceInMinutes } from "date-fns";

// Reusable Components (same as create order page)
import { OrderFormSection } from "@/components/orders/order-form-section";
import { OrderDateTimeSection } from "@/components/orders/order-datetime-section";
import { OrderItemsSection } from "@/components/orders/order-items-section";
import { OrderSummarySection } from "@/components/orders/order-summary-section";
import { OrderInvoiceSection } from "@/components/orders/order-invoice-section";
import { PageNavbar } from "@/components/layout/page-navbar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export default function EditOrderPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useUserStore();
  const { showToast } = useToast();
  const orderId = params.id as string;
  const updateOrderMutation = useUpdateOrder();
  const updateScheduledOrderMutation = useUpdateScheduledOrder();
  const updateBillingMutation = useUpdateOrderBilling();

  const { data: order, isLoading: orderLoading } = useOrder(orderId);

  const {
    draft,
    setStartDate,
    setEndDate,
    setInvoiceNumber,
    setSecurityDeposit,
    addItem,
    updateItem,
    removeItem,
    loadOrder,
    clearDraft,
    setGstRate,
  } = useOrderDraftStore();

  // Use optimized selectors
  const subtotal = useOrderSubtotal();
  const gstAmount = useOrderGst();
  const grandTotal = useOrderGrandTotal();

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [hasPendingUploads, setHasPendingUploads] = useState(false);
  const [editMode, setEditMode] = useState<"full" | "invoice-only">("full");

  // Load order data into draft when order loads
  useEffect(() => {
    if (order) {
      loadOrder(order);
      if (order.customer) {
        setSelectedCustomer(order.customer);
      }
    }
    // Cleanup on unmount only
    return () => {
      // Only clear draft if we're leaving the page
      if (!order) {
        clearDraft();
      }
    };
  }, [order?.id]); // Only depend on order.id to prevent unnecessary re-runs

  // ✅ COMPANY GST: Re-sync the admin's current GST settings when editing an
  // order so recalculated bills use the latest company rate.
  useEffect(() => {
    if (!user || user.role === "super_admin") return;
    syncCompanySettingsIntoUserStore(createClient()).catch(() => {});
  }, [user?.id]);

  const days = draft.end_date && draft.start_date
    ? calculateDays(draft.start_date, draft.end_date)
    : 0;

  // Values already computed via selectors above
  const gstIncluded = user?.gst_included ?? false;
  const gstEnabled = user?.gst_enabled ?? false;
  // Effective rate: per-order override, else the company rate when GST is on.
  // Persisted on every save so bills always show the exact GST % applied.
  const effectiveGstRate =
    draft.gst_rate !== undefined
      ? draft.gst_rate
      : gstEnabled
        ? user?.gst_rate ?? 5.00
        : undefined;

  // Check if order can be fully edited using the centralized helper
  // Super admin can edit any order
  const canEditFull = useMemo(() => {
    if (!order) return false;

    // Use centralized canEditOrder which handles superadmin override
    const { canEdit, editMode } = canEditOrder(order, user?.role);
    return canEdit && editMode === "full";
  }, [order, user?.role]);

  // Set edit mode based on order status
  useEffect(() => {
    if (order) {
      if (canEditFull) {
        setEditMode("full");
      } else {
        setEditMode("invoice-only");
      }
    }
  }, [order?.status, canEditFull]); // Only depend on order.status

  // Memoize handlers for performance (same pattern as create order page)
  const handleAddItem = (item: OrderItem) => {
    addItem(item);
  };

  const handleUpdateItem = (index: number, field: keyof OrderItem, value: any) => {
    const item = draft.items[index];
    const updates: Partial<OrderItem> = { [field]: value };

    // Calculate line total: quantity × price (days not included in calculation)
    if (field === "quantity" || field === "price_per_day") {
      const quantity = updates.quantity ?? item.quantity;
      const pricePerDay = updates.price_per_day ?? item.price_per_day;

      // Line total = quantity × price (no days multiplier)
      updates.line_total = quantity * pricePerDay;
    }

    updateItem(index, updates);
  };

  const handleUpdateBilling = async () => {
    if (!draft.invoice_number) {
      showToast("Please enter an invoice number", "error");
      return;
    }

    try {
      await updateBillingMutation.mutateAsync({
        orderId: orderId,
        invoice_number: draft.invoice_number,
        subtotal: subtotal,
        gst_amount: gstEnabled && gstAmount > 0 ? gstAmount : 0,
        total_amount: grandTotal,
        gstRate: effectiveGstRate,
      });

      showToast("Invoice details updated successfully!", "success");
      router.push(`/orders/${orderId}`);
    } catch (error: unknown) {
      const errorMessage = handleApiError(error, { operation: "updateInvoiceDetails" });
      showToast(errorMessage, "error");
    }
  };

  const handleUpdateOrder = async () => {
    if (!selectedCustomer) {
      showToast("Please select a customer", "error");
      return;
    }

    if (!draft.end_date) {
      showToast("Please select an end date", "error");
      return;
    }

    if (draft.items.length === 0) {
      showToast("Please add at least one item", "error");
      return;
    }

    if (!draft.invoice_number) {
      showToast("Please enter an invoice number", "error");
      return;
    }

    // ✅ VALIDATION: Check for pending uploads (same as create order page)
    const itemsWithBlobUrls: number[] = [];
    const itemsWithoutValidPhotos: number[] = [];

    draft.items.forEach((item, index) => {
      if (item.photo_url?.startsWith("blob:")) {
        itemsWithBlobUrls.push(index + 1);
      }
      if (!item.photo_url || item.photo_url.trim() === "") {
        itemsWithoutValidPhotos.push(index + 1);
      }
    });

    if (itemsWithBlobUrls.length > 0) {
      const itemList = itemsWithBlobUrls.length === 1
        ? `item ${itemsWithBlobUrls[0]}`
        : `items ${itemsWithBlobUrls.join(', ')}`;
      showToast(
        `Please wait for ${itemList} to finish uploading before saving the order.`,
        "error"
      );
      return;
    }

    if (itemsWithoutValidPhotos.length > 0) {
      const itemList = itemsWithoutValidPhotos.length === 1
        ? `Item ${itemsWithoutValidPhotos[0]}`
        : `Items ${itemsWithoutValidPhotos.join(', ')}`;
      showToast(`${itemList} ${itemsWithoutValidPhotos.length === 1 ? 'is' : 'are'} missing images. Please upload images for all items.`, "error");
      return;
    }

    if (hasPendingUploads) {
      showToast("Please wait for all uploads to complete before saving", "error");
      return;
    }

    // ✅ FIX (Issue D1, D2, D6): Comprehensive item validation (same as create order)
    const invalidItems: Array<{ index: number; reason: string }> = [];

    draft.items.forEach((item, index) => {
      if (!item.quantity || item.quantity <= 0) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Quantity must be greater than 0` });
      }
      if (item.quantity > 1000) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Quantity cannot exceed 1000` });
      }
      if (!item.price_per_day || item.price_per_day <= 0) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Price per day must be greater than 0` });
      }
      if (!item.product_name || item.product_name.trim().length === 0) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Product name is required` });
      }
      // Validate line_total calculation (quantity × price - no days multiplier)
      const expectedLineTotal = (item.quantity || 0) * (item.price_per_day || 0);
      const tolerance = 0.01;
      if (Math.abs((item.line_total || 0) - expectedLineTotal) > tolerance) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Line total calculation mismatch. Please update the item.` });
      }
    });

    if (invalidItems.length > 0) {
      const errorMessage = invalidItems.length === 1
        ? invalidItems[0].reason
        : `Multiple items have issues:\n${invalidItems.map(i => `• ${i.reason}`).join('\n')}`;
      showToast(errorMessage, "error");
      return;
    }

    // ✅ VALIDATION: Check if order can still be edited (in case user kept page open)
    if (!order) {
      showToast("Order not found", "error");
      router.push(`/orders/${orderId}`);
      return;
    }

    // Super admin can edit any order - bypass status restrictions
    const isSuperAdmin = user?.role === "super_admin";

    if (!isSuperAdmin) {
      // For scheduled orders, use the centralized helper
      if (order.status === "scheduled") {
        if (!canEditScheduledOrder(order)) {
          showToast("This scheduled order can no longer be edited. The rental start time has already passed.", "error");
          router.push(`/orders/${orderId}`);
          return;
        }
      } else if (order.status === "active") {
        // Legacy check for active orders (10 minute window)
        const activeSince = (order as any).start_datetime || order.start_date;
        if (activeSince) {
          const activeSinceDate = new Date(activeSince);
          const now = new Date();
          const minutesSinceActive = differenceInMinutes(now, activeSinceDate);
          if (minutesSinceActive > 10) {
            showToast("This order can no longer be edited. It has been active for more than 10 minutes.", "error");
            router.push(`/orders/${orderId}`);
            return;
          }
        }
      } else {
        showToast("This order cannot be edited.", "error");
        router.push(`/orders/${orderId}`);
        return;
      }
    }

    // ✅ VALIDATION: Validate dates
    const now = new Date();
    const startDate = new Date(draft.start_date);
    const endDate = new Date(draft.end_date);

    // Basic validation: End date must be after start date (applies to everyone)
    if (endDate <= startDate) {
      showToast("End date must be after start date", "error");
      return;
    }

    // Super admin can edit dates freely - skip strict date validations
    // They may need to correct historical data or fix order issues
    if (!isSuperAdmin) {
      // For scheduled orders, start date must be in the future
      if (order.status === "scheduled") {
        if (startDate <= now) {
          showToast("Start date must be in the future for scheduled orders", "error");
          return;
        }
      } else if (order.status === "active") {
        // For active orders (non-superadmin), don't allow changing start to future
        // Allow keeping past start date as-is since order has already started
        // No validation needed - order is already ongoing
      }

      // For non-superadmin, end date cannot be in the past (except for completed orders)
      if (endDate < now && order.status !== "completed" && order.status !== "cancelled") {
        showToast("End date cannot be in the past", "error");
        return;
      }

      // For scheduled orders, ensure new start date doesn't make it non-scheduled
      if (order.status === "scheduled" && startDate <= now) {
        showToast("Cannot change start date to past. The order would no longer be scheduled.", "error");
        return;
      }
    }

    try {
      // IMPORTANT: total_amount contains ONLY rental amount (subtotal + GST)
      // Security deposit is NOT updated here (it's managed separately)
      // Security deposit is NOT included in total_amount calculation

      // Use the appropriate mutation based on order status
      // Super admin can edit any order - will use appropriate mutation based on status
      if (order.status === "scheduled") {
        // Use scheduled order mutation for structural edits
        await updateScheduledOrderMutation.mutateAsync({
          orderId: orderId,
          invoice_number: draft.invoice_number,
          start_date: draft.start_date,
          end_date: draft.end_date,
          total_amount: grandTotal, // Rental amount only (subtotal + GST), NOT including security deposit
          subtotal: subtotal,
          gst_amount: gstEnabled && gstAmount > 0 ? gstAmount : 0,
          items: draft.items,
          security_deposit_amount: draft.security_deposit_amount || 0,
          security_deposit_collected: draft.security_deposit_collected ?? true,
          gstRate: effectiveGstRate,
        });
      } else {
        // Use regular update mutation (for active orders, or super admin editing any order)
        await updateOrderMutation.mutateAsync({
          orderId: orderId,
          invoice_number: draft.invoice_number,
          start_date: draft.start_date,
          end_date: draft.end_date,
          total_amount: grandTotal, // Rental amount only (subtotal + GST), NOT including security deposit
          subtotal: subtotal,
          gst_amount: gstEnabled && gstAmount > 0 ? gstAmount : 0,
          items: draft.items,
          security_deposit_amount: draft.security_deposit_amount || 0,
          security_deposit_collected: draft.security_deposit_collected ?? true,
          allowStructuralEdit: true, // Allow structural edit for super admin or active orders in edit window
          isSuperAdmin: isSuperAdmin, // Pass superadmin flag to bypass status restrictions
          gstRate: effectiveGstRate,
        });
      }

      // ✅ Show recommended security deposit if order total changed
      const oldTotal = order.total_amount || 0;
      if (Math.abs(grandTotal - oldTotal) > 0.01) {
        const recommendedDeposit = calculateRecommendedDeposit(grandTotal);
        showToast(
          `Order updated successfully! Recommended security deposit: ₹${recommendedDeposit.toLocaleString()}`,
          "success"
        );
      } else {
        showToast("Order updated successfully!", "success");
      }

      clearDraft();
      router.push(`/orders/${orderId}`);
    } catch (error: unknown) {
      // Handle specific error messages
      const errorMessage = handleApiError(error, { operation: "updateOrder" });
      if (errorMessage.includes("Cannot edit scheduled order") ||
        errorMessage.includes("Cannot edit order structure")) {
        showToast(errorMessage, "error");
        // Refresh the page to show updated order status
        setTimeout(() => {
          router.push(`/orders/${orderId}`);
        }, 2000);
      } else {
        showToast(errorMessage, "error");
      }
    }
  };

  if (orderLoading) {
    return (
      <div className="min-h-screen bg-zinc-50 pb-32">
        <PageNavbar title="Loading..." backHref={`/orders/${orderId}`} />
        <div className="p-4 space-y-6">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-zinc-50 pb-32">
        <PageNavbar title="Order Not Found" backHref={`/orders/${orderId}`} />
        <div className="p-4">
          <Card className="p-8 text-center">
            <p className="text-gray-500">Order not found</p>
            <Link href="/orders">
              <Button className="mt-4">Back to Orders</Button>
            </Link>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 pb-32">
      {/* Modern Professional Navbar */}
      <PageNavbar
        title={editMode === "invoice-only" ? "Edit Invoice & Billing" : "Edit Order"}
        subtitle={order.invoice_number || undefined}
        backHref={`/orders/${orderId}`}
      />

      {editMode === "invoice-only" ? (
        // Show only invoice/billing fields
        <div className="p-4 space-y-6">
          <Card className="p-5 bg-blue-50 border-2 border-blue-200">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="h-5 w-5 text-blue-600" />
              <p className="text-sm text-blue-800">
                This order cannot be fully edited, but you can update invoice number and billing details.
              </p>
            </div>
          </Card>

          {/* Invoice Number */}
          <OrderInvoiceSection
            invoiceNumber={draft.invoice_number || ""}
            onInvoiceNumberChange={setInvoiceNumber}
          />

          {/* Order Summary - Allow manual editing */}
          <OrderSummarySection
            subtotal={subtotal}
            gstAmount={gstAmount}
            grandTotal={grandTotal}
            gstEnabled={gstEnabled}
            gstRate={user?.gst_rate || 5.00}
            gstIncluded={gstIncluded}
          />

          {/* Save Button */}
          <Button
            onClick={handleUpdateBilling}
            disabled={updateBillingMutation.isPending}
            className="w-full h-14 bg-sky-500 hover:bg-sky-600 text-white text-base font-semibold rounded-xl"
          >
            {updateBillingMutation.isPending ? "Updating..." : "Update Invoice Details"}
          </Button>
        </div>
      ) : (
        // Show full edit form (using same components as create order page)
        <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-4xl mx-auto">
          {/* Customer Section */}
          <Card className="p-6 rounded-xl border border-gray-200 bg-white shadow-sm">
            <OrderFormSection
              selectedCustomer={selectedCustomer}
              onSelectCustomer={setSelectedCustomer}
              branchName={user?.branch?.name}
              staffName={user?.full_name}
            />
          </Card>

          {/* Rental Dates & Times */}
          <Card className="p-6 rounded-xl border border-gray-200 bg-white shadow-sm">
            <OrderDateTimeSection
              startDate={draft.start_date}
              endDate={draft.end_date}
              onStartDateChange={(value) => {
                if (!value) return;
                // For scheduled orders, ensure start date stays in future
                if (order?.status === "scheduled") {
                  const selectedDate = new Date(value);
                  const now = new Date();
                  if (selectedDate <= now) {
                    showToast("Start date must be in the future for scheduled orders", "error");
                    return;
                  }
                }
                setStartDate(value);
              }}
              onEndDateChange={(value) => {
                if (value) {
                  setEndDate(value);
                }
              }}
              minStartDate={order?.status === "scheduled" ? new Date().toISOString() : undefined}
            />
          </Card>

          {/* Items Section */}
          <Card className="p-6 rounded-xl border border-gray-200 bg-white shadow-sm">
            <OrderItemsSection
              items={draft.items}
              onAddItem={handleAddItem}
              onUpdateItem={handleUpdateItem}
              onRemoveItem={removeItem}
              onImageClick={setSelectedImage}
              days={days}
              onUploadStatusChange={setHasPendingUploads}
            />
          </Card>

          {/* Custom GST Options Toggle */}
          {subtotal > 0 && (
            <Card className="p-6 rounded-xl border border-gray-200 bg-white shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-md font-semibold text-gray-900">Custom GST Rate</h3>
                  <p className="text-xs text-gray-500">Apply a custom GST percentage for this order</p>
                </div>
                <input
                  type="checkbox"
                  id="custom-gst-toggle"
                  className="w-10 h-5 rounded-full appearance-none bg-gray-300 checked:bg-[#273492] relative transition-colors duration-300 cursor-pointer before:content-[''] before:absolute before:w-4 before:h-4 before:rounded-full before:bg-white before:top-0.5 before:left-0.5 checked:before:left-5.5 before:transition-all"
                  checked={draft.gst_rate !== undefined}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setGstRate(5.00); // Default to 5% when toggled on
                    } else {
                      setGstRate(undefined); // Clear when toggled off
                    }
                  }}
                />
              </div>

              {draft.gst_rate !== undefined && (
                <div className="flex gap-2 pt-2">
                  {[3, 5, 12, 18].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setGstRate(rate)}
                      className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all ${
                        draft.gst_rate === rate
                          ? "bg-[#273492] text-white border-[#273492]"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {rate}%
                    </button>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Order Summary with GST */}
          {grandTotal > 0 && (
            <Card className="p-6 rounded-xl border-2 border-[#273492]/20 bg-[#273492]/5 shadow-sm">
              <OrderSummarySection
                subtotal={subtotal}
                gstAmount={gstAmount}
                grandTotal={grandTotal}
                gstEnabled={draft.gst_rate !== undefined ? true : user?.gst_enabled}
                gstRate={draft.gst_rate !== undefined ? draft.gst_rate : user?.gst_rate}
                gstIncluded={gstIncluded}
              />
            </Card>
          )}

          {/* Invoice Number */}
          <Card className="p-6 rounded-xl border border-gray-200 bg-white shadow-sm">
            <OrderInvoiceSection
              invoiceNumber={draft.invoice_number || ""}
              onInvoiceNumberChange={setInvoiceNumber}
              autoGenerate={false}
            />
          </Card>

          {/* Security Deposit */}
          <Card className="p-6 rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Shield className="h-5 w-5 text-[#273492]" />
                Security Deposit
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="deposit-amount" className="text-sm font-medium text-gray-700">
                    Deposit Amount (₹)
                  </Label>
                  <Input
                    id="deposit-amount"
                    name="deposit-amount"
                    type="number"
                    min="0"
                    step="100"
                    placeholder="0"
                    value={draft.security_deposit_amount || ""}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value) || 0;
                      setSecurityDeposit(value, draft.security_deposit_collected ?? true);
                    }}
                    className="h-12 text-lg font-semibold"
                  />
                  <p className="text-xs text-gray-500">Optional. Leave empty or 0 for no deposit.</p>
                </div>
                <div className="flex items-center space-x-3 pt-6">
                  <Checkbox
                    id="deposit-collected"
                    name="deposit-collected"
                    checked={draft.security_deposit_collected ?? true}
                    onCheckedChange={(checked) => {
                      setSecurityDeposit(
                        draft.security_deposit_amount || 0,
                        checked === true
                      );
                    }}
                    disabled={!draft.security_deposit_amount || draft.security_deposit_amount <= 0}
                  />
                  <Label
                    htmlFor="deposit-collected"
                    className={`text-sm font-medium cursor-pointer ${(!draft.security_deposit_amount || draft.security_deposit_amount <= 0)
                      ? "text-gray-400"
                      : "text-gray-700"
                      }`}
                  >
                    Deposit collected now
                  </Label>
                </div>
              </div>
            </div>
          </Card>

          {/* Save Button */}
          <div className="sticky bottom-6 z-10">
            <StandardButton
              onClick={handleUpdateOrder}
              variant="default"
              disabled={
                updateOrderMutation.isPending ||
                updateScheduledOrderMutation.isPending ||
                hasPendingUploads ||
                (order.status === "scheduled" && !canEditScheduledOrder(order))
              }
              loading={updateOrderMutation.isPending || updateScheduledOrderMutation.isPending}
              className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-[#273492] to-[#1f2a7a] hover:from-[#1f2a7a] hover:to-[#273492] shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {(updateOrderMutation.isPending || updateScheduledOrderMutation.isPending)
                ? "Updating Order..."
                : "Update Order"}
            </StandardButton>
          </div>

          {/* Show warning if scheduled order can no longer be edited */}
          {order.status === "scheduled" && !canEditScheduledOrder(order) && (
            <Card className="p-4 bg-yellow-50 border-2 border-yellow-200 rounded-xl">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-yellow-800 font-semibold mb-1">Cannot Edit Order</p>
                  <p className="text-yellow-700 text-sm">
                    This scheduled order can no longer be edited because the rental start time has already passed.
                  </p>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Image Lightbox */}
      {selectedImage && (
        <ImageLightbox
          imageUrl={selectedImage}
          isOpen={!!selectedImage}
          onClose={() => setSelectedImage(null)}
          alt="Product image"
        />
      )}
    </div>
  );
}

