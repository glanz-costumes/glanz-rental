import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { shallow } from "zustand/shallow";
import type { OrderItem, OrderDraft } from "@/lib/types";
import { useUserStore } from "./useUserStore";

interface OrderDraftState {
  draft: OrderDraft;
  setCustomer: (customerId: string, name?: string, phone?: string) => void;
  setStartDate: (date: string) => void;
  setEndDate: (date: string) => void;
  setInvoiceNumber: (number: string) => void;
  setSecurityDeposit: (amount: number, collected?: boolean) => void;
  addItem: (item: OrderItem) => void;
  updateItem: (index: number, item: Partial<OrderItem>) => void;
  removeItem: (index: number) => void;
  clearDraft: () => void;
  loadOrder: (order: any) => void;
  setGstRate: (rate?: number) => void;
}

const initialDraft: OrderDraft = {
  customer_id: null,
  start_date: new Date().toISOString(),
  end_date: "",
  invoice_number: "",
  items: [],
  grand_total: 0,
  security_deposit_amount: 0,
  security_deposit_collected: true, // Default: mark as collected when adding
};

/**
 * ============================================================================
 * ORDER CALCULATION LOGIC - CRITICAL DOCUMENTATION
 * ============================================================================
 * 
 * IMPORTANT: Security Deposit is NOT included in order total calculations.
 * 
 * Order Total (total_amount) includes ONLY:
 *   - Subtotal: Sum of all item line_totals (quantity × price_per_day)
 *   - GST: Applied to subtotal (if GST enabled)
 * 
 * Security Deposit is a SEPARATE transaction:
 *   - Collected separately when order is created
 *   - Stored in security_deposit_amount field (separate from total_amount)
 *   - Refunded separately when items are returned
 *   - Used for damage/late fee deductions if needed
 *   - NEVER added to or subtracted from total_amount
 * 
 * Late Fees and Damage Fees:
 *   - Added to order AFTER return (not in initial total_amount)
 *   - Tracked separately in late_fee and damage_fee_total fields
 * 
 * ============================================================================
 */

// Computed selectors (memoized - no re-runs unless dependencies change)
const selectItems = (state: OrderDraftState) => state.draft.items;

/**
 * Calculate subtotal from all order items
 * Formula: Sum of (quantity × price_per_day) for each item
 * Note: Days are NOT multiplied in line_total calculation
 */
const selectSubtotal = (state: OrderDraftState) => {
  return state.draft.items.reduce((sum, item) => sum + item.line_total, 0);
};

/**
 * Calculate grand total (rental amount + GST)
 * This is the total_amount stored in the database
 * 
 * Formula:
 *   - If GST disabled: subtotal
 *   - If GST enabled and included: subtotal (GST already in price)
 *   - If GST enabled and not included: subtotal + (subtotal × GST rate)
 * 
 * IMPORTANT: Security deposit is NOT included in this calculation
 */
const selectGrandTotal = (state: OrderDraftState) => {
  const subtotal = selectSubtotal(state);
  const user = useUserStore.getState().user;
  const gstEnabled = state.draft.gst_rate !== undefined ? true : (user?.gst_enabled ?? false);

  if (!gstEnabled) {
    return Math.round(subtotal * 100) / 100; // Round to 2 decimal places
  }

  const gstRatePercent = state.draft.gst_rate !== undefined ? state.draft.gst_rate : (user?.gst_rate ?? 5.00);
  const gstRate = gstRatePercent / 100;
  const gstIncluded = user?.gst_included ?? false;

  // Calculate total with GST
  const result = gstIncluded ? subtotal : subtotal + (subtotal * gstRate);
  return Math.round(result * 100) / 100; // Round to 2 decimal places to prevent floating point errors
};

/**
 * Calculate GST amount
 * 
 * Formula:
 *   - If GST included: subtotal × (GST rate / (1 + GST rate))
 *   - If GST not included: subtotal × GST rate
 */
const selectGst = (state: OrderDraftState) => {
  const subtotal = selectSubtotal(state);
  const user = useUserStore.getState().user;
  const gstEnabled = state.draft.gst_rate !== undefined ? true : (user?.gst_enabled ?? false);

  if (!gstEnabled) return 0;

  const gstRatePercent = state.draft.gst_rate !== undefined ? state.draft.gst_rate : (user?.gst_rate ?? 5.00);
  const gstRate = gstRatePercent / 100;
  const gstIncluded = user?.gst_included ?? false;

  // Calculate GST amount based on inclusion type
  const gstAmount = gstIncluded 
    ? subtotal * (gstRate / (1 + gstRate)) 
    : subtotal * gstRate;
  return Math.round(gstAmount * 100) / 100; // Round to 2 decimal places
};

export const useOrderDraftStore = create<OrderDraftState>()(
  subscribeWithSelector((set, get) => ({
    draft: initialDraft,

    setCustomer: (customerId, name, phone) =>
      set((state) => ({
        draft: {
          ...state.draft,
          customer_id: customerId,
          customer_name: name,
          customer_phone: phone,
        },
      })),

    setStartDate: (date) =>
      set((state) => ({
        draft: { ...state.draft, start_date: date },
      })),

    setEndDate: (date) =>
      set((state) => ({
        draft: { ...state.draft, end_date: date },
      })),

    setInvoiceNumber: (number) =>
      set((state) => ({
        draft: { ...state.draft, invoice_number: number },
      })),

    setSecurityDeposit: (amount, collected = true) =>
      set((state) => ({
        draft: {
          ...state.draft,
          security_deposit_amount: amount,
          security_deposit_collected: collected,
        },
      })),

    addItem: (item) =>
      set((state) => ({
        draft: {
          ...state.draft,
          items: [...state.draft.items, item], // Append to end - new items appear below existing ones
        },
      })),

    updateItem: (index, updates) =>
      set((state) => {
        const newItems = [...state.draft.items];
        newItems[index] = { ...newItems[index], ...updates };
        return {
          draft: { ...state.draft, items: newItems },
        };
      }),

    removeItem: (index) =>
      set((state) => ({
        draft: {
          ...state.draft,
          items: state.draft.items.filter((_, i) => i !== index),
        },
      })),

    clearDraft: () => set({ draft: initialDraft }),

    loadOrder: (order) =>
      set({
        draft: {
          customer_id: order.customer_id,
          customer_name: order.customer?.name,
          customer_phone: order.customer?.phone,
          // ✅ FIX: Prefer start_datetime over start_date for scheduled orders
          start_date: (order as any).start_datetime || order.start_date,
          end_date: (order as any).end_datetime || order.end_date,
          invoice_number: order.invoice_number,
          // ✅ FIX: Explicitly preserve item IDs for proper matching during updates
          items: (order.items || []).map((item: OrderItem) => ({
            id: item.id, // Preserve ID for matching during updates
            order_id: item.order_id,
            product_name: item.product_name,
            photo_url: item.photo_url,
            quantity: item.quantity,
            price_per_day: item.price_per_day,
            days: item.days,
            line_total: item.line_total,
            // Preserve return tracking fields if present
            return_status: item.return_status,
            actual_return_date: item.actual_return_date,
            late_return: item.late_return,
            missing_note: item.missing_note,
            returned_quantity: item.returned_quantity,
            damage_fee: item.damage_fee,
            damage_description: item.damage_description,
          })),
          grand_total: order.total_amount,
          security_deposit_amount: order.security_deposit_amount || 0,
          security_deposit_collected: order.security_deposit_collected ?? true,
          gst_rate: order.gst_rate,
        },
      }),

    setGstRate: (rate) =>
      set((state) => ({
        draft: {
          ...state.draft,
          gst_rate: rate,
        },
      })),
  }))
);

// Optimized selectors with shallow equality for items array
export const useOrderItems = () => useOrderDraftStore(selectItems);
export const useOrderSubtotal = () => useOrderDraftStore(selectSubtotal);
export const useOrderGrandTotal = () => useOrderDraftStore(selectGrandTotal);
export const useOrderGst = () => useOrderDraftStore(selectGst);

