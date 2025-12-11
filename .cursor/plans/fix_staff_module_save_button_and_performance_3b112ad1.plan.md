---
name: Fix Staff Module Save Button and Performance
overview: "Fix critical issues in staff module: save button not working in edit mode, performance lag from validation, email fetch blocking, and type errors. All changes will be tested with a build verification."
todos:
  - id: fix-save-button
    content: Remove !isDirty check from save button disabled condition in components/staff/staff-form.tsx (line 608)
    status: completed
  - id: optimize-email-fetch
    content: "Optimize email fetch useEffect in components/staff/staff-form.tsx - add email check, use shouldDirty: true, update dependencies"
    status: completed
  - id: change-validation-mode
    content: Change validation mode from 'onChange' to 'onBlur' in lib/hooks/use-staff-form.ts (line 94)
    status: completed
  - id: improve-form-init
    content: Update default email value to use initialData?.email in lib/hooks/use-staff-form.ts (line 82)
    status: completed
  - id: fix-type-error
    content: "Change catch (error: any) to catch (error: unknown) in app/(dashboard)/staff/[id]/edit/page.tsx (line 62)"
    status: completed
  - id: build-verification
    content: Run npm run build to verify all changes compile successfully
    status: completed
    dependencies:
      - fix-save-button
      - optimize-email-fetch
      - change-validation-mode
      - improve-form-init
      - fix-type-error
---

# Fix Staff Module Save Button and Performance Issues

## Problem Summary

1. **Save button disabled in edit mode** - Form requires `isDirty` flag which may not be set correctly
2. **Performance lag** - Validation runs on every keystroke (`onChange` mode)
3. **Email fetch blocking** - Async email fetch delays form readiness
4. **Type error** - `catch (error: any)` should be `catch (error: unknown)`
5. **Form initialization** - Email not properly initialized from `initialData`

## Files to Modify

### 1. `components/staff/staff-form.tsx`

**Changes:**

- **Line 608**: Remove `!isDirty` check from save button disabled condition
- **Lines 80-101**: Optimize email fetch useEffect to:
- Only fetch if email is not already set
- Use `shouldDirty: true` when setting email value
- Add `email` to dependency array to prevent unnecessary refetches
- **Line 92**: Update `setValue` call to include `shouldDirty: true`

**Rationale:**

- Removing `!isDirty` check allows saving even when form values match initial data (common in edit mode)
- Optimized email fetch prevents blocking and unnecessary API calls
- `shouldDirty: true` ensures form is marked as modified when email is set

### 2. `lib/hooks/use-staff-form.ts`

**Changes:**

- **Line 94**: Change validation mode from `"onChange"` to `"onBlur"`
- **Line 82**: Update default email value to use `initialData?.email` if available

**Rationale:**

- `onBlur` validation reduces lag by validating only when user leaves a field
- Using `initialData?.email` avoids unnecessary API call if email is already available

### 3. `app/(dashboard)/staff/[id]/edit/page.tsx`

**Changes:**

- **Line 62**: Change `catch (error: any)` to `catch (error: unknown)`

**Rationale:**

- Fixes type safety issue and aligns with Phase 2 type improvements

## Implementation Steps

### Step 1: Fix Save Button Disabled Condition

**File:** `components/staff/staff-form.tsx`

- Remove `(mode === "edit" && !isDirty)` from disabled condition
- Keep only `isFormLoading` check
- This allows saving in edit mode even if form appears unchanged

### Step 2: Optimize Email Fetch Logic

**File:** `components/staff/staff-form.tsx`

- Add `email` check to useEffect condition: `if (mode === "edit" && initialData?.id && !email)`
- Update `setValue` call to include `shouldDirty: true`
- Add `email` to dependency array
- This prevents unnecessary refetches and ensures form is marked dirty

### Step 3: Change Validation Mode for Performance

**File:** `lib/hooks/use-staff-form.ts`

- Change `mode: "onChange"` to `mode: "onBlur"`
- Update comment to reflect performance improvement
- This reduces validation overhead on every keystroke

### Step 4: Improve Form Initialization

**File:** `lib/hooks/use-staff-form.ts`

- Update default email value: `email: initialData?.email || ""`
- This uses email from initialData if available, reducing API calls

### Step 5: Fix Type Error

**File:** `app/(dashboard)/staff/[id]/edit/page.tsx`

- Change `catch (error: any)` to `catch (error: unknown)`
- This aligns with Phase 2 type safety improvements

### Step 6: Build Verification

- Run `npm run build` to verify:
- No TypeScript errors
- No compilation errors
- All changes compile successfully

## Testing Checklist

After implementation, verify:

- [ ] Save button works in create mode
- [ ] Save button works in edit mode (even without changes)
- [ ] Form validation still works correctly
- [ ] Email field populates correctly in edit mode
- [ ] No performance lag when typing in form fields
- [ ] Build passes without errors

## Risk Assessment

**Low Risk Changes:**

- Removing `!isDirty` check: Low risk, improves UX
- Changing validation mode: Low risk, standard practice
- Type error fix: Low risk, improves type safety

**Medium Risk Changes:**

- Email fetch optimization: Medium risk, need to ensure email still loads correctly
- Form initialization: Medium risk, need to verify email is available in initialData

## Rollback Plan

If issues occur:

1. Revert validation mode back to `"onChange"` if validation feels too delayed
2. Add back `!isDirty` check if unintended saves occur
3. Revert email fetch optimization if email doesn't load

## Expected Outcomes

- Save button works in both create and edit modes
- Form validation performance improved (no lag on typing)
- Email loads correctly without blocking form
- Type safety improved
- Build passes successfully