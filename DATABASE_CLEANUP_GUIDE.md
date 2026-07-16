# 🗄️ Database Cleanup Guide - Inventory Isolation Fix

## Overview
The code is now fixed and will properly isolate inventories. But the database needs cleanup to make it work completely. Follow these steps in order.

---

## ✅ Step 1: Fix Admin Profiles

Execute this in **Supabase SQL Editor**:

```sql
-- 1. Set all admins' admin_id to their own ID
UPDATE public.profiles
SET admin_id = id
WHERE rol = 'admin' AND (admin_id IS NULL OR admin_id != id);

-- 2. Clear admin_id for vendors (they get it from created_by)
UPDATE public.profiles
SET admin_id = NULL
WHERE rol = 'vendedor' AND admin_id IS NOT NULL;

-- 3. Verify results
SELECT 
  COUNT(*) as admin_count,
  COUNT(CASE WHEN admin_id = id THEN 1 END) as correct_admin_id
FROM public.profiles 
WHERE rol = 'admin';

SELECT 
  COUNT(*) as vendor_count,
  COUNT(CASE WHEN created_by IS NOT NULL THEN 1 END) as linked_to_admin
FROM public.profiles 
WHERE rol = 'vendedor';
```

**Expected results:**
- All admins should have `admin_id = their own ID`
- All vendors should have `created_by` set (or `NULL` if not created by an admin yet)

---

## 📋 Step 2: Identify Orphaned Medicines

Run this query to find medicines without an owner:

```sql
-- Find all medicines without admin_id
SELECT 
  id,
  nombre,
  user_id,
  admin_id,
  created_at
FROM public.medicamentos
WHERE admin_id IS NULL AND eliminado = false
ORDER BY created_at DESC;
```

This will show you:
- Medicine ID
- Medicine name
- Who created it (user_id)
- When it was created

**For each orphaned medicine, decide:**
1. Who should own it? (which admin)
2. Is it test data? (delete if yes)
3. Belongs to a specific user? (find that user's admin)

---

## 🔧 Step 3: Assign Orphaned Medicines

### Option A: Bulk Assign by Creator

If you know which user created orphaned medicines, match them to their admin:

```sql
-- Example: Find the admin ID for a vendor/user
SELECT id, email, rol, created_by 
FROM public.profiles 
WHERE email = 'vendor@example.com';

-- Then assign their medicines to the admin who created them
UPDATE public.medicamentos
SET admin_id = (
  SELECT created_by FROM public.profiles 
  WHERE id = medicamentos.user_id
)
WHERE admin_id IS NULL 
  AND user_id IN (
    SELECT id FROM public.profiles 
    WHERE rol = 'vendedor' AND created_by IS NOT NULL
  );
```

### Option B: Manual Assignment

For each orphaned medicine:

```sql
-- Replace 'med-uuid' and 'admin-uuid' with real IDs
UPDATE public.medicamentos
SET admin_id = 'admin-uuid-here'
WHERE id = 'med-uuid-here' AND admin_id IS NULL;
```

### Option C: Delete Test Data

If they're test medicines:

```sql
DELETE FROM public.medicamentos 
WHERE admin_id IS NULL AND eliminado = false;
```

---

## ✨ Step 4: Verify Everything

Run these checks:

```sql
-- 1. Check all medicines have an admin_id
SELECT 
  COUNT(*) as total_active_medicines,
  COUNT(CASE WHEN admin_id IS NOT NULL THEN 1 END) as with_admin_id,
  COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as without_admin_id
FROM public.medicamentos
WHERE eliminado = false;

-- 2. Show medicine distribution by admin
SELECT 
  admin_id,
  (SELECT email FROM public.profiles p WHERE p.id = m.admin_id LIMIT 1) as admin_email,
  COUNT(*) as medicine_count
FROM public.medicamentos m
WHERE eliminado = false AND admin_id IS NOT NULL
GROUP BY admin_id
ORDER BY admin_email;

-- 3. Show vendors and their admin relationship
SELECT 
  v.id as vendor_id,
  v.email as vendor_email,
  v.created_by as admin_id,
  (SELECT email FROM public.profiles p WHERE p.id = v.created_by LIMIT 1) as admin_email
FROM public.profiles v
WHERE v.rol = 'vendedor'
ORDER BY admin_email, vendor_email;
```

**Expected state:**
- ✅ All active medicines have an `admin_id` set
- ✅ All admins show in "medicine distribution by admin"
- ✅ All vendors have a `created_by` linking to an admin

---

## 🧪 Step 5: Test in Application

After database cleanup:

1. **Clear browser cache**
   - Open DevTools → Application → Storage → Clear
   
2. **Test as Admin A**
   - Login as Admin A
   - Check Network tab → See medicines with Admin A's `admin_id`
   - Check Console → No errors
   - Verify only Admin A's medicines load

3. **Test as Admin B**
   - Logout and login as Admin B
   - Check Network tab → See medicines with Admin B's `admin_id`
   - Check Console → No errors
   - Verify only Admin B's medicines load

4. **Test as Vendor**
   - Logout and login as a Vendor
   - Navigate to inventory → See their admin's medicines
   - Navigate to movements → See only their admin's movements
   - Verify NO cross-contamination

5. **Test edge cases**
   - Vendor tries to directly query another admin's medicines (should fail via RLS)
   - Admin A tries to view Admin B's movements (should show nothing via RLS)

---

## 🚨 Troubleshooting

### Problem: Still seeing mixed medicines
**Solution:** 
- [ ] Check browser cache is cleared
- [ ] Verify database cleanup queries ran
- [ ] Check RLS policies are enabled in Supabase
- [ ] Inspect network requests → Look for `admin_id` filters

### Problem: Medicines disappeared
**Solution:**
- [ ] They were assigned to the wrong admin
- [ ] Check with: `SELECT * FROM public.medicamentos WHERE id = 'med-uuid';`
- [ ] Reassign with: `UPDATE public.medicamentos SET admin_id = 'correct-admin-uuid' WHERE id = '...';`

### Problem: Vendors can't see medicines
**Solution:**
- [ ] Check vendor's `created_by` is set: `SELECT created_by FROM public.profiles WHERE email = 'vendor@example.com';`
- [ ] Check medicines' `admin_id` matches vendor's `created_by`
- [ ] If not, reassign medicines with the UPDATE query above

---

## 📌 Quick Reference

| Step | Command | File | Status |
|------|---------|------|--------|
| 1 | Run FIX_INVENTORY_ISOLATION.sql | Supabase | ⏳ Manual |
| 2 | Identify orphans | IDENTIFY_ADMIN_OWNERSHIP.sql | ⏳ Manual |
| 3 | Assign medicines to admins | Custom SQL | ⏳ Manual |
| 4 | Verify with checks | Above queries | ⏳ Manual |
| 5 | Browser testing | Browser DevTools | ⏳ Manual |

---

**Status**: ✅ Code is ready. Database cleanup is your next task.

**Need help?** Check the Network tab in browser DevTools to see what's being queried.
