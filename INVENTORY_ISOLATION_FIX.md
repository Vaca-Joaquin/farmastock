# 🔧 Fix: Inventory Isolation Issue

## Problem
Multiple admins' inventories were mixed together and visible to all users. This happened because:

1. **Query logic issue** (FIXED): The JavaScript query was including medicines with `admin_id = NULL` along with the admin's own medicines
2. **Profile creation issue** (FIXED): When creating vendors, the `created_by` field wasn't being set, breaking the admin-vendor relationship
3. **Data migration needed**: Existing medicines may have `admin_id = NULL` and need to be assigned to their correct admin

## What Was Changed

### 1. `js/medicamentos.js` - Fixed Query Logic (Line 258-264)
**Before:**
```javascript
if (adminId) {
  query = query.or(`admin_id.eq.${adminId},admin_id.is.null`);
}
```
**After:**
```javascript
if (adminId) {
  query = query.eq('admin_id', adminId);
} else {
  query = query.eq('admin_id', 'null-admin-id-that-doesnt-exist');
}
```

✅ **Impact**: Each admin now sees ONLY their own inventory, not mixed with others

### 2. `js/permisos.js` - Fixed Vendor Creation (Line 168-182)
**Before:**
```javascript
const { error: profileError } = await supabaseClient
  .from('profiles')
  .insert([{
    id: user.id,
    email: email,
    rol: 'vendedor',
    // ... other fields ...
    estado: 'activo'
  }]);
```

**After:**
```javascript
const { data: { user: currentUser } } = await supabaseClient.auth.getUser();
const { error: profileError } = await supabaseClient
  .from('profiles')
  .insert([{
    id: user.id,
    email: email,
    rol: 'vendedor',
    // ... other fields ...
    estado: 'activo',
    created_by: currentUser?.id  // NOW SET!
  }]);
```

✅ **Impact**: New vendors are properly linked to the admin who created them

---

## What You Need To Do

### Step 1: Verify the Code Changes
Check that both files have been updated:
- `js/medicamentos.js` (line ~260)
- `js/permisos.js` (line ~180)

### Step 2: Access Supabase SQL Editor
1. Go to [supabase.com](https://supabase.com) and open your project
2. In the sidebar, click **SQL Editor**
3. Click **New Query**

### Step 3: Run the Data Cleanup Script
Copy the entire content of `FIX_INVENTORY_ISOLATION.sql` and paste it into the SQL Editor.

⚠️ **IMPORTANT**: Before running, read the script carefully:
- It will set `admin_id` for all admins (pointing to themselves)
- It will clear `admin_id` for vendors (they get it from `created_by`)
- It will show you how many medicines are orphaned (no `admin_id`)

### Step 4: Handle Orphaned Medicines (if any)
If the script shows medicines with `admin_id = NULL`:

**Option A: Assign to specific admin**
```sql
UPDATE public.medicamentos 
SET admin_id = 'your-admin-uuid-here' 
WHERE admin_id IS NULL;
```

**Option B: Delete orphaned medicines** (if they're test data)
```sql
DELETE FROM public.medicamentos WHERE admin_id IS NULL;
```

Get your admin's UUID from the verification query output.

### Step 5: Test the Fix
1. Clear your browser cache/localStorage
2. Log in as Admin A and verify they see ONLY their medicines
3. Log in as Admin B and verify they see ONLY their medicines
4. Log in as a vendor and verify they see their admin's medicines

---

## Verification Queries

Run these in Supabase SQL Editor to verify the fix:

```sql
-- Check if inventory is properly isolated
SELECT 
  p.email as user_email,
  p.rol,
  COUNT(m.id) as medicine_count
FROM public.profiles p
LEFT JOIN public.medicamentos m ON (
  (p.rol = 'admin' AND p.id = m.admin_id) OR
  (p.rol = 'vendedor' AND p.created_by = m.admin_id)
)
WHERE m.eliminado = false
GROUP BY p.id, p.email, p.rol
ORDER BY p.email;
```

Expected result: Each admin/vendor sees only their medicines, not mixed.

---

## If Issues Persist

### Symptom: Still seeing mixed inventories
- Verify the JavaScript changes were applied correctly
- Clear ALL browser cache and cookies
- Hard refresh the page (Ctrl+F5 or Cmd+Shift+R)
- Check browser console for any errors

### Symptom: Vendors can't see their admin's medicines
- Verify the vendor's `created_by` field is set to the admin's ID
- Run verification query above
- Check RLS policies are enabled on `medicamentos` table

### Symptom: Old data not cleaned up
- Run `SELECT COUNT(*) FROM public.medicamentos WHERE admin_id IS NULL;`
- If count > 0, use the script in Step 4 to assign them

---

## Technical Details

### How it works now:
1. **Admin A** logs in → `obtenerAdminId()` returns Admin A's UUID
2. Query: `medicamentos WHERE admin_id = Admin_A_UUID` ✅
3. Admin A sees ONLY their medicines

### Vendor isolation:
1. **Vendor X** (created by Admin A) logs in
2. `obtenerAdminId()` checks `created_by` field → returns Admin A's UUID
3. Query: `medicamentos WHERE admin_id = Admin_A_UUID` ✅
4. Vendor X sees ONLY Admin A's medicines

### RLS Policy (Supabase Layer)
The backend RLS policy already enforces this:
```sql
WHERE admin_id = auth.uid()  -- Admin sees own
  OR admin_id IN (SELECT created_by FROM profiles WHERE id = auth.uid() AND rol = 'vendedor')  -- Vendor sees their admin's
```
