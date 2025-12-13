# Order Module - Comprehensive Summary Report

**Generated:** December 12, 2025  
**Module:** Order Management System  
**Status:** Production Ready

---

## 📊 Executive Summary

The Order Module is the core business logic module of the Glanz Rental Management System. It handles the complete lifecycle of rental orders from creation to completion, including scheduling, active rentals, returns, and financial calculations.

### Key Metrics
- **Total Pages:** 3
- **Total Components:** 17
- **Total React Query Hooks:** 15
- **Total Utility Functions:** 13
- **Total Store Functions:** 8
- **Total API Routes:** 1
- **Total Test Files:** 4
- **Lines of Code (Estimated):** ~8,000+

---

## 📄 Pages (3)

### 1. **Orders List Page** (`app/(dashboard)/orders/page.tsx`)
- **Route:** `/orders`
- **Purpose:** Main orders listing with filtering, search, and status management
- **Features:**
  - Real-time updates via Supabase subscriptions
  - Status-based filtering (All, Scheduled, Ongoing, Late, Returned, Partially Returned, Flagged, Cancelled)
  - Date range filtering (Today, This Week, This Month, Last Month, Custom Range)
  - Search by invoice number, customer name, or phone
  - View modes: Card view and Table view
  - Pagination with infinite scroll support
  - Quick actions: Start Rental, Cancel Order, View Details, Edit
  - Export functionality for completed orders
  - Statistics dashboard (Total Orders, Active Rentals, Late Orders, Revenue)
  - Mobile-responsive with sidebar
- **State Management:**
  - Uses `useOrdersInfinite` for paginated data
  - Uses `useUpdateOrderStatus` for status changes
  - Uses `useStartRental` for activating scheduled orders
  - Real-time subscriptions for `orders` and `order_items` tables
- **Performance:**
  - Debounced search (10ms)
  - Memoized filtered results
  - Optimized query with selective field fetching
  - Virtual scrolling support (via `VirtualizedTable`)

### 2. **Order Details Page** (`app/(dashboard)/orders/[id]/page.tsx`)
- **Route:** `/orders/[id]`
- **Purpose:** View and manage individual order details
- **Features:**
  - Complete order information display
  - Customer details with quick contact
  - Order items list with return status
  - Security deposit management
  - Return processing interface
  - Order timeline/audit log
  - Invoice generation and sharing
  - Start rental action (for scheduled orders)
  - Refund deposit functionality
  - Image lightbox for item photos
  - Status badges and indicators
  - Late order warnings
- **State Management:**
  - Uses `useOrder` for fetching order data
  - Uses `useStartRental` for activating orders
  - Uses `useRefundDepositTransaction` for refunds
  - Uses `useOrderTimeline` for audit history
- **Components Used:**
  - `OrderReturnSection` - Return processing
  - `OrderTimeline` - Audit log display
  - `SecurityDepositManager` - Deposit handling
  - `InvoiceShare` - Invoice sharing

### 3. **Create Order Page** (`app/(dashboard)/orders/new/page.tsx`)
- **Route:** `/orders/new`
- **Purpose:** Create new rental orders
- **Features:**
  - Customer selection (existing or new)
  - Date/time picker for rental period
  - Items management (add, edit, remove)
  - Photo upload for items
  - Security deposit configuration
  - Invoice number generation
  - Real-time calculation (subtotal, GST, grand total)
  - Branch selection (for super admin)
  - Form validation
  - Draft persistence (via Zustand store)
- **State Management:**
  - Uses `useOrderDraftStore` for draft management
  - Uses `useCreateOrder` for order creation
  - Uses `useBranches` for branch selection
- **Components Used:**
  - `OrderFormSection` - Customer selection
  - `OrderDateTimeSection` - Date/time selection
  - `OrderItemsSection` - Items management
  - `OrderSummarySection` - Order summary
  - `OrderInvoiceSection` - Invoice configuration

### 4. **Edit Order Page** (`app/(dashboard)/orders/[id]/edit/page.tsx`)
- **Route:** `/orders/[id]/edit`
- **Purpose:** Edit existing orders
- **Features:**
  - Two edit modes:
    - **Full Edit:** For scheduled orders (items, dates, billing)
    - **Invoice-Only Edit:** For active/completed orders (billing only)
  - Same form components as create page
  - Validation based on order status
  - Prevents editing of completed/cancelled orders
  - Prevents structural edits after rental start
- **State Management:**
  - Uses `useOrder` for fetching order data
  - Uses `useUpdateOrder` for full edits
  - Uses `useUpdateScheduledOrder` for scheduled order edits
  - Uses `useUpdateOrderBilling` for invoice-only edits
  - Uses `useOrderDraftStore` for draft management

---

## 🧩 Components (17)

### Core Order Components

#### 1. **OrderCard** (`components/orders/order-card.tsx`)
- **Purpose:** Display order summary in card format
- **Features:**
  - Order status badge
  - Customer information
  - Rental period display
  - Total amount
  - Quick actions (View, Edit, Cancel)
  - Memoized for performance
- **Props:**
  - `order: Order`
  - `onCancel?: (orderId: string) => void`
  - `canCancel?: boolean`

#### 2. **OrderFormSection** (`components/orders/order-form-section.tsx`)
- **Purpose:** Customer selection and form configuration
- **Features:**
  - Customer search and selection
  - New customer creation (inline)
  - Branch selection (for super admin)
- **Props:**
  - `selectedCustomer: Customer | null`
  - `onCustomerSelect: (customer: Customer) => void`
  - `selectedBranch?: string | null`
  - `onBranchSelect?: (branchId: string) => void`

#### 3. **OrderDateTimeSection** (`components/orders/order-datetime-section.tsx`)
- **Purpose:** Date and time selection for rental period
- **Features:**
  - Start date/time picker
  - End date/time picker
  - Days calculation display
  - Validation (end must be after start)
- **Props:**
  - `startDate: string`
  - `endDate: string`
  - `onStartDateChange: (date: string) => void`
  - `onEndDateChange: (date: string) => void`

#### 4. **OrderItemsSection** (`components/orders/order-items-section.tsx`)
- **Purpose:** Manage order items (products)
- **Features:**
  - Add items
  - Edit items (quantity, price, name)
  - Remove items
  - Photo upload per item
  - Line total calculation
  - Days multiplier display
- **Props:**
  - `items: OrderItem[]`
  - `days: number`
  - `onAddItem: (item: OrderItem) => void`
  - `onUpdateItem: (index: number, item: Partial<OrderItem>) => void`
  - `onRemoveItem: (index: number) => void`
  - `onImageSelect: (index: number, url: string) => void`

#### 5. **OrderSummarySection** (`components/orders/order-summary-section.tsx`)
- **Purpose:** Display order financial summary
- **Features:**
  - Subtotal calculation
  - GST calculation (with inclusion/exclusion logic)
  - Grand total
  - Security deposit display
  - Days breakdown
- **Props:**
  - `subtotal: number`
  - `gstAmount: number`
  - `grandTotal: number`
  - `securityDeposit: number`
  - `days: number`
  - `gstIncluded: boolean`

#### 6. **OrderInvoiceSection** (`components/orders/order-invoice-section.tsx`)
- **Purpose:** Invoice number configuration
- **Features:**
  - Auto-generate invoice number
  - Manual invoice number entry
  - Invoice number validation
- **Props:**
  - `invoiceNumber: string`
  - `onInvoiceNumberChange: (number: string) => void`
  - `autoGenerate?: boolean`

#### 7. **OrderReturnSection** (`components/orders/order-return-section.tsx`)
- **Purpose:** Process order returns
- **Features:**
  - Item return status (Returned, Missing, Not Yet Returned)
  - Partial returns support
  - Damage fee entry
  - Late fee calculation
  - Missing item notes
  - Return date tracking
  - Status determination (completed, partially_returned, flagged)
- **Props:**
  - `order: Order`
  - `onReturnComplete: (result: any) => void`
  - `disabled?: boolean`

#### 8. **OrderTimeline** (`components/orders/order-timeline.tsx`)
- **Purpose:** Display order audit history
- **Features:**
  - Timeline of order events
  - User actions tracking
  - Status change history
  - Return processing events
  - Chronological display
- **Props:**
  - `orderId: string`

#### 9. **SecurityDepositManager** (`components/orders/security-deposit-manager.tsx`)
- **Purpose:** Manage security deposits
- **Features:**
  - Deposit amount display
  - Deposit collection status
  - Refund calculation
  - Refund action
  - Balance tracking
- **Props:**
  - `order: Order`

### Supporting Components

#### 10. **CustomerSearch** (`components/orders/customer-search.tsx`)
- **Purpose:** Search and select customers
- **Features:**
  - Debounced search
  - Customer list with details
  - New customer quick add
- **Props:**
  - `onSelectCustomer: (customer: Customer) => void`
  - `selectedCustomer: Customer | null`

#### 11. **SimpleCustomerForm** (`components/orders/simple-customer-form.tsx`)
- **Purpose:** Quick customer creation form
- **Features:**
  - Name, phone, email, address fields
  - Validation
  - Success callback
- **Props:**
  - `onSuccess: (customer: Customer) => void`
  - `onCancel: () => void`

#### 12. **CameraUpload** (`components/orders/camera-upload.tsx`)
- **Purpose:** Upload item photos
- **Features:**
  - Camera capture
  - File upload
  - Image preview
  - Supabase storage integration
- **Props:**
  - `onUploadComplete: (url: string) => void`
  - `currentUrl?: string`
  - `disabled?: boolean`

#### 13. **PremiumDateTimePicker** (`components/orders/premium-datetime-picker.tsx`)
- **Purpose:** Advanced date/time selection
- **Features:**
  - Calendar view
  - Time picker
  - Date range validation
  - Timezone handling
- **Props:**
  - `value: Date`
  - `onChange: (date: Date) => void`
  - `minDate?: Date`
  - `maxDate?: Date`

#### 14. **CollectionUI** (`components/orders/collection-ui.tsx`)
- **Purpose:** Collect additional payments
- **Features:**
  - Amount input
  - Payment method selection
  - Transaction recording
- **Props:**
  - `order: Order`
  - `onCollect: (amount: number) => void`

#### 15. **OrderReturnModal** (`components/orders/order-return-modal.tsx`)
- **Purpose:** Modal wrapper for return processing
- **Features:**
  - Modal dialog
  - Return section integration
  - Close on completion
- **Props:**
  - `order: Order`
  - `isOpen: boolean`
  - `onClose: () => void`
  - `onReturnComplete: (result: any) => void`

#### 16. **VirtualizedTable** (`components/orders/virtualized-table.tsx`)
- **Purpose:** High-performance table for large order lists
- **Features:**
  - Virtual scrolling
  - Row virtualization
  - Performance optimization
- **Props:**
  - `data: any[]`
  - `columns: ColumnDef[]`
  - `onRowClick?: (row: any) => void`

#### 17. **OrderReturnSectionNew** & **OrderReturnSectionOld** (Legacy)
- **Purpose:** Previous versions of return section (kept for reference)
- **Status:** Deprecated, use `OrderReturnSection` instead

---

## 🔌 React Query Hooks (15)

### Query Hooks (Data Fetching)

#### 1. **useOrdersInfinite** (`lib/queries/orders.ts`)
- **Purpose:** Fetch paginated orders list
- **Features:**
  - Infinite scroll support
  - Status filtering
  - Date range filtering
  - Search by invoice/customer
  - Branch filtering
  - Optimized field selection
- **Returns:** `UseInfiniteQueryResult<Order[]>`
- **Query Key:** `["orders-infinite", branchId, status, dateRange, searchQuery]`
- **Caching:** 30s stale time, 5min cache time

#### 2. **useOrders** (Alias)
- **Purpose:** Alias for `useOrdersInfinite`
- **Usage:** `const { data } = useOrders(branchId, filters)`

#### 3. **useOrder** (`lib/queries/orders.ts`)
- **Purpose:** Fetch single order by ID
- **Features:**
  - Includes customer, items, staff
  - Error handling for invalid IDs
  - Retry logic (no retry for "not found")
- **Returns:** `UseQueryResult<Order>`
- **Query Key:** `["order", id]`
- **Enabled:** Only when valid ID provided

#### 4. **useCompletedOrders** (`lib/queries/orders.ts`)
- **Purpose:** Fetch completed orders for invoices
- **Features:**
  - Status filter: "completed" or "flagged"
  - Search and date range support
  - Pagination
- **Returns:** `UseQueryResult<{ data: Order[], count: number }>`
- **Query Key:** `["completed-orders", branchId, filters]`

#### 5. **useOrderTimeline** (`lib/queries/order-timeline.ts`)
- **Purpose:** Fetch order audit history
- **Features:**
  - Audit log from `order_return_audit` table
  - Order creation event
  - User information
  - Chronological sorting
- **Returns:** `UseQueryResult<OrderTimelineEvent[]>`
- **Query Key:** `["order-timeline", orderId]`
- **Caching:** 30s stale time, 5min cache time

### Mutation Hooks (Data Modification)

#### 6. **useCreateOrder** (`lib/queries/orders.ts`)
- **Purpose:** Create new order
- **Features:**
  - Atomic transaction (via database function)
  - Customer creation (if new)
  - Items creation
  - Security deposit handling
  - Automatic invoice number generation
- **Returns:** `UseMutationResult<{ id: string, invoice_number: string }>`
- **Invalidates:** `["orders"]`, `["customers"]`

#### 7. **useUpdateOrder** (`lib/queries/orders.ts`)
- **Purpose:** Update existing order
- **Features:**
  - Full order update
  - Items update (if `allowStructuralEdit=true`)
  - Date/time update
  - Billing update
  - Validation (only scheduled orders can be structurally edited)
- **Returns:** `UseMutationResult<Order>`
- **Invalidates:** `["orders"]`, `["order", id]`, `["completed-orders"]`, `["orders-infinite"]`

#### 8. **useUpdateScheduledOrder** (`lib/queries/orders.ts`)
- **Purpose:** Convenience wrapper for updating scheduled orders
- **Features:**
  - Wraps `useUpdateOrder` with `allowStructuralEdit=true`
  - Validates order is scheduled
  - Validates start date is in future
- **Returns:** `UseMutationResult<Order>`

#### 9. **useUpdateOrderBilling** (`lib/queries/orders.ts`)
- **Purpose:** Update only billing information
- **Features:**
  - Invoice number update
  - Subtotal, GST, total amount update
  - No structural changes
- **Returns:** `UseMutationResult<Order>`
- **Invalidates:** Same as `useUpdateOrder`

#### 10. **useDeleteOrder** (`lib/queries/orders.ts`)
- **Purpose:** Delete order
- **Features:**
  - Soft delete (if implemented)
  - Cascade delete items
- **Returns:** `UseMutationResult<void>`
- **Invalidates:** `["orders"]`, `["completed-orders"]`

#### 11. **useStartRental** (`lib/queries/orders.ts`)
- **Purpose:** Activate scheduled order
- **Features:**
  - Changes status from "scheduled" to "active"
  - Sets `start_datetime` to current time
  - Validates order is scheduled
- **Returns:** `UseMutationResult<Order>`
- **Invalidates:** `["orders"]`, `["order", id]`, `["orders-infinite"]`

#### 12. **useUpdateOrderStatus** (`lib/queries/orders.ts`)
- **Purpose:** Update order status only
- **Features:**
  - Direct status change
  - No other field updates
- **Returns:** `UseMutationResult<Order>`
- **Invalidates:** `["orders"]`, `["order", id]`, `["completed-orders"]`, `["orders-infinite"]`

#### 13. **useCollectSecurityDeposit** (`lib/queries/orders.ts`)
- **Purpose:** Mark deposit as collected
- **Features:**
  - Updates `security_deposit_collected` flag
  - Used when deposit added but not collected at creation
- **Returns:** `UseMutationResult<Order>`
- **Invalidates:** `["orders-infinite"]`, `["orders"]`, `["order", id]`, `["customer-orders"]`

#### 14. **useUpdateSecurityDeposit** (`lib/queries/orders.ts`)
- **Purpose:** Update deposit amount or collection status
- **Features:**
  - Update amount
  - Update collection status
  - Can be used before order completion
- **Returns:** `UseMutationResult<Order>`
- **Invalidates:** Same as `useCollectSecurityDeposit`

#### 15. **useProcessOrderReturn** (`lib/queries/orders.ts`)
- **Purpose:** Process order return
- **Features:**
  - Update item return status
  - Calculate damage fees
  - Calculate late fees
  - Update order status (completed, partially_returned, flagged)
  - Track actual return dates
- **Returns:** `UseMutationResult<Order>`
- **Invalidates:** `["orders"]`, `["order", id]`, `["orders-infinite"]`, `["completed-orders"]`

---

## 🛠️ Utility Functions (13)

### Order Calculations (`lib/utils/order-calculations.ts`)

#### 1. **calculateDepositBalance**
- **Purpose:** Calculate remaining deposit balance
- **Formula:** `Total Collected - Total Refunded`
- **Parameters:** `order: Order, transactions?: Array<{ type, amount }>`
- **Returns:** `number`

#### 2. **calculateDamageDue**
- **Purpose:** Calculate unpaid damage fees
- **Formula:** `Total Damage Fees - Collected Against Damage`
- **Parameters:** `order: Order, transactions?: Array<{ type, amount }>`
- **Returns:** `number`

#### 3. **getOrderType**
- **Purpose:** Determine if order is scheduled or active
- **Logic:** Compares start date with today
- **Parameters:** `startDate: string | Date`
- **Returns:** `"scheduled" | "active"`

#### 4. **calculateRefundableAmount**
- **Purpose:** Calculate net refundable amount
- **Formula:** `Deposit Balance - Rental - GST - Damage Fees - Late Fees`
- **Parameters:** `order: Order`
- **Returns:** `number` (positive = refund due, negative = collection needed)

#### 5. **canRefundDeposit**
- **Purpose:** Check if deposit can be refunded
- **Requirements:**
  - Deposit was collected
  - Items returned (at least partially)
  - Positive refundable balance
- **Parameters:** `order: Order`
- **Returns:** `boolean`

#### 6. **needsAdditionalCollection**
- **Purpose:** Check if additional payment needed
- **Logic:** Returns true if refundable amount is negative
- **Parameters:** `order: Order`
- **Returns:** `boolean`

#### 7. **getAmountToCollect**
- **Purpose:** Calculate amount to collect
- **Formula:** `abs(refundable)` if negative, else 0
- **Parameters:** `order: Order`
- **Returns:** `number`

#### 8. **determineOrderStatus**
- **Purpose:** Canonical status determination logic
- **Logic:**
  - Cancelled remains cancelled
  - Scheduled if start date in future
  - Completed if all items returned and fees settled
  - Flagged if completed with issues (damage/late)
  - Partially returned if some items returned
  - Active otherwise
- **Parameters:** `order: Order`
- **Returns:** `string` (status)

#### 9. **getStatusLabel**
- **Purpose:** Get user-friendly status label
- **Parameters:** `status: string, orderType?: string`
- **Returns:** `string`

#### 10. **formatCurrency**
- **Purpose:** Format number as currency
- **Format:** Indian Rupee (₹) with commas
- **Parameters:** `amount: number`
- **Returns:** `string`

#### 11. **isOrderLate**
- **Purpose:** Check if order is late
- **Logic:** Compares actual return date with end date
- **Parameters:** `order: Order`
- **Returns:** `boolean`

#### 12. **canEditScheduledOrder**
- **Purpose:** Check if scheduled order can be edited
- **Requirements:**
  - Status is "scheduled"
  - Start datetime is in future
- **Parameters:** `order: Order`
- **Returns:** `boolean`

#### 13. **calculateRecommendedDeposit**
- **Purpose:** Calculate recommended security deposit
- **Formula:** `orderTotal × 0.2` (20% of order total)
- **Parameters:** `orderTotal: number`
- **Returns:** `number`

---

## 🗄️ State Management (Zustand Store)

### Order Draft Store (`lib/stores/useOrderDraftStore.ts`)

**Purpose:** Manage order draft state during creation/editing

#### State Properties:
- `draft: OrderDraft` - Current draft data
  - `customer_id: string | null`
  - `start_date: string`
  - `end_date: string`
  - `invoice_number: string`
  - `items: OrderItem[]`
  - `grand_total: number`
  - `security_deposit_amount: number`
  - `security_deposit_collected: boolean`

#### Actions (8):
1. **setCustomer** - Set customer ID and details
2. **setStartDate** - Set rental start date
3. **setEndDate** - Set rental end date
4. **setInvoiceNumber** - Set invoice number
5. **setSecurityDeposit** - Set deposit amount and collection status
6. **addItem** - Add item to order
7. **updateItem** - Update item at index
8. **removeItem** - Remove item at index
9. **clearDraft** - Reset draft to initial state
10. **loadOrder** - Load existing order into draft

#### Computed Selectors (4):
1. **useOrderItems** - Get items array
2. **useOrderSubtotal** - Calculate subtotal (sum of line_totals)
3. **useOrderGrandTotal** - Calculate grand total (subtotal + GST)
4. **useOrderGst** - Calculate GST amount

#### Calculation Logic:
- **Subtotal:** Sum of all `item.line_total`
- **GST:** Calculated based on user's GST settings (enabled, rate, included)
- **Grand Total:** Subtotal + GST (if not included)
- **Security Deposit:** NOT included in total calculations (separate transaction)

---

## 🔌 API Routes (1)

### 1. **Cleanup Images** (`app/api/orders/cleanup-images/route.ts`)
- **Route:** `POST /api/orders/cleanup-images`
- **Purpose:** Clean up unused order item images from storage
- **Features:**
  - Identifies orphaned images
  - Deletes from Supabase storage
  - RPC function integration
  - Error handling
- **Request Body:**
  ```typescript
  {
    orderIds?: string[]  // Optional: specific orders to clean
  }
  ```
- **Response:**
  ```typescript
  {
    deleted: number,
    errors: string[]
  }
  ```

---

## 🧪 Test Files (4)

### 1. **Order Calculations Tests** (`__tests__/utils/order-calculations.test.ts`)
- **Coverage:** All 13 utility functions
- **Test Cases:**
  - Deposit balance calculation
  - Damage fee calculation
  - Refundable amount calculation
  - Status determination
  - Edit permission checks
  - Currency formatting

### 2. **Create Order RPC Tests** (`__tests__/database/rpc/create-order.test.ts`)
- **Coverage:** Database function `create_order_with_items`
- **Test Cases:**
  - Atomic transaction
  - Order creation
  - Items creation
  - Rollback on failure
  - Error handling

### 3. **Orders RLS Tests** (`__tests__/database/rls/orders-rls.test.ts`)
- **Coverage:** Row Level Security policies
- **Test Cases:**
  - Branch isolation
  - Role-based access
  - Read/write permissions

### 4. **Customer Order List Tests** (`__tests__/components/customers/customer-order-list.test.tsx`)
- **Coverage:** Order list display in customer details
- **Test Cases:**
  - Order rendering
  - Status filtering
  - Empty state

---

## 📋 Order Status Flow

```
scheduled → active → [partially_returned] → completed/flagged
                ↓
            cancelled
```

### Status Definitions:
- **scheduled:** Order created with future start date
- **active:** Rental has started
- **partially_returned:** Some items returned
- **completed:** All items returned, all fees settled
- **flagged:** Completed with issues (damage/late fees)
- **cancelled:** Order cancelled before start

---

## 💰 Financial Calculations

### Order Total Structure:
```
Order Total (total_amount) = Subtotal + GST
├── Subtotal = Sum of (item.line_total)
│   └── line_total = quantity × price_per_day × days
└── GST = Subtotal × GST Rate (if not included)

Security Deposit (separate):
├── security_deposit_amount (stored separately)
├── security_deposit_collected (boolean)
└── NOT included in total_amount

Additional Fees (added during return):
├── late_fee (if returned late)
├── damage_fee_total (sum of item damage fees)
└── NOT included in initial total_amount
```

### Refund Calculation:
```
Refundable Amount = Deposit Balance - Rental - GST - Damage Fees - Late Fees
```

---

## 🔄 Real-time Features

### Supabase Subscriptions:
- **orders table:** Real-time order updates
- **order_items table:** Real-time item updates
- **Branch filtering:** Only subscribed to user's branch

### Subscription Hook:
- `useRealtimeSubscription` - Manages subscriptions
- Auto-reconnects on disconnect
- Filters by branch_id

---

## 🎯 Key Business Rules

1. **Order Creation:**
   - Must have at least one item
   - Customer is required
   - Start date must be before end date
   - Security deposit is optional but recommended

2. **Order Editing:**
   - Scheduled orders can be fully edited (items, dates, billing)
   - Active orders can only have billing edited
   - Completed/cancelled orders cannot be edited

3. **Order Activation:**
   - Only scheduled orders can be activated
   - Activation sets `start_datetime` to current time
   - Status changes from "scheduled" to "active"

4. **Order Returns:**
   - Items can be returned individually
   - Partial returns are supported
   - Damage fees are per-item
   - Late fees are per-order
   - Status determined by return completion and fee settlement

5. **Security Deposits:**
   - Collected separately from rental amount
   - Can be refunded after items returned
   - Used to cover damage/late fees
   - Refundable amount = Deposit - Rental - GST - Fees

---

## 🚀 Performance Optimizations

1. **Query Optimization:**
   - Selective field fetching (only needed fields)
   - Pagination with infinite scroll
   - Aggressive caching (5min stale time, 30min cache time)
   - Query key optimization

2. **Component Optimization:**
   - Memoized components (`OrderCard`, `StaffCard`)
   - Memoized calculations (`useMemo`, `useCallback`)
   - Code splitting with `next/dynamic`
   - Virtual scrolling for large lists

3. **State Management:**
   - Zustand with shallow equality
   - Computed selectors (no unnecessary re-renders)
   - Optimized draft store

4. **Debouncing:**
   - 10ms debounce for search
   - Request animation frame for smooth updates

---

## 📊 Statistics & Metrics

### Code Statistics:
- **Total Files:** 25+
- **Total Components:** 17
- **Total Hooks:** 15
- **Total Utilities:** 13
- **Total Store Functions:** 8
- **Total API Routes:** 1
- **Total Test Files:** 4

### Feature Coverage:
- ✅ Order creation
- ✅ Order editing
- ✅ Order deletion
- ✅ Order status management
- ✅ Return processing
- ✅ Security deposit management
- ✅ Invoice generation
- ✅ Real-time updates
- ✅ Search and filtering
- ✅ Export functionality
- ✅ Audit logging
- ✅ Image management

---

## 🔮 Future Enhancements (Potential)

1. **Bulk Operations:**
   - Bulk status updates
   - Bulk export
   - Bulk cancellation

2. **Advanced Reporting:**
   - Revenue reports
   - Item popularity
   - Customer analytics

3. **Notifications:**
   - Email notifications
   - SMS alerts
   - Push notifications

4. **Payment Integration:**
   - Online payment gateway
   - Payment tracking
   - Receipt generation

5. **Mobile App:**
   - React Native app
   - Offline support
   - Camera integration

---

## 📝 Notes

- All order calculations are centralized in `lib/utils/order-calculations.ts`
- Security deposit is NEVER included in order total calculations
- Late fees and damage fees are added AFTER return processing
- Order status is determined by item return status and fee settlement
- Real-time subscriptions are branch-scoped for security
- Draft state persists during navigation (Zustand store)

---

**Report End**




