# Order Module - Complete User Flow & Scenarios Documentation

**Last Updated:** 2024-12-12  
**Version:** 1.0  
**Status:** ✅ Production Ready

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Order Lifecycle States](#order-lifecycle-states)
3. [Complete User Flows](#complete-user-flows)
4. [Detailed Scenarios](#detailed-scenarios)
5. [Business Logic & Rules](#business-logic--rules)
6. [Edge Cases & Special Scenarios](#edge-cases--special-scenarios)
7. [Status Transition Matrix](#status-transition-matrix)
8. [Calculation Formulas](#calculation-formulas)

---

## 🎯 Overview

The Order Module is the core business logic of the Glanz Rental system. It manages the complete lifecycle of rental orders from creation to completion, including:

- **Order Creation**: Customer selection, item management, date/time selection
- **Order Scheduling**: Future-dated bookings
- **Rental Activation**: Starting the rental period
- **Order Returns**: Full, partial, and damaged item returns
- **Security Deposits**: Collection, tracking, and refunds
- **Fees Management**: Late fees, damage fees, GST calculations
- **Order Cancellation**: With time-based restrictions

---

## 🔄 Order Lifecycle States

### Order Status Types

```
scheduled → active → [pending_return] → completed/partially_returned/flagged/cancelled
```

#### 1. **scheduled**
- Order is booked for a future date
- Customer hasn't picked up items yet
- Can be edited fully (items, dates, prices)
- Can be cancelled anytime
- **Transition**: Created with `start_date > now + 1 hour`

#### 2. **active** (Ongoing)
- Rental has started
- Customer has items
- Can be edited only within 10 minutes of activation
- Cannot be cancelled after 10 minutes
- **Transition**: `scheduled` → `active` (via "Start Rental" button)

#### 3. **pending_return**
- Rental period has ended
- Items are due for return
- **Transition**: Automatic when `end_date < now` and status is `active`

#### 4. **completed**
- All items fully returned
- No damage fees or missing items
- All fees settled
- **Transition**: All items returned with `returned_quantity = quantity`

#### 5. **partially_returned**
- Some items returned, some pending
- No damage or missing items
- **Transition**: Some items have `returned_quantity > 0` but `< quantity`

#### 6. **flagged**
- Items returned with issues:
  - Partial returns (missing quantity)
  - Damage fees applied
  - Missing items
- Requires review
- **Transition**: Any damage, partial return, or missing items

#### 7. **cancelled**
- Order was cancelled
- Cannot be reactivated
- **Transition**: User cancels order (scheduled or active < 10 min)

---

## 📱 Complete User Flows

### **FLOW 1: Create New Order (Scheduled)**

```
1. Navigate to /orders/new
   ↓
2. Select Customer
   - Search existing customer OR
   - Create new customer (name, phone, email, address)
   ↓
3. Select Branch (Super Admin only)
   - Choose branch from dropdown
   ↓
4. Set Rental Dates & Times
   - Start Date/Time: Future date (defaults to now)
   - End Date/Time: Must be after start (defaults to +1 day)
   - Validation: End > Start, minimum 1 hour duration
   ↓
5. Add Items
   - Click "Add Item"
   - Upload product photo (required)
   - Enter product name (required)
   - Enter quantity (required, > 0, max 1000)
   - Enter price per day (required, > 0)
   - System calculates: line_total = quantity × price_per_day
   - Can add multiple items
   ↓
6. Review Order Summary
   - Subtotal: Sum of all line_totals
   - GST: Calculated based on user settings
     * If GST enabled & included: GST extracted from subtotal
     * If GST enabled & not included: GST added to subtotal
   - Grand Total: Subtotal + GST (if not included)
   ↓
7. Set Security Deposit (Optional)
   - Enter deposit amount (default: 0)
   - Check "Deposit collected now" (default: checked)
   - Recommended: 10-20% of order total
   ↓
8. Set Invoice Number
   - Auto-generated: GLAORD-YYYYMMDD-XXXX
   - Can be manually edited
   - Must be unique
   ↓
9. Validate & Save
   - All validations pass:
     * Customer selected
     * Dates valid
     * At least 1 item
     * All items have photos
     * No pending uploads
     * Invoice number unique
   - System determines status:
     * If start_date > now + 1 hour → "scheduled"
     * If start_date <= now + 1 hour → "active"
   - Creates order via RPC: create_order_with_items
   - Transaction ensures atomicity (all or nothing)
   ↓
10. Redirect to /orders
    - Order appears in appropriate tab
    - Success toast shown
```

**Key Validations:**
- ✅ Customer must be selected
- ✅ Start date must be valid
- ✅ End date must be after start date
- ✅ Minimum rental period: 1 hour
- ✅ At least 1 item required
- ✅ All items must have photos (no blob URLs)
- ✅ Quantity > 0 and <= 1000
- ✅ Price per day > 0
- ✅ Product name not empty
- ✅ Invoice number unique
- ✅ Order total <= ₹10,000,000

---

### **FLOW 2: Create New Order (Active - Same Day)**

```
1-7. Same as Flow 1
   ↓
8. Set Start Date/Time
   - Start date: Today
   - Start time: Current time or within next hour
   ↓
9. Validate & Save
   - System determines status: "active" (start_date <= now + 1 hour)
   ↓
10. Order created as "active"
    - Appears in "Ongoing" tab immediately
    - Rental period has started
```

**Differences from Scheduled:**
- Status is "active" instead of "scheduled"
- Appears in "Ongoing" tab
- Cannot be edited after 10 minutes
- Rental period has started

---

### **FLOW 3: View Order Details**

```
1. Navigate to /orders
   ↓
2. Click on order (from list or card)
   ↓
3. Navigate to /orders/[id]
   ↓
4. View Order Information
   - Order header: Invoice number, booking date, status badge
   - Customer info: Name, phone (clickable link)
   - Rental period: Start date, end date, duration
   - Items list: Photos, names, quantities, prices
   - Order summary: Subtotal, GST, damage fees, late fees, grand total
   - Security deposit: Amount, collection status, refund status
   - Timeline: Order history and status changes
   ↓
5. Available Actions (based on status)
   - Scheduled: Edit, Start Rental, Cancel
   - Active: Edit (if < 10 min), Return Items
   - Completed: View Invoice, Refund Deposit
   - Others: View Invoice
```

**Status-Specific UI:**
- **Scheduled**: Blue badge, "Start Rental" button
- **Active/Ongoing**: Orange badge, return section enabled
- **Late**: Red badge with pulse animation
- **Completed**: Green badge
- **Flagged**: Amber badge, "Review Required"
- **Cancelled**: Gray badge

---

### **FLOW 4: Edit Scheduled Order**

```
1. Navigate to /orders/[id]
   ↓
2. Click "Edit" button (only visible for scheduled orders)
   ↓
3. Navigate to /orders/[id]/edit
   ↓
4. Edit Order Form
   - Customer: Can change (search/select different customer)
   - Dates: Can change (must be in future for scheduled)
   - Items: Can add, remove, edit quantities/prices
   - Invoice: Can change invoice number
   - Security Deposit: NOT editable (managed separately)
   ↓
5. Validation
   - Start date must be in future
   - End date must be after start date
   - All items must have photos
   - All validations from creation flow
   ↓
6. Save Changes
   - Updates order via useUpdateScheduledOrder()
   - Deletes old items, inserts new items
   - Updates dates, totals, GST
   - Recalculates recommended security deposit
   ↓
7. Redirect to /orders/[id]
   - Updated order displayed
   - Success toast shown
```

**Restrictions:**
- ❌ Cannot edit if start date has passed
- ❌ Cannot edit if status changed to "active"
- ✅ Can edit everything: items, dates, prices, customer

---

### **FLOW 5: Start Rental (Scheduled → Active)**

```
1. Navigate to /orders/[id] (scheduled order)
   ↓
2. View "Start Rental" button
   - Visible only for scheduled orders
   - Button: "Start Rental Now"
   ↓
3. Click "Start Rental"
   - Confirmation: None (one-click action)
   - Mutation: useStartRental()
   - Updates:
     * status: "scheduled" → "active"
     * start_datetime: Current timestamp
   ↓
4. Order Status Changes
   - Badge changes: Blue "Scheduled" → Orange "Ongoing"
   - Button disappears
   - Return section becomes enabled
   - Order moves to "Ongoing" tab in list
   ↓
5. Success Feedback
   - Toast: "Rental started successfully!"
   - Page refreshes to show updated status
```

**Business Logic:**
- Sets `start_datetime` to current time
- Updates status to "active"
- Enables return processing
- Cannot be undone (no "Stop Rental" action)

---

### **FLOW 6: Return Items (Full Return - No Issues)**

```
1. Navigate to /orders/[id] (active order)
   ↓
2. View Return Section
   - Summary card: Total items, returned, pending
   - Items list: Each item with checkbox
   ↓
3. Mark Items as Returned
   - Check checkbox for each item
   - OR click "Mark All as Returned" button
   - Checkbox sets returned_quantity = item.quantity
   ↓
4. Review Return Details
   - All items checked
   - Returned quantity = original quantity for all items
   - No damage fees
   - No late fees (if returned on time)
   ↓
5. Submit Return
   - Click "Save Changes" button
   - Validation:
     * All items have returned_quantity set
     * No negative values
     * Returned quantity <= original quantity
   ↓
6. Process Return
   - Mutation: useProcessOrderReturn()
   - Updates:
     * Each item: return_status = "returned", returned_quantity = quantity
     * Order: status = "completed"
     * actual_return_date = current timestamp (per item)
   ↓
7. Order Completion
   - Status badge: Green "Completed"
   - Return section shows all items as "Fully Returned"
   - Invoice becomes available
   - Security deposit refund button appears (if applicable)
   ↓
8. Success Feedback
   - Toast: "All items returned successfully. Order completed!"
   - Page refreshes
```

**Key Points:**
- ✅ All items must be checked
- ✅ Returned quantity = original quantity
- ✅ No damage or missing items
- ✅ Status → "completed"

---

### **FLOW 7: Return Items (Partial Return)**

```
1. Navigate to /orders/[id] (active order)
   ↓
2. View Return Section
   ↓
3. Mark Items for Partial Return
   - Check checkbox for item
   - Adjust "Returned Quantity" input
   - Example: Original quantity = 5, Returned = 3
   - System shows: "3 of 5" with "2 missing" badge
   ↓
4. Enter Damage Details (if applicable)
   - Damage Fee: Enter amount (₹)
   - Damage Description: Describe issues
   - Only shown when quantity is missing (partial return)
   ↓
5. Validation
   - Returned quantity: 0 <= qty <= original quantity
   - Must be integer (no decimals)
   - Damage fee >= 0
   - If damage fee > 0, description required
   ↓
6. Submit Return
   - Mutation: useProcessOrderReturn()
   - Updates:
     * Item: return_status = "returned", returned_quantity = 3
     * Order: status = "partially_returned" or "flagged"
   ↓
7. Order Status
   - If no damage: status = "partially_returned"
   - If damage: status = "flagged"
   - Badge: Yellow "Partially Returned" or Amber "Review Required"
   ↓
8. Success Feedback
   - Toast: "Items returned with issues. Order marked as completed with issues."
```

**Key Points:**
- ✅ Partial returns tracked per item
- ✅ Missing quantity = original - returned
- ✅ Damage fees can be applied
- ✅ Status depends on damage presence

---

### **FLOW 8: Return Items (Late Return)**

```
1. Navigate to /orders/[id] (active order)
   - Order end date has passed
   - Badge shows: Red "Late Return" with pulse animation
   ↓
2. View Return Section
   - Late fee input field appears
   - Items show "Late" badge
   ↓
3. Mark Items as Returned
   - Check items
   - Set returned quantities
   ↓
4. Enter Late Fee
   - Late Fee input: Enter amount (₹)
   - Optional but recommended
   - Validation: >= 0, reasonable amount
   ↓
5. Submit Return
   - Mutation: useProcessOrderReturn()
   - Updates:
     * Items: return_status, returned_quantity, late_return = true
     * Order: late_fee = entered amount, late_returned = true
     * Status: "completed" or "flagged" (based on other issues)
   ↓
6. Order Status
   - If all items returned, no damage: status = "completed"
   - If damage or partial: status = "flagged"
   - Late fee shown in summary
   ↓
7. Success Feedback
   - Toast: "Items returned successfully. Order completed!"
```

**Late Return Logic:**
- Item is late if `actual_return_date > end_date` (strictly greater)
- Same day returns are NOT late (end date set to 23:59:59)
- Late fee is optional but recommended
- `late_returned` flag set on order

---

### **FLOW 9: Return Items (With Damage)**

```
1. Navigate to /orders/[id] (active order)
   ↓
2. Mark Items for Return
   - Check item checkbox
   - Set returned quantity (can be partial)
   ↓
3. Enter Damage Information
   - Damage Fee: Enter amount (₹)
     * Example: ₹500 for repair cost
   - Damage Description: Describe damage
     * Example: "Torn sleeve, missing button"
   - Required if damage fee > 0
   ↓
4. Validation
   - Damage fee >= 0
   - Description required if fee > 0
   - Returned quantity valid
   ↓
5. Submit Return
   - Mutation: useProcessOrderReturn()
   - Updates:
     * Item: damage_fee, damage_description
     * Order: damage_fee_total = sum of all item damage fees
     * Status: "flagged" (always flagged if damage)
   ↓
6. Order Status
   - Badge: Amber "Review Required"
   - Damage fees shown in summary
   - Completion notes generated
   ↓
7. Success Feedback
   - Toast: "Items returned with issues. Order marked as completed with issues."
```

**Damage Logic:**
- Damage fee tracked per item
- Total damage = sum of all item damage fees
- Any damage → status = "flagged"
- Damage fees added to order total

---

### **FLOW 10: Return Items (Missing Items)**

```
1. Navigate to /orders/[id] (active order)
   ↓
2. Mark Items for Return
   - Check item checkbox
   - Set returned quantity < original quantity
   - Example: Original = 5, Returned = 0 (all missing)
   ↓
3. Enter Missing Item Details
   - Returned Quantity: 0 (or partial)
   - Damage Fee: Can enter replacement cost
   - Damage Description: "Missing item - not returned"
   ↓
4. Submit Return
   - Mutation: useProcessOrderReturn()
   - Updates:
     * Item: return_status = "missing" (if qty = 0)
     * Item: return_status = "returned" (if partial)
     * Order: status = "flagged"
   ↓
5. Order Status
   - Badge: Amber "Review Required"
   - Missing items highlighted
   - Completion notes: "X items missing"
   ↓
6. Success Feedback
   - Toast: "Items returned with issues. Order marked as completed with issues."
```

**Missing Item Logic:**
- If returned_quantity = 0 → return_status = "missing"
- If returned_quantity < quantity → partial return
- Missing items always flag order
- Can charge replacement cost as damage fee

---

### **FLOW 11: Cancel Order (Scheduled)**

```
1. Navigate to /orders/[id] (scheduled order)
   OR
   Navigate to /orders (scheduled tab)
   ↓
2. Click "Cancel" button
   - Visible for scheduled orders
   - Button: "Cancel Order"
   ↓
3. Confirmation Dialog
   - Message: "Are you sure you want to cancel this order?"
   - Options: "Cancel" (dismiss) or "Confirm" (proceed)
   ↓
4. Process Cancellation
   - Mutation: useUpdateOrderStatus()
   - Updates: status = "scheduled" → "cancelled"
   ↓
5. Order Status
   - Badge: Gray "Cancelled"
   - Order moves to "Cancelled" tab
   - Cannot be reactivated
   ↓
6. Success Feedback
   - Toast: "Order cancelled successfully"
   - Page refreshes
```

**Cancellation Rules:**
- ✅ Scheduled orders: Can cancel anytime
- ❌ Active orders: Can cancel only within 10 minutes
- ❌ Completed orders: Cannot cancel
- ❌ Already cancelled: Cannot cancel again

---

### **FLOW 12: Cancel Order (Active - Within 10 Minutes)**

```
1. Navigate to /orders/[id] (active order)
   - Order became active < 10 minutes ago
   ↓
2. Click "Cancel" button
   - Visible only if active < 10 minutes
   - Button: "Cancel Order"
   ↓
3. Confirmation Dialog
   ↓
4. Process Cancellation
   - Mutation: useUpdateOrderStatus()
   - Updates: status = "active" → "cancelled"
   ↓
5. Order Status
   - Badge: Gray "Cancelled"
   - Order moves to "Cancelled" tab
   ↓
6. Success Feedback
   - Toast: "Order cancelled successfully"
```

**10-Minute Window Logic:**
- Calculated from `start_datetime` (when rental started)
- If `now - start_datetime < 10 minutes` → can cancel
- If `now - start_datetime >= 10 minutes` → cannot cancel
- Fallback: Uses `created_at` if `start_datetime` missing

---

### **FLOW 13: Refund Security Deposit**

```
1. Navigate to /orders/[id] (completed order)
   - Order status: "completed"
   - Security deposit was collected
   ↓
2. View Security Deposit Card
   - Deposit Amount: ₹X,XXX
   - Status: "Collected"
   - Refundable Amount: Calculated
   ↓
3. Calculate Refundable Amount
   - Formula: Deposit Balance - (Damage Fees + Late Fees)
   - If positive → refundable
   - If negative → additional collection needed
   ↓
4. Click "Refund Deposit" Button
   - Visible only if:
     * Order is completed
     * Deposit was collected
     * Refundable amount > 0
   ↓
5. Confirmation Dialog
   - Message: "Refund security deposit of ₹X,XXX?"
   - Options: "Cancel" or "Confirm"
   ↓
6. Process Refund
   - Mutation: useRefundDepositTransaction()
   - Creates transaction record
   - Updates:
     * security_deposit_refunded_amount += refund amount
     * security_deposit_refund_date = current timestamp
     * If fully refunded: security_deposit_refunded = true
   ↓
7. Updated Status
   - Status badge: "Fully Refunded" or "Partially Refunded"
   - Refund date shown
   - Button disappears if fully refunded
   ↓
8. Success Feedback
   - Toast: "Successfully refunded ₹X,XXX!"
```

**Refund Calculation:**
```
Refundable = Deposit Balance - (Damage Fees + Late Fees)
Deposit Balance = Collected - Already Refunded
```

**Rules:**
- ✅ Can refund only if order is completed
- ✅ Can refund only if deposit was collected
- ✅ Can do partial refunds
- ✅ Refund amount cannot exceed deposit balance

---

### **FLOW 14: Edit Invoice Details (Non-Editable Order)**

```
1. Navigate to /orders/[id] (active/completed order)
   - Order cannot be fully edited (not scheduled or > 10 min active)
   ↓
2. Click "Edit" button
   - Button visible but limited functionality
   ↓
3. Navigate to /orders/[id]/edit
   - Warning shown: "This order cannot be fully edited"
   - Only invoice/billing fields editable
   ↓
4. Edit Invoice Fields
   - Invoice Number: Can change
   - Subtotal: Can adjust (manual override)
   - GST Amount: Can adjust
   - Grand Total: Can adjust
   - Items, dates, customer: Disabled
   ↓
5. Save Changes
   - Mutation: useUpdateOrderBilling()
   - Updates only: invoice_number, subtotal, gst_amount, total_amount
   - Does NOT update items or dates
   ↓
6. Redirect to /orders/[id]
   - Updated invoice details shown
   - Success toast shown
```

**Billing-Only Edit:**
- ✅ Can update invoice number
- ✅ Can adjust billing amounts
- ❌ Cannot change items
- ❌ Cannot change dates
- ❌ Cannot change customer

---

### **FLOW 15: View Invoice**

```
1. Navigate to /orders/[id] (any order)
   ↓
2. Click "Invoice" button
   - In invoice card section
   ↓
3. Invoice Dialog Opens
   - Shows invoice PDF preview
   - Includes:
     * Company details (if super admin)
     * Customer details
     * Order items
     * Pricing breakdown
     * GST details
     * Security deposit
     * Damage/late fees
     * Total amount
   ↓
4. Actions Available
   - Download PDF
   - Share via link
   - Print
   - Close
```

**Invoice Contents:**
- Invoice number
- Order date
- Customer information
- Itemized list with photos
- Subtotal, GST, fees
- Security deposit
- Grand total
- Payment status
- Terms & conditions (if enabled)

---

## 📊 Detailed Scenarios

### **SCENARIO 1: Standard Rental (Happy Path)**

**Setup:**
- Customer: John Doe
- Items: 3 costumes
- Rental Period: 3 days
- Security Deposit: ₹2,000
- No issues

**Flow:**
1. Create order → Status: "scheduled" (future date)
2. Customer arrives → Start Rental → Status: "active"
3. 3 days later → Return all items → Status: "completed"
4. Refund deposit → Fully refunded

**Timeline:**
```
Day 1, 10:00 AM: Order created (scheduled)
Day 1, 2:00 PM:  Start rental (active)
Day 4, 2:00 PM: Return items (completed)
Day 4, 2:05 PM: Refund deposit
```

---

### **SCENARIO 2: Same-Day Rental**

**Setup:**
- Customer: Jane Smith
- Items: 1 costume
- Rental Period: Today (4 hours)
- No security deposit

**Flow:**
1. Create order → Status: "active" (start date = today)
2. 4 hours later → Return item → Status: "completed"

**Timeline:**
```
10:00 AM: Order created (active)
2:00 PM:  Return item (completed)
```

---

### **SCENARIO 3: Late Return with Damage**

**Setup:**
- Customer: Bob Wilson
- Items: 5 costumes
- Rental Period: 2 days
- Security Deposit: ₹5,000
- Returned: 2 days late
- Damage: 1 costume torn

**Flow:**
1. Create order → Status: "scheduled"
2. Start rental → Status: "active"
3. Return items (2 days late):
   - 4 costumes returned
   - 1 costume damaged (torn)
   - Late fee: ₹500
   - Damage fee: ₹1,000
4. Status: "flagged" (late + damage)
5. Refund calculation:
   - Deposit: ₹5,000
   - Damage: ₹1,000
   - Late fee: ₹500
   - Refundable: ₹5,000 - ₹1,000 - ₹500 = ₹3,500

**Timeline:**
```
Day 1: Order created, rental started
Day 3: Due date
Day 5: Returned (2 days late) with damage
Day 5: Refunded ₹3,500
```

---

### **SCENARIO 4: Partial Return**

**Setup:**
- Customer: Alice Brown
- Items: 10 accessories
- Rental Period: 1 day
- Returned: 7 items, 3 missing

**Flow:**
1. Create order → Status: "scheduled"
2. Start rental → Status: "active"
3. Return items:
   - Returned quantity: 7
   - Missing quantity: 3
   - Damage fee: ₹1,500 (replacement cost)
4. Status: "flagged" (partial return + damage)

**Result:**
- Order marked as flagged
- Missing items tracked
- Replacement cost charged
- Order requires review

---

### **SCENARIO 5: Cancelled Scheduled Order**

**Setup:**
- Customer: Charlie Davis
- Items: 2 costumes
- Rental Period: Next week
- Status: Scheduled

**Flow:**
1. Create order → Status: "scheduled"
2. Customer cancels → Cancel order → Status: "cancelled"

**Result:**
- Order cancelled
- No rental occurred
- No charges
- Cannot be reactivated

---

### **SCENARIO 6: Edit Scheduled Order**

**Setup:**
- Order: Scheduled for next week
- Customer wants to change dates and add items

**Flow:**
1. View scheduled order
2. Click "Edit"
3. Change:
   - Start date: Move forward 2 days
   - Add 2 more items
   - Update prices
4. Save changes
5. Order updated with new details

**Result:**
- Dates updated
- Items added
- Totals recalculated
- Still scheduled (new start date still in future)

---

### **SCENARIO 7: GST Calculation (Included)**

**Setup:**
- User GST settings: Enabled, 5%, Included in price
- Subtotal: ₹10,000

**Calculation:**
```
Subtotal: ₹10,000 (GST already included)
GST Amount: ₹10,000 × (5/105) = ₹476.19
Base Amount: ₹10,000 - ₹476.19 = ₹9,523.81
Grand Total: ₹10,000
```

---

### **SCENARIO 8: GST Calculation (Not Included)**

**Setup:**
- User GST settings: Enabled, 5%, Not included
- Subtotal: ₹10,000

**Calculation:**
```
Subtotal: ₹10,000
GST Amount: ₹10,000 × 5% = ₹500
Grand Total: ₹10,000 + ₹500 = ₹10,500
```

---

### **SCENARIO 9: Multiple Partial Returns**

**Setup:**
- Order: 5 items
- Return 1: 2 items returned (3 pending)
- Return 2: 1 more item returned (2 pending)
- Return 3: Last 2 items returned (all done)

**Flow:**
1. First return → Status: "partially_returned"
2. Second return → Status: "partially_returned"
3. Third return → Status: "completed"

**Result:**
- Each return updates status
- Progress tracked incrementally
- Final return completes order

---

### **SCENARIO 10: Security Deposit Exceeds Fees**

**Setup:**
- Security Deposit: ₹5,000
- Damage Fees: ₹2,000
- Late Fees: ₹500
- Total Fees: ₹2,500

**Refund Calculation:**
```
Deposit: ₹5,000
Fees: ₹2,500
Refundable: ₹5,000 - ₹2,500 = ₹2,500
```

**Result:**
- ₹2,500 refunded
- Fees covered by deposit
- No additional collection needed

---

### **SCENARIO 11: Fees Exceed Security Deposit**

**Setup:**
- Security Deposit: ₹2,000
- Damage Fees: ₹3,000
- Late Fees: ₹1,000
- Total Fees: ₹4,000

**Calculation:**
```
Deposit: ₹2,000
Fees: ₹4,000
Refundable: ₹2,000 - ₹4,000 = -₹2,000 (negative)
Additional Collection Needed: ₹2,000
```

**Result:**
- Deposit fully used (₹2,000)
- Additional ₹2,000 must be collected
- "Collect Additional Amount" button appears

---

### **SCENARIO 12: Order with Multiple Items - Mixed Returns**

**Setup:**
- Item 1: 5 qty, all returned, no damage
- Item 2: 3 qty, 2 returned, 1 damaged (fee: ₹500)
- Item 3: 2 qty, 0 returned (missing)

**Flow:**
1. Return Item 1 → Fully returned
2. Return Item 2 → Partial (2/3), damage fee
3. Return Item 3 → Missing (0/2)

**Result:**
- Status: "flagged"
- Damage fees: ₹500
- Missing items: 1 (Item 3)
- Requires review

---

## 🔧 Business Logic & Rules

### **Order Status Determination**

```typescript
function determineOrderStatus(order: Order): OrderStatus {
  // 1. Cancelled stays cancelled
  if (order.status === "cancelled") return "cancelled";
  
  // 2. Scheduled stays scheduled (if start date in future)
  if (order.status === "scheduled" && isFutureDate(order.start_date)) {
    return "scheduled";
  }
  
  // 3. Check return status
  const items = order.items || [];
  const allReturned = items.every(item => 
    item.returned_quantity === item.quantity
  );
  const someReturned = items.some(item => 
    item.returned_quantity > 0
  );
  const hasDamage = items.some(item => item.damage_fee > 0);
  const hasMissing = items.some(item => 
    item.return_status === "missing"
  );
  const hasPartial = items.some(item => 
    item.returned_quantity > 0 && 
    item.returned_quantity < item.quantity
  );
  
  // 4. All returned, no issues → completed
  if (allReturned && !hasDamage && !hasMissing && !hasPartial) {
    return "completed";
  }
  
  // 5. Issues present → flagged
  if (hasDamage || hasMissing || hasPartial) {
    return "flagged";
  }
  
  // 6. Some returned, no issues → partially_returned
  if (someReturned && !allReturned) {
    return "partially_returned";
  }
  
  // 7. Active rental
  return "active";
}
```

---

### **Cancellation Rules**

```typescript
function canCancelOrder(order: Order): boolean {
  // Cannot cancel if already cancelled or completed
  if (order.status === "cancelled" || order.status === "completed") {
    return false;
  }
  
  // Scheduled orders can always be cancelled
  if (order.status === "scheduled") {
    return true;
  }
  
  // Active orders can be cancelled within 10 minutes
  if (order.status === "active") {
    const startTime = order.start_datetime || order.created_at;
    const minutesSinceStart = differenceInMinutes(now, startTime);
    return minutesSinceStart <= 10;
  }
  
  return false;
}
```

---

### **Edit Permission Rules**

```typescript
function canEditOrder(order: Order): boolean {
  // Scheduled orders can be edited if start date in future
  if (order.status === "scheduled") {
    return isFutureDate(order.start_datetime || order.start_date);
  }
  
  // Active orders can be edited within 10 minutes
  if (order.status === "active") {
    const startTime = order.start_datetime || order.created_at;
    const minutesSinceStart = differenceInMinutes(now, startTime);
    return minutesSinceStart <= 10;
  }
  
  return false;
}
```

---

### **Late Return Detection**

```typescript
function isOrderLate(order: Order): boolean {
  const endDate = order.end_datetime || order.end_date;
  const endDateTime = new Date(endDate);
  endDateTime.setHours(23, 59, 59, 999); // End of day
  
  // Check if any item returned after end date
  return order.items?.some(item => {
    if (!item.actual_return_date) return false;
    const returnDate = new Date(item.actual_return_date);
    // Late only if returned AFTER end date (strictly greater)
    return returnDate.getTime() > endDateTime.getTime();
  }) || false;
}
```

**Key Point:** Same-day returns are NOT late (end date set to 23:59:59)

---

### **Security Deposit Refund Calculation**

```typescript
function calculateRefundableAmount(order: Order): number {
  const depositBalance = calculateDepositBalance(order);
  const damageFees = order.damage_fee_total || 0;
  const lateFees = order.late_fee || 0;
  const totalFees = damageFees + lateFees;
  
  const refundable = depositBalance - totalFees;
  
  // Return positive amount only (negative means additional collection needed)
  return Math.max(0, refundable);
}
```

---

## ⚠️ Edge Cases & Special Scenarios

### **EDGE CASE 1: Order Created with Past Start Date**

**Scenario:**
- User sets start date to yesterday
- System should prevent or auto-correct

**Handling:**
- Validation prevents: "Start date must be in the future for scheduled orders"
- If start date <= now + 1 hour → Status set to "active" automatically

---

### **EDGE CASE 2: End Date Before Start Date**

**Scenario:**
- User accidentally sets end date before start date

**Handling:**
- Validation: "End date must be after start date"
- Cannot save until corrected

---

### **EDGE CASE 3: Return Quantity Exceeds Original**

**Scenario:**
- User tries to return 6 items when only 5 were rented

**Handling:**
- Validation: "Returned quantity cannot exceed 5 (original quantity)"
- Input clamped to maximum: `Math.min(entered, original)`

---

### **EDGE CASE 4: Negative Damage Fee**

**Scenario:**
- User enters negative damage fee

**Handling:**
- Validation: "Damage fee cannot be negative"
- Value clamped to 0: `Math.max(0, value)`

---

### **EDGE CASE 5: Decimal Returned Quantity**

**Scenario:**
- User enters 2.5 as returned quantity

**Handling:**
- Validation: "Returned quantity must be a whole number (no decimals)"
- Only integers accepted

---

### **EDGE CASE 6: Multiple Returns of Same Item**

**Scenario:**
- Item returned partially, then returned again with more quantity

**Handling:**
- Each return updates `returned_quantity`
- Can increase but cannot exceed original quantity
- Status updates based on final state

---

### **EDGE CASE 7: Order with No Items**

**Scenario:**
- Order created but items failed to save (database error)

**Handling:**
- Warning shown: "No items found"
- Possible causes listed:
  * Items not saved during creation
  * Database connection issue
  * RLS policy blocking access
- User guided to check console

---

### **EDGE CASE 8: Concurrent Edits**

**Scenario:**
- Two users try to edit same scheduled order simultaneously

**Handling:**
- Last save wins
- Optimistic updates show immediate feedback
- Real-time subscription updates other users
- Database constraints prevent invalid states

---

### **EDGE CASE 9: Invoice Number Duplicate**

**Scenario:**
- User creates order with invoice number that already exists

**Handling:**
- Database constraint prevents duplicate
- Error: "Invoice number already exists. Please try again or enter a different invoice number."
- Auto-generation ensures uniqueness

---

### **EDGE CASE 10: Order Total Exceeds Maximum**

**Scenario:**
- Order total calculated as ₹15,000,000 (exceeds limit)

**Handling:**
- Validation: "Order total exceeds maximum allowed amount (₹10,000,000)"
- User must reduce items or quantities

---

### **EDGE CASE 11: GST Calculation with Zero Subtotal**

**Scenario:**
- Order with subtotal = 0 (free items)

**Handling:**
- GST = 0
- Grand Total = 0
- Order can still be created (for tracking purposes)

---

### **EDGE CASE 12: Security Deposit Refund When Order Not Completed**

**Scenario:**
- User tries to refund deposit on active order

**Handling:**
- Button not visible
- Can refund only when order is "completed"
- Validation: `canRefundDeposit(order)` returns false

---

### **EDGE CASE 13: Return Items Before Rental Starts**

**Scenario:**
- User tries to return items on scheduled order

**Handling:**
- Return section disabled
- Message: "Rental has not started yet. Items cannot be marked as returned until the rental begins."
- Must start rental first

---

### **EDGE CASE 14: Edit Order After Start Date Passes**

**Scenario:**
- Scheduled order's start date passes while user is editing

**Handling:**
- Validation on save: "Cannot edit scheduled order. The rental start time has already passed."
- Order status may have changed to "active"
- User redirected to order details

---

### **EDGE CASE 15: Cancel Order After 10 Minutes**

**Scenario:**
- User tries to cancel active order after 11 minutes

**Handling:**
- Cancel button not visible
- Cannot cancel after 10-minute window
- Order must proceed to return

---

## 📈 Status Transition Matrix

| From Status | To Status | Trigger | Conditions |
|------------|-----------|---------|------------|
| `scheduled` | `active` | Start Rental | User clicks "Start Rental" |
| `scheduled` | `cancelled` | Cancel Order | User cancels (anytime) |
| `active` | `cancelled` | Cancel Order | Within 10 minutes of start |
| `active` | `completed` | Return Items | All items returned, no issues |
| `active` | `partially_returned` | Return Items | Some items returned, no issues |
| `active` | `flagged` | Return Items | Damage, missing, or partial with issues |
| `partially_returned` | `completed` | Return Items | Remaining items returned, no issues |
| `partially_returned` | `flagged` | Return Items | Issues found on return |
| `flagged` | `completed` | Manual Update | Issues resolved (manual status change) |
| Any | `cancelled` | Cancel Order | Only if allowed by cancellation rules |

**Note:** Once `completed` or `cancelled`, order cannot transition to other states.

---

## 🧮 Calculation Formulas

### **Line Total Calculation**

```
line_total = quantity × price_per_day
```

**Note:** Days are NOT multiplied in line total. Days are tracked separately for rental period calculation.

---

### **Subtotal Calculation**

```
subtotal = Σ(line_total for all items)
```

---

### **GST Calculation (Included)**

```
GST Amount = subtotal × (GST Rate / (100 + GST Rate))
Base Amount = subtotal - GST Amount
Grand Total = subtotal (GST already included)
```

**Example:** Subtotal = ₹10,000, GST = 5%
```
GST Amount = ₹10,000 × (5/105) = ₹476.19
Base Amount = ₹10,000 - ₹476.19 = ₹9,523.81
Grand Total = ₹10,000
```

---

### **GST Calculation (Not Included)**

```
GST Amount = subtotal × (GST Rate / 100)
Grand Total = subtotal + GST Amount
```

**Example:** Subtotal = ₹10,000, GST = 5%
```
GST Amount = ₹10,000 × 5% = ₹500
Grand Total = ₹10,000 + ₹500 = ₹10,500
```

---

### **Order Total Calculation**

```
Order Total = Subtotal + GST (if not included) + Damage Fees + Late Fees
```

**Important:** Security deposit is NOT included in order total. It's tracked separately.

---

### **Security Deposit Balance**

```
Deposit Balance = Collected Amount - Refunded Amount
```

---

### **Refundable Amount**

```
Refundable = Deposit Balance - (Damage Fees + Late Fees)
```

If negative, additional collection needed:
```
Additional Collection = |Refundable| (absolute value)
```

---

### **Rental Duration**

```
Duration (days) = differenceInDays(end_date, start_date)
Duration (hours) = differenceInHours(end_datetime, start_datetime)
```

---

### **Recommended Security Deposit**

```
Recommended Deposit = Order Total × 0.15 (15%)
```

Can be adjusted manually.

---

## 📝 Notes & Best Practices

### **Order Creation Best Practices**

1. **Always set future dates for scheduled orders** - Prevents immediate activation
2. **Upload photos for all items** - Required for tracking and identification
3. **Set appropriate security deposit** - 10-20% of order total recommended
4. **Verify invoice number uniqueness** - Auto-generation handles this
5. **Double-check quantities and prices** - Cannot be easily changed after creation

### **Return Processing Best Practices**

1. **Check items thoroughly** - Inspect for damage before marking returned
2. **Enter accurate quantities** - Partial returns must be precise
3. **Document damage clearly** - Description helps with disputes
4. **Calculate fees fairly** - Damage and late fees should be reasonable
5. **Process returns promptly** - Update status as soon as items returned

### **Security Deposit Best Practices**

1. **Collect deposit upfront** - Mark as collected when order created
2. **Calculate refunds accurately** - Account for all fees
3. **Process refunds promptly** - After order completion
4. **Document refund transactions** - For audit trail
5. **Handle additional collections** - When fees exceed deposit

---

## ✅ Testing Scenarios Checklist

### **Order Creation**
- [ ] Create scheduled order (future date)
- [ ] Create active order (same day)
- [ ] Create order with multiple items
- [ ] Create order with security deposit
- [ ] Create order without security deposit
- [ ] Create order with GST included
- [ ] Create order with GST not included
- [ ] Create order with invalid dates (should fail)
- [ ] Create order with missing items (should fail)
- [ ] Create order with duplicate invoice (should fail)

### **Order Editing**
- [ ] Edit scheduled order (items, dates, prices)
- [ ] Edit scheduled order after start date passes (should fail)
- [ ] Edit active order within 10 minutes
- [ ] Edit active order after 10 minutes (should fail)
- [ ] Edit invoice details only (non-editable order)

### **Order Returns**
- [ ] Return all items (full return)
- [ ] Return partial items (partial return)
- [ ] Return with damage fees
- [ ] Return with late fees
- [ ] Return with missing items
- [ ] Return with mixed scenarios (damage + late + partial)
- [ ] Return before rental starts (should be disabled)

### **Order Cancellation**
- [ ] Cancel scheduled order
- [ ] Cancel active order within 10 minutes
- [ ] Cancel active order after 10 minutes (should fail)
- [ ] Cancel completed order (should fail)
- [ ] Cancel already cancelled order (should fail)

### **Security Deposits**
- [ ] Refund deposit (full refund)
- [ ] Refund deposit (partial refund)
- [ ] Refund when fees exceed deposit
- [ ] Refund when deposit not collected (should fail)
- [ ] Refund when order not completed (should fail)

### **Status Transitions**
- [ ] Scheduled → Active (start rental)
- [ ] Scheduled → Cancelled
- [ ] Active → Completed (full return)
- [ ] Active → Partially Returned
- [ ] Active → Flagged (with issues)
- [ ] Partially Returned → Completed
- [ ] Partially Returned → Flagged

---

## 🔗 Related Documentation

- [Order Module Analysis](./orders.md) - Detailed module analysis
- [Order Cancellation Logic](./ORDER_CANCELLATION_LOGIC.md) - Cancellation rules
- [Partial Returns Implementation](./PARTIAL_RETURNS_IMPLEMENTATION.md) - Partial return features
- [Booking to Rental Workflow](./BOOKING_TO_RENTAL_WORKFLOW.md) - Scheduled order workflow
- [API Reference](./API_REFERENCE.md) - API documentation

---

**Document Status:** ✅ Complete  
**Last Reviewed:** 2024-12-12  
**Next Review:** 2025-01-12

