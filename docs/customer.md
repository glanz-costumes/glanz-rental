# Customer Module - Current State & Development Plan

**Last Updated:** 2024-12-19  
**Current Rating:** 62/100 → **68/100** (After Phase 1) → **72/100** (After Phase 2) → **78/100** (After Phase 3)  
**Status:** ✅ Phase 3 Complete - Ready for Phase 4 Development  
**Business Requirement:** Customers are shared across all branches (not branch-isolated)

---

## 📊 Executive Summary

The customer module is functional but requires significant refactoring to match the quality standards of the staff and branch modules. The main gaps are:

- ✅ Domain layer created (Phase 2)
- ✅ Proper form validation (Phase 1)
- ✅ react-hook-form integration (Phase 1)
- ✅ Reusable components (Phase 3)
- ❌ 5 `any` types remaining (type safety issues)
- ❌ No test files (0 tests)
- ⚠️ 1 `alert()` call (needs toast replacement)

**Target Rating:** 85+/100 (after 4 phases)

---

## 📁 Current Folder Structure

```
app/(dashboard)/customers/
├── page.tsx                    # Customer list page (379 lines) ✅ Refactored
├── new/
│   └── page.tsx                # Create customer page (49 lines) ✅ Refactored
└── [id]/
    └── page.tsx                # Customer details/edit page (407 lines) ✅ Refactored

components/customers/
├── customer-card.tsx          # Reusable card component (188 lines) ✅ New
├── customer-form.tsx           # Reusable form component (272 lines) ✅ Refactored
├── customer-stats.tsx          # Stats display component (114 lines) ✅ New
├── customer-order-list.tsx     # Order list component (235 lines) ✅ New
└── id-proof-upload.tsx        # ID proof image upload component (177 lines)

lib/queries/
└── customers.ts               # React Query hooks (280 lines) ✅ Updated

lib/validations/
└── customer-schema.ts         # Zod validation schemas ✅ Created

lib/constants/
└── customer.ts                 # Constants and error messages ✅ Created

lib/utils/
└── customer.ts                 # Utility functions ✅ Created

lib/hooks/
└── use-customer-form.ts       # Form management hook ✅ Created

domain/customers/
├── customers.rules.ts          # Business rules ✅ Created
├── customers.permissions.ts   # Permission checks ✅ Created
└── index.ts                    # Exports ✅ Created

__tests__/
└── (no customer tests yet)    # ❌ Need to create
```

---

## 🎯 Phase 4: Type Safety & Testing - DETAILED PLAN

**Goal:** Fix type safety issues and add comprehensive tests  
**Status:** 📋 **PLANNING**  
**Target Rating Improvement:** 78/100 → **85+/100**  
**Estimated Time:** 5-6 days

---

### 📋 Current Type Safety Issues

**Found Issues:**
1. **`lib/queries/customers.ts`** - 3 `as any` type assertions
   - Line 165: `(supabase.from("customers") as any)` - Update mutation
   - Line 199: `(supabase.from("customers") as any)` - Create mutation
   - Line 261: `(supabase.from("customers") as any)` - Toggle active mutation
   - **Note:** These are Supabase type generation workarounds. May need to keep or use proper Supabase types.

2. **`lib/hooks/use-customer-form.ts`** - 2 `any` types
   - Line 181: `(errors: any)` - Form error handler parameter
   - Line 186: `form.setFocus(firstError as any)` - Field name type assertion
   - **Fix:** Use proper `FieldErrors` type from react-hook-form

3. **`components/customers/id-proof-upload.tsx`** - 1 `alert()` call
   - Line 78: `alert("Failed to upload image. Please try again.")`
   - **Fix:** Replace with toast notification

**Total Issues:** 6 (5 `any` types + 1 `alert()`)

---

### 🧪 Testing Strategy

**Current State:**
- ❌ **0 test files** for customer module
- ✅ Staff module has comprehensive tests (reference pattern)
- ✅ Testing infrastructure exists (Vitest, @testing-library/react)

**Test Coverage Goals:**
- Component tests: 4 components
- Hook tests: 1 hook
- Query tests: 1 query file
- Validation tests: 1 schema file
- Utility tests: 1 utility file
- Domain tests: 2 domain files

**Target:** 80%+ code coverage

---

### 📝 Detailed Task Breakdown

#### **Task 1: Fix Type Safety Issues**

**1.1 Fix `any` types in `lib/hooks/use-customer-form.ts`**
- Replace `errors: any` with `FieldErrors<CreateCustomerFormInput | EditCustomerFormInput>`
- Replace `form.setFocus(firstError as any)` with proper type-safe field name
- Use `keyof` or proper field name typing

**1.2 Evaluate `as any` in `lib/queries/customers.ts`**
- Check if Supabase types can be properly typed
- If not, document why `as any` is necessary (Supabase type generation limitation)
- Add JSDoc comments explaining the workaround

**1.3 Replace `alert()` in `components/customers/id-proof-upload.tsx`**
- Replace `alert()` with `useToast()` hook
- Add proper error handling with toast notifications
- Ensure error messages are user-friendly

**Expected Result:**
- All fixable `any` types removed
- Proper TypeScript types throughout
- No `alert()` calls (all use toast)

---

#### **Task 2: Create Component Tests**

**2.1 `__tests__/components/customers/customer-card.test.tsx`**
- Test customer information display
- Test active/inactive toggle functionality
- Test call and WhatsApp button actions
- Test due amount display
- Test ID proof label display
- Test card click navigation
- Test loading states
- Mock dependencies (useToggleCustomerActive, useToast, useRouter)

**2.2 `__tests__/components/customers/customer-form.test.tsx`**
- Test form rendering (create mode)
- Test form rendering (edit mode)
- Test form validation (required fields)
- Test form validation (phone format)
- Test form validation (email format)
- Test form submission (success)
- Test form submission (error)
- Test loading states
- Test error message display
- Test ID proof upload integration
- Mock dependencies (useCustomerForm, useCreateCustomer, useUpdateCustomer)

**2.3 `__tests__/components/customers/customer-stats.test.tsx`**
- Test stats calculation display
- Test loading state
- Test empty orders state
- Test all 4 stat cards (total orders, total spent, active orders, active deposits)
- Test domain function integration
- Mock dependencies (calculateCustomerStats)

**2.4 `__tests__/components/customers/customer-order-list.test.tsx`**
- Test order list display
- Test filtering by status
- Test sorting (date, amount, status)
- Test empty state
- Test loading state
- Test order link navigation
- Test status badge display
- Mock dependencies

**2.5 `__tests__/components/customers/id-proof-upload.test.tsx`**
- Test image upload functionality
- Test image removal
- Test error handling (toast instead of alert)
- Test loading states
- Test image preview
- Mock file upload

**Expected Result:**
- 5 component test files created
- All components have test coverage
- Tests follow staff module patterns

---

#### **Task 3: Create Hook Tests**

**3.1 `__tests__/lib/hooks/use-customer-form.test.tsx`**
- Test form initialization (create mode)
- Test form initialization (edit mode with initial data)
- Test form validation (required fields)
- Test form validation (phone format)
- Test form validation (email format)
- Test form validation (ID proof number when type selected)
- Test form submission (success)
- Test form submission (error)
- Test form reset
- Test error focusing and scrolling
- Test sanitization
- Mock dependencies (react-hook-form, zodResolver)

**3.2 `__tests__/lib/queries/customers.test.tsx`**
- Test `useCustomers` hook
  - Test data fetching
  - Test search functionality
  - Test pagination
  - Test due amount calculation
  - Test loading states
  - Test error handling
- Test `useCustomer` hook
  - Test single customer fetch
  - Test loading state
  - Test error handling
- Test `useCustomerOrders` hook
  - Test orders fetching
  - Test loading state
  - Test error handling
- Test `useCreateCustomer` hook
  - Test customer creation
  - Test success callback
  - Test error handling
  - Test query invalidation
- Test `useUpdateCustomer` hook
  - Test customer update
  - Test success callback
  - Test error handling
  - Test query invalidation
- Test `useToggleCustomerActive` hook
  - Test active toggle
  - Test success callback
  - Test error handling
  - Test query invalidation
- Mock dependencies (React Query, Supabase)

**Expected Result:**
- 2 hook test files created
- All hooks have test coverage
- Tests follow staff module patterns

---

#### **Task 4: Create Validation Tests**

**4.1 `__tests__/lib/validations/customer-schema.test.ts`**
- Test `createCustomerFormSchema`
  - Name validation (required, min length, max length, pattern)
  - Phone validation (required, format, length)
  - Email validation (optional, format, max length)
  - Address validation (optional, min length, max length)
  - ID proof type validation (optional, enum values)
  - ID proof number validation (required when type selected)
  - ID proof URL validation (optional, URL format)
  - Transform tests (empty strings to undefined)
- Test `editCustomerFormSchema`
  - All fields optional except name and phone
  - Same validation rules as create
  - Conditional ID proof number validation
- Test edge cases
  - Empty strings
  - Whitespace handling
  - Special characters
  - Boundary values

**Expected Result:**
- 1 validation test file created
- All validation rules tested
- Edge cases covered
- Tests follow staff schema test patterns

---

#### **Task 5: Create Utility Tests**

**5.1 `__tests__/lib/utils/customer.test.ts`**
- Test `validatePhone()`
  - Valid phone numbers
  - Invalid phone numbers
  - Edge cases
- Test `getProofTypeLabel()`
  - All ID proof types
  - Invalid types
  - Null/undefined handling
- Test `formatCustomerNumber()`
  - Valid numbers
  - Edge cases
- Test `parseCustomerNumber()`
  - Valid formats
  - Invalid formats
- Test `normalizePhone()`
  - Various phone formats
  - Edge cases
- Test `hasActiveOrders()`
  - With active orders
  - Without active orders
  - Empty orders array
- Test `getCustomerDues()`
  - With dues
  - Without dues
  - Empty orders

**Expected Result:**
- 1 utility test file created
- All utility functions tested
- Edge cases covered
- Tests follow staff utility test patterns

---

#### **Task 6: Create Domain Tests**

**6.1 `__tests__/domain/customers/customers.rules.test.ts`**
- Test `validateCustomerDeletion()`
  - Customer with no orders (can delete)
  - Customer with all completed orders (can delete)
  - Customer with all cancelled orders (can delete)
  - Customer with active orders (cannot delete)
  - Customer with pending_return orders (cannot delete)
  - Customer with scheduled orders (cannot delete)
  - Customer with mixed orders (cannot delete)
  - Database error handling
- Test `canDeleteCustomer()`
  - Returns true when can delete
  - Returns false when cannot delete
  - Error handling
- Test `getCustomerDeletionErrorMessage()`
  - Returns null when can delete
  - Returns error message when cannot delete
  - Includes customer name in message
- Test `calculateCustomerDues()`
  - Empty orders array
  - Orders with active status
  - Orders with pending_return status
  - Orders with other statuses (excluded)
  - Multiple orders per customer
  - Zero amounts
- Test `calculateCustomerStats()`
  - Empty orders array
  - All stat calculations (totalOrders, totalSpent, activeOrders, activeDeposits)
  - Active deposits calculation logic
  - Edge cases
- Test `validateCustomerPhoneUniqueness()`
  - Unique phone (passes)
  - Duplicate phone (fails)
  - Exclude customer ID (for updates)
  - Database error handling
- Test `canToggleCustomerActiveStatus()`
  - Currently always returns true
  - Placeholder for future business rules
- Test `getCustomerDeactivationErrorMessage()`
  - Currently returns null
  - Placeholder for future business rules
- Mock dependencies (Supabase client)

**6.2 `__tests__/domain/customers/customers.permissions.test.ts`**
- Test `canViewCustomer()`
  - Authenticated user (can view)
  - Unauthenticated user (cannot view)
  - Null user (cannot view)
- Test `canEditCustomerPermission()`
  - Authenticated user (can edit)
  - Unauthenticated user (cannot edit)
  - Null user (cannot edit)
- Test `canDeleteCustomerPermission()`
  - Authenticated user (can delete)
  - Unauthenticated user (cannot delete)
  - Null user (cannot delete)
- Test `canToggleCustomerActive()`
  - Authenticated user (can toggle)
  - Unauthenticated user (cannot toggle)
  - Null user (cannot toggle)

**Expected Result:**
- 2 domain test files created
- All domain functions tested
- Business rules validated
- Edge cases covered

---

#### **Task 7: Fix Error Handling**

**7.1 Replace `alert()` with toast**
- Update `components/customers/id-proof-upload.tsx`
- Use `useToast()` hook
- Add proper error messages
- Ensure consistent error handling

**7.2 Review error handling in components**
- Check all customer components for error handling
- Ensure all errors use toast notifications
- Ensure error messages are user-friendly
- Add error boundaries if needed

**Expected Result:**
- No `alert()` calls remaining
- All errors use toast notifications
- Consistent error handling throughout

---

### 📊 Test File Structure

```
__tests__/
├── components/
│   └── customers/
│       ├── customer-card.test.tsx          # ~200-250 lines
│       ├── customer-form.test.tsx          # ~300-400 lines
│       ├── customer-stats.test.tsx         # ~150-200 lines
│       ├── customer-order-list.test.tsx   # ~250-300 lines
│       └── id-proof-upload.test.tsx       # ~150-200 lines
├── lib/
│   ├── hooks/
│   │   └── use-customer-form.test.tsx     # ~400-500 lines
│   ├── queries/
│   │   └── customers.test.tsx             # ~300-400 lines
│   ├── validations/
│   │   └── customer-schema.test.ts        # ~400-500 lines
│   └── utils/
│       └── customer.test.ts               # ~200-250 lines
└── domain/
    └── customers/
        ├── customers.rules.test.ts         # ~400-500 lines
        └── customers.permissions.test.ts   # ~100-150 lines
```

**Total Test Files:** 10 files  
**Estimated Total Lines:** ~2,500-3,200 lines

---

### ✅ Success Criteria

**Type Safety:**
- ✅ All fixable `any` types removed (target: 0 fixable `any` types)
- ✅ Proper TypeScript types throughout
- ✅ No `alert()` calls (all use toast)
- ✅ Type assertions properly documented if necessary

**Testing:**
- ✅ 10 test files created
- ✅ 80%+ code coverage
- ✅ All components tested
- ✅ All hooks tested
- ✅ All utilities tested
- ✅ All domain functions tested
- ✅ All validation schemas tested
- ✅ Tests follow staff module patterns
- ✅ All tests passing

**Error Handling:**
- ✅ No `alert()` calls
- ✅ All errors use toast
- ✅ Consistent error messages
- ✅ User-friendly error handling

---

### 📈 Expected Improvements

**Code Quality:**
- Type safety: 78/100 → 90/100
- Test coverage: 0% → 80%+
- Error handling: 75/100 → 90/100

**Rating Improvement:**
- Current: 78/100
- After Phase 4: **85+/100**
- Improvement: +7+ points

**Maintainability:**
- Tests ensure code reliability
- Type safety prevents runtime errors
- Better error handling improves UX

---

### 🔧 Implementation Order

1. **Fix Type Safety Issues** (Day 1)
   - Fix `any` types in hooks
   - Replace `alert()` with toast
   - Document necessary `as any` assertions

2. **Create Validation Tests** (Day 1-2)
   - Start with validation tests (easiest, no mocks)
   - Foundation for other tests

3. **Create Utility Tests** (Day 2)
   - Pure functions, easy to test
   - No complex mocks needed

4. **Create Domain Tests** (Day 2-3)
   - Business logic tests
   - Mock Supabase client

5. **Create Hook Tests** (Day 3-4)
   - Form hook tests
   - Query hook tests
   - Mock React Query and Supabase

6. **Create Component Tests** (Day 4-5)
   - Most complex tests
   - Multiple mocks needed
   - UI interaction tests

7. **Final Review & Fixes** (Day 5-6)
   - Run all tests
   - Fix any failures
   - Ensure 80%+ coverage
   - Code review

---

### 📝 Notes

**Supabase `as any` Workarounds:**
- The 3 `as any` assertions in `lib/queries/customers.ts` are due to Supabase's type generation limitations
- These may need to remain, but should be:
  - Properly documented with JSDoc comments
  - Isolated to specific lines
  - Reviewed periodically for Supabase type improvements

**Test Patterns:**
- Follow staff module test patterns for consistency
- Use Vitest and @testing-library/react
- Mock all external dependencies
- Test both success and error cases
- Test edge cases and boundary conditions

**Coverage Goals:**
- Components: 80%+ coverage
- Hooks: 85%+ coverage
- Utilities: 90%+ coverage
- Domain: 90%+ coverage
- Validation: 95%+ coverage

---

### 🎯 Deliverables

- ✅ All fixable `any` types removed
- ✅ 10 test files created
- ✅ 80%+ code coverage achieved
- ✅ All tests passing
- ✅ No `alert()` calls
- ✅ Comprehensive error handling
- ✅ Type safety achieved
- ✅ Documentation updated

**Estimated Time:** 5-6 days  
**Priority:** High (critical for production readiness)

---

## 📋 Phase Summary

| Phase | Focus | Duration | Deliverables | Status |
|-------|-------|---------|--------------|--------|
| **Phase 1** | Foundation & Validation | 3-4 days | Constants, Validation, Form Hook, RLS Update | ✅ Complete |
| **Phase 2** | Domain Layer | 4-5 days | Business Logic Extraction | ✅ Complete |
| **Phase 3** | Component Refactoring | 5-6 days | Reusable Components, Page Refactoring | ✅ Complete |
| **Phase 4** | Type Safety & Testing | 5-6 days | Tests, Type Fixes, Error Handling | ✅ In Progress |
| **Total** | Complete Refactoring | **17-21 days** | Production-Ready Module | **75% Complete** |

---

## 🚀 Next Steps

1. Review and approve Phase 4 plan
2. Start implementation with type safety fixes
3. Create test files following the plan
4. Achieve 80%+ test coverage
5. Final review and documentation

---

## 📚 Reference

- Staff module tests: `__tests__/components/staff/`, `__tests__/lib/hooks/`, `__tests__/lib/validations/`, `__tests__/lib/utils/`
- Testing setup: `vitest.config.ts`, `vitest.setup.ts`
- Test patterns: Follow staff module test structure
