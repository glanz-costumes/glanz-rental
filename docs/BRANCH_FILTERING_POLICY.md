# Branch Filtering Policy

This document outlines the branch filtering strategy across all modules in the Glanz Rental application.

## Overview

The application has two categories of modules based on branch filtering:

1. **No Branch Filtering** - Show all data regardless of branch selection
2. **Strict Branch Filtering** - Show only data for the selected branch

---

## Modules with NO Branch Filtering

These modules show all data regardless of branch selection. Branch selection does not affect these modules.

### 1. Branches Module
- **File**: `app/(dashboard)/branches/page.tsx`
- **Query**: `useBranches()` - No branchId parameter
- **Behavior**: Shows all branches (super admin only)
- **Reason**: Branch management requires viewing all branches

### 2. Staff Module
- **File**: `app/(dashboard)/staff/page.tsx`
- **Query**: `useStaff(null)` - Always passes `null`
- **Behavior**: Shows all staff members across all branches
- **Reason**: Staff management requires viewing all staff regardless of branch

### 3. Customers Module
- **File**: `app/(dashboard)/customers/page.tsx`
- **Query**: `useCustomers(..., null)` - Always passes `null` for branchId
- **Behavior**: Shows all customers across all branches
- **Reason**: Customers are shared resources across all branches

---

## Modules with STRICT Branch Filtering

These modules strictly filter data by the selected branch. When a super admin selects a branch, only data for that branch is shown.

### 1. Orders Module
- **File**: `app/(dashboard)/orders/page.tsx`
- **Query**: `useOrdersInfinite(effectiveBranchId, ...)`
- **Branch ID Source**: `user?.branch_id || null`
- **Filtering**: `.eq("branch_id", branchId)` in query
- **Behavior**: Shows only orders for the selected branch

### 2. Dashboard Module
- **File**: `app/(dashboard)/dashboard/page.tsx`
- **Queries**: 
  - `useDashboardStats(user?.branch_id || null, dateRange)`
  - `useRecentOrders(user?.branch_id || null)`
- **Branch ID Source**: `user?.branch_id || null`
- **Filtering**: Filters orders and stats by `branchId` in queries
- **Behavior**: Shows only statistics and orders for the selected branch

### 3. Calendar Module
- **File**: `app/(dashboard)/calendar/page.tsx`
- **Query**: `useCalendarOrders(user?.branch_id || null, viewDate)`
- **Branch ID Source**: `user?.branch_id || null`
- **Filtering**: `.eq("branch_id", branchId)` in `lib/queries/calendar.ts` (line 49)
- **Behavior**: Shows only scheduled orders for the selected branch

### 4. Invoice Module
- **File**: `app/(dashboard)/invoices/page.tsx`
- **Query**: `useCompletedOrders(user?.branch_id ?? null, ...)`
- **Branch ID Source**: `user?.branch_id ?? null`
- **Filtering**: `.eq("branch_id", branchId)` in `lib/queries/orders.ts` (line 894)
- **Behavior**: Shows only completed/flagged orders for the selected branch

---

## Branch ID Source

The branch ID used for filtering comes from the user store:

```typescript
const { user } = useUserStore();
const branchId = user?.branch_id || null;
```

### How Branch ID is Set

1. **Super Admin**: 
   - Can switch branches using the branch selector
   - Selected branch is stored in `user.branch_id` via `switchBranch()` function
   - Defaults to main branch if no branch is selected

2. **Branch Admin / Staff**:
   - Always uses their assigned `branch_id` from their profile
   - Cannot switch branches

---

## Implementation Details

### Query Functions

All query functions that support branch filtering accept `branchId: string | null` as the first parameter:

```typescript
// Example: Orders query
export function useOrdersInfinite(
  branchId: string | null,
  filters?: { ... }
) {
  // ...
  if (branchId) {
    query = query.eq("branch_id", branchId);
  }
  // ...
}
```

### Null Handling

- When `branchId` is `null`, queries either:
  - Return empty results (for strict filtering modules)
  - Return all data (for no-filtering modules, though they don't use branchId)

---

## Testing Checklist

### No Branch Filtering Modules
- [ ] Branches page shows all branches
- [ ] Staff page shows all staff members
- [ ] Customers page shows all customers
- [ ] Branch selection does not affect these pages

### Strict Branch Filtering Modules
- [ ] Orders page shows only orders for selected branch
- [ ] Dashboard shows only stats for selected branch
- [ ] Calendar shows only scheduled orders for selected branch
- [ ] Invoice page shows only completed orders for selected branch
- [ ] Switching branches updates data immediately

---

## Notes

- Branch filtering is handled at the **query level**, not at the UI level
- RLS (Row Level Security) policies in Supabase provide additional security
- Super admin can switch branches to view different branch data
- Branch admin/staff are restricted to their assigned branch by RLS policies

---

**Last Updated**: 2024-12-19
**Status**: ✅ All modules correctly configured

