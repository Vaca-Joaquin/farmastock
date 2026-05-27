# End-to-End Testing Checklist - Admin-Scoped Inventory System

## Testing Environment Setup

### Prerequisites
- Two separate browsers or incognito windows
- Supabase project deployed with latest RLS policies
- Edge Function `create-vendor` deployed
- Test accounts ready (or will create during testing)

### Test Accounts to Create/Use

```
Admin A:           admin-a@test.com (password: TestPass123)
├── Vendor A1:     vendor-a1@test.com (password: TestPass123)
└── Vendor A2:     vendor-a2@test.com (password: TestPass123)

Admin B:           admin-b@test.com (password: TestPass123)
├── Vendor B1:     vendor-b1@test.com (password: TestPass123)
└── Vendor B2:     vendor-b2@test.com (password: TestPass123)
```

---

## Test Phase 1: Account Creation

### Step 1.1: Create Admin A Account
- [ ] Go to login page
- [ ] Click "Crear cuenta" or signup link
- [ ] Enter: admin-a@test.com / TestPass123
- [ ] Verify account created and logged in
- [ ] Note the UUID shown in browser console (this is Admin A's ID)

### Step 1.2: Create Vendor Accounts via Admin A Panel
- [ ] Still logged in as admin-a@test.com
- [ ] Click admin panel icon (👥)
- [ ] Tab: "Crear Vendedor"
- [ ] Create vendor-a1@test.com / TestPass123
  - [ ] Form shows success message
  - [ ] Vendor appears in "Gestionar Vendedores" tab
  - [ ] Vendor status is "activo"
- [ ] Create vendor-a2@test.com / TestPass123
  - [ ] Verify it appears in list
  - [ ] Both vendors visible in Admin A's vendor list

### Step 1.3: Create Admin B Account (Browser 2)
- [ ] Open incognito/separate browser (Browser 2)
- [ ] Repeat admin account creation for admin-b@test.com / TestPass123
- [ ] Note the UUID for Admin B (different from Admin A)
- [ ] Verify logged in as Admin B

### Step 1.4: Create Vendor Accounts via Admin B Panel
- [ ] While logged in as admin-b@test.com (Browser 2)
- [ ] Go to admin panel (👥)
- [ ] Create vendor-b1@test.com / TestPass123
  - [ ] Verify created successfully
  - [ ] Verify appears in vendor list
- [ ] Create vendor-b2@test.com / TestPass123
  - [ ] Verify created successfully

---

## Test Phase 2: Inventory Isolation - Admin A

### Step 2.1: Add Inventory as Admin A
- [ ] Browser 1: Still logged in as admin-a@test.com
- [ ] Go to main inventory page (medicamentos)
- [ ] Open browser console (F12) and look for log line: "Admin ID actual: [UUID]"
  - [ ] Note: Should match Admin A's UUID
  - [ ] This confirms admin_id filtering is active
- [ ] Add medicamento:
  - [ ] Name: "Amoxicilina 500mg"
  - [ ] Drug: "Amoxicilina"
  - [ ] Quantity: 100
  - [ ] Expiration: Select a future month
  - [ ] Provider: "Laboratorio X"
  - [ ] Click "Agregar"
  - [ ] Verify success message shown
  - [ ] Verify medicamento appears in inventory list
  - [ ] Browser console should show successful operation

### Step 2.2: Verify Admin A Inventory Isolated
- [ ] Inventory list shows only 1 item (Amoxicilina 500mg)
- [ ] Quantity displays as 100
- [ ] No other medicamentos visible (list should only have items from Admin A)

### Step 2.3: Check Admin B Cannot See Admin A's Inventory
- [ ] Browser 2: Check Admin B's inventory page
- [ ] Refresh the page
- [ ] Verify "Amoxicilina 500mg" is NOT visible
- [ ] List should be empty (no medicamentos from Admin A visible)
- [ ] Browser console shows different Admin ID for Admin B

---

## Test Phase 3: Vendor Access to Admin A Inventory

### Step 3.1: Vendor A1 Sees Admin A's Inventory
- [ ] Browser 3 (new incognito): Login as vendor-a1@test.com / TestPass123
- [ ] Go to inventory page
- [ ] Browser console shows Admin ID (should match Admin A, not vendor-a1's own ID)
- [ ] Verify "Amoxicilina 500mg" is visible
- [ ] Verify quantity is 100
- [ ] Check that vendor sees same inventory as their admin

### Step 3.2: Vendor A2 Sees Admin A's Inventory  
- [ ] Browser 4 (new incognito): Login as vendor-a2@test.com / TestPass123
- [ ] Go to inventory page
- [ ] Verify "Amoxicilina 500mg" is visible
- [ ] Verify quantity is 100
- [ ] Verify Admin ID in console matches Admin A

### Step 3.3: Verify Vendor A1 Cannot See Admin B's Future Inventory
- [ ] Browser 3: Still logged in as vendor-a1@test.com
- [ ] Inventory list shows only Admin A's medicamentos
- [ ] Any medicamentos from Admin B should NOT be visible

---

## Test Phase 4: Admin B Inventory Isolation

### Step 4.1: Add Inventory as Admin B
- [ ] Browser 2: Still logged in as admin-b@test.com
- [ ] Go to inventory page
- [ ] Check console for Admin B's ID
- [ ] Add medicamento:
  - [ ] Name: "Penicilina 1000mg"
  - [ ] Drug: "Penicilina"
  - [ ] Quantity: 50
  - [ ] Expiration: Select a future month
  - [ ] Provider: "Laboratorio Y"
  - [ ] Click "Agregar"
  - [ ] Verify success message
  - [ ] Verify medicamento appears in list

### Step 4.2: Verify Admin B Inventory Isolated
- [ ] Inventory list shows only 1 item (Penicilina 1000mg)
- [ ] Quantity displays as 50
- [ ] "Amoxicilina 500mg" is NOT visible (Admin A's medicamento)

### Step 4.3: Verify Admin A Cannot See Admin B's Inventory
- [ ] Browser 1: Still logged in as admin-a@test.com
- [ ] Refresh inventory page
- [ ] Verify "Penicilina 1000mg" is NOT visible
- [ ] Verify "Amoxicilina 500mg" is still there (quantity still 100)
- [ ] No cross-admin visibility confirmed

---

## Test Phase 5: Real-Time Updates Between Vendors

### Step 5.1: Update Inventory as Vendor A1
- [ ] Browser 3: Logged in as vendor-a1@test.com
- [ ] Find "Amoxicilina 500mg" in inventory
- [ ] Click the "+" button to increase quantity
  - [ ] Multiple times to get from 100 to 150 (increase by 50)
  - [ ] Each click triggers update
  - [ ] Verify quantity updates in table
- [ ] Observe quantity changing from 100 → 150

### Step 5.2: Verify Update Visible to Vendor A2
- [ ] Browser 4: Logged in as vendor-a2@test.com
- [ ] Refresh inventory page
- [ ] Find "Amoxicilina 500mg"
- [ ] Verify quantity now shows 150 (updated by vendor-a1)
- [ ] This confirms cross-vendor updates work within same admin

### Step 5.3: Verify Update Visible to Admin A
- [ ] Browser 1: Logged in as admin-a@test.com
- [ ] Refresh inventory page
- [ ] Find "Amoxicilina 500mg"
- [ ] Verify quantity now shows 150
- [ ] This confirms admin sees vendor updates

### Step 5.4: Verify Update NOT Visible to Admin B or Their Vendors
- [ ] Browser 2: Logged in as admin-b@test.com
- [ ] Check inventory - "Penicilina 1000mg" should still show 50
- [ ] "Amoxicilina 500mg" should NOT be visible at all
- [ ] No cross-admin data leakage

---

## Test Phase 6: Advanced Isolation Scenarios

### Step 6.1: Test Vendor B1 Cannot Access Admin A Inventory
- [ ] Browser 5 (new incognito): Login as vendor-b1@test.com / TestPass123
- [ ] Go to inventory page
- [ ] Verify "Amoxicilina 500mg" is NOT visible (belongs to Admin A)
- [ ] Verify "Penicilina 1000mg" IS visible (belongs to their admin)
- [ ] Console shows correct admin_id for Admin B

### Step 6.2: Test Vendor B2 Sees Admin B's Inventory
- [ ] Browser 6 (new incognito): Login as vendor-b2@test.com / TestPass123
- [ ] Go to inventory page
- [ ] Verify "Penicilina 1000mg" is visible
- [ ] Verify "Amoxicilina 500mg" is NOT visible
- [ ] Verify can see edits made by vendor-b1

### Step 6.3: Test Edit/Delete Permissions
- [ ] Browser 3 (vendor-a1): Try to delete "Amoxicilina 500mg"
  - [ ] Should be allowed (same admin scope)
  - [ ] Perform soft-delete
  - [ ] Item should disappear from list
- [ ] Browser 1 (admin-a): Refresh inventory
  - [ ] Item should no longer appear
- [ ] Browser 2 (admin-b): Verify "Penicilina 1000mg" unchanged
  - [ ] Admin B's inventory not affected

---

## Test Phase 7: Console Verification

Throughout all tests, verify browser console output for debugging info:

### Console Checks
- [ ] Each user shows correct "Admin ID actual: [UUID]" on page load
- [ ] Admin IDs are different for different admins
- [ ] Vendors show their admin's ID (not their own)
- [ ] No SQL errors in console
- [ ] No RLS policy errors logged
- [ ] Network requests show filtered data

---

## Test Phase 8: Database Verification (Optional - CLI)

If you have Supabase CLI access, verify RLS policies are working:

```sql
-- Check policies are applied
SELECT tablename, policyname, qual, with_check 
FROM pg_policies 
WHERE tablename IN ('medicamentos', 'movimientos');

-- Verify medicamentos have correct admin_id
SELECT id, nombre, admin_id, cantidad 
FROM public.medicamentos 
WHERE eliminado != true;

-- Check profiles have correct admin_id
SELECT id, email, rol, created_by, admin_id 
FROM public.profiles;
```

---

## Test Results Summary

After completing all tests, fill in the results document:
- **Document Path:** `/c/farmastock/.claude/inventory-admin-migration.log`
- **Format:** Markdown checklist with test status (✓ or ✗)
- **Include:** Any failures or observations
- **Timestamp:** Test date and time

---

## Common Issues and Troubleshooting

### Issue: "Admin ID actual: null" in console
- [ ] User profile not found in database
- [ ] Solution: Check profiles table - user should exist with admin_id set

### Issue: Seeing other admin's medicamentos
- [ ] RLS policies not applied correctly
- [ ] Solution: Check that NEW_RLS_POLICIES_ADMIN_INVENTORY.sql was applied
- [ ] Run `supabase functions logs` to see policy errors

### Issue: Vendor cannot edit own admin's inventory
- [ ] Vendor profile's created_by field might be null
- [ ] Solution: Check profiles table, ensure created_by = admin's ID

### Issue: Changes not visible in real-time
- [ ] Page not refreshing
- [ ] Solution: Manually refresh page (F5) to verify data persisted

### Issue: "Permission denied" errors
- [ ] RLS policy rejecting the operation
- [ ] Check browser console for exact error
- [ ] Verify user's admin_id and medicamento's admin_id match

---

## Success Criteria

All tests pass when:
- ✓ Each admin has isolated inventory
- ✓ All vendors of same admin see identical inventory
- ✓ Changes by one vendor visible to all vendors of same admin
- ✓ No cross-admin visibility under any circumstances
- ✓ RLS policies enforce segregation without errors
- ✓ Frontend correctly filters by admin_id
- ✓ Console shows no policy violations
