---
name: Remove Console Statements and Replace Any Types
overview: Replace all console.log/error/warn statements with structured logger calls, and replace all `any` types with proper TypeScript types (unknown for errors, specific types for data).
todos:
  - id: "1"
    content: Create utility function tests (lib/utils/staff.test.ts) - Foundation tests with no dependencies
    status: completed
  - id: "2"
    content: Create validation schema tests (lib/validations/staff-schema.test.ts) - Pure function tests
    status: completed
  - id: "3"
    content: Create hook tests (lib/hooks/use-staff-form.test.tsx) - Depends on validations
    status: completed
    dependencies:
      - "2"
  - id: "4"
    content: Create query tests (queries/staff.test.ts) - Test React Query hooks
    status: completed
    dependencies:
      - "1"
  - id: "5"
    content: Create StaffCard component tests (components/staff/staff-card.test.tsx)
    status: completed
    dependencies:
      - "1"
  - id: "6"
    content: Create StaffForm component tests (components/staff/staff-form.test.tsx)
    status: in_progress
    dependencies:
      - "2"
      - "3"
  - id: "7"
    content: Create update API tests (api/staff/update.test.ts) - Test useUpdateStaff hook
    status: pending
    dependencies:
      - "1"
  - id: "8"
    content: Create toggle active/inactive tests (api/staff/toggle-active.test.ts) - Test useToggleStaffActive hook
    status: pending
    dependencies:
      - "1"
  - id: "9"
    content: Enhance create API tests - Add super admin restriction tests
    status: completed
  - id: "10"
    content: Create super admin restrictions tests (api/staff/super-admin-restrictions.test.ts) - Comprehensive business logic tests
    status: completed
    dependencies:
      - "7"
      - "8"
      - "9"
  - id: "11"
    content: Create integration tests (api/staff/integration.test.ts) - End-to-end scenarios
    status: completed
    dependencies:
      - "7"
      - "8"
      - "9"
      - "10"
---

# Remove Console Statements and Replace Any Types

## Overview

This plan addresses two critical code quality issues:

1. **Console statements in production code** (22 files, ~20+ instances)
2. **Type safety violations with `any` types** (205 instances across app, components, lib)

## Scope

### Console Statements to Replace

- **app/** directory: 7 files with console statements
- **components/** directory: 7 files with console statements  
- **lib/** directory: 8 files with console statements
- Total: ~20+ console.log/error/warn/info/debug calls

### Any Types to Replace

- **app/** directory: 97 instances
- **components/** directory: 48 instances
- **lib/** directory: 60 instances
- Total: 205 instances

## Implementation Strategy

### Phase 1: Console Statement Replacement

#### 1.1 Replace in App Directory

Files to update:

- `app/(dashboard)/orders/new/page.tsx` - Replace `console.error` with `logger.error`
- `app/(dashboard)/orders/page.tsx` - Replace `console.error` and `console.warn` with logger
- `app/(dashboard)/profile/page.tsx` - Replace console statements
- `app/(dashboard)/invoices/page.tsx` - Replace console statements
- `app/(dashboard)/customers/[id]/page.tsx` - Replace console statements
- `app/(dashboard)/customers/new/page.tsx` - Replace console statements
- `app/api/orders/cleanup-images/route.ts` - Replace console statements

**Pattern to follow:**

```typescript
// Before
console.error("Error fetching orders:", error);

// After
import { logger } from "@/lib/utils/logger";
logger.error("Error fetching orders", error, { context: "useOrdersInfinite" });
```

#### 1.2 Replace in Components Directory

Files to update:

- `components/staff/staff-form.tsx` - Replace console.error
- `components/invoice/invoice-pdf.tsx` - Replace console statements
- `components/invoice/invoice-share.tsx` - Replace console statements
- `components/orders/order-invoice-section.tsx` - Replace console statements
- `components/orders/simple-customer-form.tsx` - Replace console statements
- `components/customers/id-proof-upload.tsx` - Replace console statements
- `components/customers/customer-form.tsx` - Replace console statements

#### 1.3 Replace in Lib Directory

Files to update:

- `lib/utils/error-handler.ts` - Replace console.error (keep only in development)
- `lib/utils/logger.ts` - This file uses console internally (acceptable, it's the logger implementation)
- `lib/queries/orders.ts` - Replace console.log/error with logger
- `lib/queries/dashboard.ts` - Replace console statements
- `lib/queries/payment-transactions.ts` - Replace console statements
- `lib/utils/branches.ts` - Replace console statements
- `lib/utils/performance.ts` - Replace console statements
- `lib/utils/qr-code.ts` - Replace console statements

**Note:** `lib/utils/logger.ts` uses console internally - this is acceptable as it's the logger implementation itself.

### Phase 2: Replace Any Types

#### 2.1 Error Handling - Replace `catch (error: any)`

**Pattern:**

```typescript
// Before
catch (error: any) {
  const message = handleApiError(error, { operation: "updateStaff" });
}

// After
catch (error: unknown) {
  const message = handleApiError(error, { operation: "updateStaff" });
  logger.error("Failed to update staff", error, { operation: "updateStaff" });
}
```

**Files to update:**

- `app/(dashboard)/staff/[id]/edit/page.tsx` - 2 instances
- `app/(dashboard)/orders/new/page.tsx` - 1 instance
- All other files with `catch (error: any)`

#### 2.2 Order/Item Types - Replace `order: any` and `item: any`

**Pattern:**

```typescript
// Before
const canCancelOrder = useCallback((order: any): boolean => {
  const items = (order as any).items || [];
  const hasReturnedItems = items.some((item: any) => item.return_status === "returned");
});

// After
import type { Order, OrderItem } from "@/lib/types";
const canCancelOrder = useCallback((order: Order): boolean => {
  const items = order.items || [];
  const hasReturnedItems = items.some((item: OrderItem) => item.return_status === "returned");
});
```

**Files to update:**

- `app/(dashboard)/orders/page.tsx` - 9 instances of `order: any` and `item: any`
- `app/(dashboard)/orders/[id]/edit/page.tsx` - Multiple instances
- `app/(dashboard)/orders/[id]/page.tsx` - Multiple instances
- Component files with order/item types

#### 2.3 Generic Any Types - Replace with proper types

**Pattern:**

```typescript
// Before
const data: any = await response.json();
const result = someFunction(param as any);

// After
const data: ExpectedType = await response.json();
const result = someFunction(param as ExpectedType);
```

**Files to update:**

- All files with `: any` type annotations
- All files with `as any` type assertions

#### 2.4 Function Parameters - Replace `any` in function signatures

**Pattern:**

```typescript
// Before
function withErrorHandling<T>(
  handler: (request: NextRequest, context?: any) => Promise<NextResponse>,
  operation: string
)

// After
interface HandlerContext {
  [key: string]: unknown;
}
function withErrorHandling<T>(
  handler: (request: NextRequest, context?: HandlerContext) => Promise<NextResponse>,
  operation: string
)
```

**Files to update:**

- `lib/api/utils.ts` - Replace `context?: any` with proper interface
- Other utility functions with `any` parameters

## Implementation Details

### Logger Usage Patterns

1. **Error logging:**
```typescript
logger.error("Operation failed", error, { 
  context: "ComponentName", 
  operation: "operationName",
  userId: user?.id 
});
```

2. **Warning logging:**
```typescript
logger.warn("Unexpected condition", { 
  context: "ComponentName",
  details: { /* relevant data */ }
});
```

3. **Debug logging (development only):**
```typescript
logger.debug("Debug information", { 
  context: "ComponentName",
  data: { /* debug data */ }
});
```

4. **Info logging:**
```typescript
logger.info("Operation completed", { 
  context: "ComponentName",
  operation: "operationName"
});
```


### Type Replacement Strategy

1. **Error types:** Always use `unknown` in catch blocks
2. **Order types:** Use `Order` and `OrderItem` from `@/lib/types`
3. **User types:** Use `User` from `@/lib/types`
4. **Generic types:** Create proper interfaces or use existing types
5. **Type assertions:** Replace `as any` with proper type assertions or type guards

### Files Requiring Type Imports

Many files will need to import proper types:

```typescript
import type { Order, OrderItem } from "@/lib/types";
import type { User } from "@/lib/types";
import type { Branch } from "@/lib/types";
import type { Customer } from "@/lib/types";
```

## Testing Strategy

1. **Build verification:** Run `npm run build` after each phase
2. **Type checking:** Ensure no TypeScript errors
3. **Runtime testing:** Verify logging works correctly
4. **Error handling:** Test error scenarios to ensure proper logging

## Success Criteria

- [ ] Zero console.log/error/warn/info/debug in app/, components/, lib/ (except logger.ts)
- [ ] Zero `any` types in catch blocks (all use `unknown`)
- [ ] Zero `order: any` or `item: any` (all use proper types)
- [ ] Zero `as any` type assertions (all use proper types or type guards)
- [ ] All files import proper types from `@/lib/types`
- [ ] Build passes without TypeScript errors
- [ ] All logger calls include proper context

## Estimated Impact

- **Files modified:** ~50 files
- **Lines changed:** ~300-400 lines
- **Type safety improvement:** 100% (from ~70% to 100%)
- **Code quality improvement:** Significant (removes unprofessional patterns)
- **Build time:** No impact
- **Runtime performance:** Slight improvement (structured logging is more efficient)

## Risk Mitigation

1. **Gradual migration:** Phase 1 (console) then Phase 2 (types)
2. **Build verification:** Check build after each file/group
3. **Type safety:** Use TypeScript compiler to catch type errors
4. **Logging verification:** Test logger in development to ensure it works