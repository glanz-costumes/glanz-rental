"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { StandardButton } from "@/components/shared/standard-button";
import { ArrowLeft, ShoppingBag, Loader2, Shield } from "lucide-react";
import Link from "next/link";
import { useUserStore } from "@/lib/stores/useUserStore";
import {
  useOrderDraftStore,
  useOrderSubtotal,
  useOrderGrandTotal,
  useOrderGst,
} from "@/lib/stores/useOrderDraftStore";
import { useCreateOrder } from "@/lib/queries/orders";
import { useBranches } from "@/lib/queries/branches";
import { calculateDays } from "@/lib/utils/date";
import { createClient } from "@/lib/supabase/client";
import { syncCompanySettingsIntoUserStore } from "@/lib/utils/company-settings";
import { useToast } from "@/components/ui/toast";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { generateInvoiceNumber } from "@/lib/utils/invoice";
import { logger } from "@/lib/utils/logger";
import { handleApiError } from "@/lib/utils/error-handler";
import type { OrderItem, Customer } from "@/lib/types";
import { 
  calculateGrandTotal, 
  calculateSubtotal, 
  calculateGst,
  determineInitialStatus,
  validateOrderCreation 
} from "@/domain/orders";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectItem } from "@/components/ui/select";

// Reusable Components
import { OrderFormSection } from "@/components/orders/order-form-section";
import { OrderDateTimeSection } from "@/components/orders/order-datetime-section";
import { OrderItemsSection } from "@/components/orders/order-items-section";
import { OrderSummarySection } from "@/components/orders/order-summary-section";
import { OrderInvoiceSection } from "@/components/orders/order-invoice-section";

/**
 * New Order Page - Clean Design (No Animations)
 * 
 * Creates a new rental order with customer selection, date/time selection,
 * items management, and order summary. Optimized for speed and performance.
 */
export default function CreateOrderPage() {
  const router = useRouter();
  const { user } = useUserStore();
  const { showToast } = useToast();
  const createOrderMutation = useCreateOrder();

  const {
    draft,
    setStartDate,
    setEndDate,
    setInvoiceNumber,
    setSecurityDeposit,
    addItem,
    updateItem,
    removeItem,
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
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);

  // Fetch branches for super admin
  const { data: branches } = useBranches();

  // Memoize days calculation
  const days = useMemo(
    () =>
      draft.end_date && draft.start_date
        ? calculateDays(draft.start_date, draft.end_date)
        : 0,
    [draft.end_date, draft.start_date]
  );

  const gstIncluded = user?.gst_included ?? false;

  // Set default start datetime to now and end datetime to next day (1 day rental default)
  useEffect(() => {
    if (!draft.start_date) {
      const now = new Date();
      setStartDate(now.toISOString());
    }

    // Set end date to next day if not set (1 day rental default)
    if (!draft.end_date && draft.start_date) {
      const startDate = new Date(draft.start_date);
      const nextDay = new Date(startDate);
      nextDay.setDate(nextDay.getDate() + 1);
      // Set time to same time as start date
      nextDay.setHours(startDate.getHours());
      nextDay.setMinutes(startDate.getMinutes());
      setEndDate(nextDay.toISOString());
    }
  }, [draft.start_date, draft.end_date, setStartDate, setEndDate]);

  // ✅ FIX: Clear draft when page mounts to prevent showing previous order data
  useEffect(() => {
    clearDraft();
    setSelectedCustomer(null);
    // Set default branch for super admin
    if (user?.role === "super_admin" && user?.branch_id) {
      setSelectedBranch(user.branch_id);
    }
  }, []); // Only run on mount

  // ✅ COMPANY GST: Re-sync the admin's current GST settings when entering the
  // order page so bills always use the latest company rate, even if the admin
  // changed it while this session was open.
  useEffect(() => {
    if (!user || user.role === "super_admin") return;
    syncCompanySettingsIntoUserStore(createClient()).catch(() => {});
  }, [user?.id]);

  // Memoize handlers for performance
  const handleAddItem = useCallback((item: OrderItem) => {
    addItem(item);
  }, [addItem]);

  const handleUpdateItem = useCallback((index: number, field: keyof OrderItem, value: any) => {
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
  }, [draft.items, updateItem, days]);

  // Note: Days are tracked but not used in line_total calculation
  // Line total is simply quantity × price

  const handleSaveOrder = useCallback(async () => {
    // Fast client-side validation (no async calls)
    if (!selectedCustomer) {
      showToast("Please select a customer", "error");
      return;
    }

    // ✅ CRITICAL FIX (Issue A1): Validate date range
    if (!draft.start_date) {
      showToast("Please select a start date", "error");
      return;
    }

    if (!draft.end_date) {
      showToast("Please select an end date", "error");
      return;
    }

    // Validate that end_date is after start_date
    const startDate = new Date(draft.start_date);
    const endDate = new Date(draft.end_date);

    if (endDate <= startDate) {
      showToast("End date must be after start date", "error");
      return;
    }

    // Validate minimum rental period (at least 1 hour)
    const rentalDurationMs = endDate.getTime() - startDate.getTime();
    const rentalDurationHours = rentalDurationMs / (1000 * 60 * 60);
    if (rentalDurationHours < 1) {
      showToast("Rental period must be at least 1 hour", "error");
      return;
    }

    if (draft.items.length === 0) {
      showToast("Please add at least one product", "error");
      return;
    }

    // Auto-generate invoice number if not provided
    // ✅ FIX: Invoice number generation is now async to check for duplicates
    const finalInvoiceNumber = draft.invoice_number || await generateInvoiceNumber();

    // ✅ FIX: Validate user information
    if (!user?.id) {
      showToast("User information not found", "error");
      return;
    }

    // ✅ FIX: Determine effective branch ID
    // For super admins: use selected branch or their default branch
    // For other roles: use their assigned branch
    const effectiveBranchId = user?.role === "super_admin"
      ? (selectedBranch || user?.branch_id)
      : user?.branch_id;

    if (!effectiveBranchId) {
      showToast("Please select a branch before creating an order", "error");
      return;
    }

    // ✅ FIX (Issue D1, D2, D6): Comprehensive item validation
    const invalidItems: Array<{ index: number; reason: string }> = [];

    draft.items.forEach((item, index) => {
      // D1: Validate quantity > 0
      if (!item.quantity || item.quantity <= 0) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Quantity must be greater than 0` });
      }

      // D5: Validate maximum quantity (prevent unrealistic values)
      if (item.quantity > 1000) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Quantity cannot exceed 1000` });
      }

      // D2: Validate price_per_day > 0
      if (!item.price_per_day || item.price_per_day <= 0) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Price per day must be greater than 0` });
      }

      // D6: Validate product name is not empty
      if (!item.product_name || item.product_name.trim().length === 0) {
        invalidItems.push({ index: index + 1, reason: `Item ${index + 1}: Product name is required` });
      }

      // D3: Validate line_total matches calculation (quantity × price - no days multiplier)
      const expectedLineTotal = (item.quantity || 0) * (item.price_per_day || 0);
      const tolerance = 0.01; // Allow small floating point differences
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

    // Validate that at least one item exists
    if (draft.items.length === 0) {
      showToast("Please add at least one product", "error");
      return;
    }

    // ✅ FIX (Issue D4): Improved image validation with specific item identification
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

    try {
      showToast("Creating order...", "info");

      // Use effective branch ID (validated above)
      const branchIdToUse = user?.role === "super_admin"
        ? (selectedBranch || user?.branch_id)
        : user?.branch_id;

      if (!branchIdToUse) {
        showToast("Branch information is required to create an order", "error");
        return;
      }

      const gstEnabled = draft.gst_rate !== undefined ? true : (user?.gst_enabled ?? false);
      const gstRate = draft.gst_rate !== undefined ? draft.gst_rate : (user?.gst_rate ?? 5.00);
      const gstIncluded = user?.gst_included ?? false;

      // Use domain layer for calculations
      const subtotalFromItems = calculateSubtotal(draft.items);
      const calculatedTotal = calculateGrandTotal(
        subtotalFromItems,
        gstEnabled,
        gstRate,
        gstIncluded
      );

      // Validate order creation using domain layer
      const validation = validateOrderCreation({
        customerId: selectedCustomer?.id,
        items: draft.items,
        startDate: draft.start_date,
        endDate: draft.end_date,
        totalAmount: grandTotal,
        calculatedTotal,
        maxOrderAmount: 10000000, // ₹10,000,000
      });

      if (!validation.isValid && validation.errors) {
        validation.errors.forEach((error) => {
          showToast(error, "error");
        });
        return;
      }

      // Determine initial status using domain layer
      const initialStatus = determineInitialStatus(draft.start_date);

      // IMPORTANT: totalAmount contains ONLY rental amount (subtotal + GST)
      // Security deposit is passed separately and stored in security_deposit_amount field
      // Security deposit is NOT included in totalAmount calculation
      await createOrderMutation.mutateAsync({
        branchId: branchIdToUse,
        staffId: user.id,
        customerId: selectedCustomer.id,
        invoiceNumber: finalInvoiceNumber,
        rentalStart: new Date(draft.start_date),
        rentalEnd: new Date(draft.end_date),
        status: initialStatus,
        totalAmount: grandTotal, // Rental amount only (subtotal + GST), NOT including security deposit
        subtotal: subtotal,
        gstAmount: gstEnabled && gstAmount > 0 ? gstAmount : 0,
        securityDeposit: draft.security_deposit_amount || 0, // Stored separately, NOT in totalAmount
        notes: "",
        items: draft.items,
        // Always persist the effective rate applied to this bill so invoices
        // show the exact GST % even if the admin changes the rate later.
        // gstRate: per-order override, else the company rate when GST is on.
        gstRate:
          draft.gst_rate !== undefined
            ? draft.gst_rate
            : gstEnabled
              ? gstRate
              : undefined,
      });

      showToast("Order created successfully!", "success");
      clearDraft();

      router.push("/orders");
    } catch (error: unknown) {
      logger.error("Order creation error", error, {
        context: "CreateOrderPage",
        operation: "createOrder",
      });

      // ✅ FIX: Extract proper error message from Supabase errors
      let errorMessage = handleApiError(error, { operation: "createOrder" });

      // Check for specific error codes
      if ((error as { code?: string })?.code === '23505' || errorMessage.includes('duplicate key') || errorMessage.includes('unique constraint') || errorMessage.includes('invoice_number')) {
        errorMessage = "Invoice number already exists. Please try again or enter a different invoice number.";
      }

      showToast(errorMessage, "error");
    }
  }, [selectedCustomer, draft, user, grandTotal, subtotal, gstAmount, showToast, createOrderMutation, clearDraft, router]);

  // Memoize validation state - check for blob URLs
  const canSave = useMemo(() => {
    if (!selectedCustomer || draft.items.length === 0 || !draft.end_date) {
      return false;
    }

    // Check if any items have blob URLs (uploading)
    const hasBlobUrls = draft.items.some((item) =>
      item.photo_url?.startsWith("blob:")
    );

    // Check if any items have empty photo URLs
    const hasEmptyPhotos = draft.items.some((item) =>
      !item.photo_url || item.photo_url.trim() === ""
    );

    // Cannot save if there are pending uploads or empty photos
    return !hasBlobUrls && !hasEmptyPhotos && !hasPendingUploads;
  }, [selectedCustomer, draft.items, draft.end_date, hasPendingUploads]);

  return (
    <div className="min-h-screen bg-gray-50 pb-32">
      <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-4xl mx-auto relative">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4 pb-6 border-b border-gray-200">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <Link
                href="/orders"
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <ArrowLeft className="h-5 w-5 text-gray-600" />
              </Link>
              <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
                New Order
              </h1>
            </div>
            <p className="text-sm md:text-base text-gray-500 font-medium ml-12">
              Create a new rental order for your customer
            </p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Branch Selection (Super Admin Only) */}
          {user?.role === "super_admin" && (
            <Card className="p-6 rounded-xl border-2 border-[#273492]/20 bg-[#273492]/5 shadow-sm">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-gray-900">Select Branch</h3>
                  <span className="px-2 py-1 text-xs font-semibold bg-[#273492] text-white rounded-md">
                    Required
                  </span>
                </div>
                <p className="text-sm text-gray-600">
                  Choose which branch this order belongs to
                </p>
                <div className="space-y-2">
                  <Label htmlFor="branch-select" className="text-sm font-medium text-gray-700">
                    Branch
                  </Label>
                  <Select
                    id="branch-select"
                    value={selectedBranch || ""}
                    onChange={(e) => setSelectedBranch(e.target.value)}
                    className="w-full"
                  >
                    <SelectItem value="" disabled>
                      -- Select a branch --
                    </SelectItem>
                    {branches?.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name} {branch.is_main ? "(Main)" : ""}
                      </SelectItem>
                    ))}
                  </Select>
                </div>
                {selectedBranch && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm font-medium text-green-700">
                      ✓ Branch selected: {branches?.find(b => b.id === selectedBranch)?.name}
                    </p>
                  </div>
                )}
              </div>
            </Card>
          )}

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
              onStartDateChange={(value) => value && setStartDate(value)}
              onEndDateChange={(value) => value && setEndDate(value)}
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
              invoiceNumber={draft.invoice_number}
              onInvoiceNumberChange={setInvoiceNumber}
              autoGenerate={true}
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
              {(draft.security_deposit_amount || 0) > 0 && (
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-sm font-medium text-green-700">
                    Security Deposit: ₹{(draft.security_deposit_amount || 0).toLocaleString("en-IN")}
                    {draft.security_deposit_collected ? " (Collected)" : " (Pending)"}
                  </p>
                </div>
              )}
            </div>
          </Card>

          {/* Save Button */}
          <div className="sticky bottom-6 z-10">
            <StandardButton
              onClick={handleSaveOrder}
              variant="default"
              disabled={!canSave || createOrderMutation.isPending || hasPendingUploads}
              loading={createOrderMutation.isPending}
              className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-[#273492] to-[#1f2a7a] hover:from-[#1f2a7a] hover:to-[#273492] shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {createOrderMutation.isPending ? (
                <>
                  <ShoppingBag className="h-5 w-5 mr-2" />
                  Creating Order...
                </>
              ) : hasPendingUploads ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Waiting for uploads...
                </>
              ) : (
                <>
                  <ShoppingBag className="h-5 w-5 mr-2" />
                  Create Order
                </>
              )}
            </StandardButton>
          </div>
        </div>
      </div>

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
