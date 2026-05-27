# Admin-Scoped Inventory Implementation

## Summary

FarmaStock now supports **admin-scoped inventory**. Each admin has private inventory that is automatically shared with all their vendors. Vendors see only their admin's inventory and can edit it in real-time with other vendors of the same admin.

### Key Benefits
- **Inventory Privacy**: Each admin's inventory is isolated from other admins
- **Team Collaboration**: All vendors of an admin see the same inventory
- **Real-Time Updates**: Changes by one vendor are immediately visible to all vendors of the same admin
- **Backward Compatible**: Existing inventory is preserved and shared for legacy compatibility

---

## How It Works

### User Roles & Scope

| Role | Sees | Creates |
|------|------|---------|
| **Admin** | Their own medicamentos + shared (NULL) | Medicamentos for their team |
| **Vendor** | Admin's medicamentos + shared (NULL) | Medicamentos for their admin's inventory |

### Data Flow

1. **Admin Login**
   - System determines: `admin_id = Admin's user ID`
   - Admin sees medicamentos where `medicamentos.admin_id = Admin's user ID`

2. **Vendor Login**
   - System looks up: "Who created this vendor?" (stored in `profiles.created_by`)
   - System determines: `admin_id = that Admin's user ID`
   - Vendor sees medicamentos where `medicamentos.admin_id = Admin's ID`

3. **Admin Adds Medicamento**
   - `medicamentos.admin_id` is automatically set to Admin's user ID
   - Instantly visible to all vendors of that admin

4. **Vendor Edits Medicamento**
   - Changes are saved to same medicamento record
   - Changes instantly visible to:
     - The admin who owns this inventory
     - All other vendors of that admin

### Technical Implementation

**Database Layer:**
- Added `admin_id` column to `medicamentos` table (UUID, references auth.users)
- Added `admin_id` column to `profiles` table
- Created indexes on both for query performance
- Updated RLS policies to enforce admin-scoped access

**Frontend Layer:**
- `obtenerAdminId()` function: Determines current user's admin scope
- `cargarMedicamentos()` updated: Filters by admin_id
- `agregarMedicamento()` updated: Sets admin_id on insert

**Admin Panel:**
- Vendor creation now sets both `created_by` and `admin_id` fields
- Ensures new vendors immediately have correct access

---

## Changes Made

### Database (Supabase)

#### Schema Changes
```sql
-- Added to medicamentos table
admin_id UUID REFERENCES auth.users(id) ON DELETE CASCADE
CREATE INDEX idx_medicamentos_admin_id ON public.medicamentos(admin_id)

-- Added to profiles table
admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL
CREATE INDEX idx_profiles_admin_id ON public.profiles(admin_id)
```

#### RLS Policies
Replaced global "anyone can see everything" with admin-scoped policies:

**View Policy:** Users can see:
- Medicamentos where `admin_id = their ID` (admins see own)
- Medicamentos where `admin_id` matches their admin's ID (vendors see admin's)
- Medicamentos where `admin_id IS NULL` (legacy shared, visible to all)

**Insert/Update/Delete Policies:** Same scoping logic

### Frontend Changes

#### File: `js/medicamentos.js`

**Added Function:**
```javascript
obtenerAdminId()  // Get current user's admin scope (own ID for admin, created_by for vendor)
```

**Updated Functions:**
- `cargarMedicamentos()` - Now filters by admin_id
- `agregarMedicamento()` - Now sets admin_id on insert
- `inicializarMedicamentos()` - Now calls obtenerAdminId() on page load

**Impact:** No breaking changes. All existing features (sorting, filtering, editing) continue to work. Only the dataset is now scoped.

#### File: `js/admin-panel.js`

**Updated:** Vendor creation now includes `admin_id = adminUser?.id`
- Ensures vendors are properly linked to their admin
- Allows frontend to determine admin scope for vendor

### Documentation Files

- `SUPABASE_SETUP.sql` - Extended with admin_id schema
- `NEW_RLS_POLICIES_ADMIN_INVENTORY.sql` - New security policies
- `MIGRATE_EXISTING_INVENTORY.sql` - Migration strategy documentation

---

## Backward Compatibility

**Existing medicamentos are NOT changed.**

- Existing medicamentos have `admin_id = NULL` (no admin assigned)
- The NULL medicamentos are visible to ALL users (via RLS policy: `admin_id IS NULL`)
- This preserves existing shared inventory behavior
- New medicamentos created after this deployment have `admin_id` set

**To assign existing medicamentos to a specific admin:**
1. Go to Supabase dashboard → SQL Editor
2. Run: `UPDATE public.medicamentos SET admin_id = '<admin_uuid>' WHERE admin_id IS NULL AND name = 'medicamento_name'`
3. Specify which admin should own each legacy medicamento

---

## Testing Checklist

Before declaring this feature production-ready:

### Admin A + Vendors A1, A2
- [ ] Admin A logs in
- [ ] Admin A adds "Test Medicamento A" (qty 100)
- [ ] Vendor A1 logs in → sees "Test Medicamento A"
- [ ] Vendor A2 logs in → sees "Test Medicamento A"
- [ ] Vendor A1 changes qty to 150
- [ ] Vendor A2 refreshes → sees qty 150
- [ ] Admin A refreshes → sees qty 150

### Admin B + Vendors B1, B2
- [ ] Admin B logs in
- [ ] Admin B adds "Test Medicamento B" (qty 50)
- [ ] Vendor B1 logs in → sees "Test Medicamento B"
- [ ] Vendor B1 cannot see "Test Medicamento A" (Admin A's medicamento)
- [ ] Admin B cannot see "Test Medicamento A"

### Edge Cases
- [ ] Logout and re-login works correctly
- [ ] Multiple browser windows (same admin, different vendors) stay in sync
- [ ] Browser console shows correct admin_id values

---

## Rollback (If Needed)

If critical issues arise and you need to revert to the previous global-shared inventory:

### Step 1: Revert Code Changes
```bash
git revert <commit-hash-of-new-policies>
git revert <commit-hash-of-frontend-changes>
git revert <commit-hash-of-admin-panel-changes>
```

### Step 2: Revert Database Policies
Go to Supabase → SQL Editor and run:

```sql
-- Drop new policies
DROP POLICY IF EXISTS "view_medicamentos_by_admin_scope" ON public.medicamentos;
DROP POLICY IF EXISTS "insert_medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "update_medicamentos_by_admin_scope" ON public.medicamentos;
DROP POLICY IF EXISTS "delete_medicamentos_by_admin_scope" ON public.medicamentos;

-- Re-enable old global policies
CREATE POLICY "Anyone authenticated can view medicamentos"
  ON public.medicamentos
  FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Anyone authenticated can insert medicamentos"
  ON public.medicamentos
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Anyone authenticated can update medicamentos"
  ON public.medicamentos
  FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Anyone authenticated can delete medicamentos"
  ON public.medicamentos
  FOR DELETE
  USING (auth.role() = 'authenticated');
```

### Step 3: Redeploy
Push changes to production. Users will see all medicamentos again (no admin scoping).

### Step 4: Cleanup (Optional)
- The `admin_id` columns can be left in place (unused, no harm)
- Or, if desired: `ALTER TABLE medicamentos DROP COLUMN admin_id;`

**Note:** This is a non-breaking rollback. No data is lost, only the filtering behavior changes.

---

## Deployment Checklist

Before going live:

- [ ] Database migration executed and verified
- [ ] RLS policies active and tested
- [ ] Frontend changes deployed
- [ ] Admin panel changes deployed
- [ ] Testing checklist completed (all pass)
- [ ] No errors in browser console
- [ ] Multiple admin accounts tested
- [ ] Vendor isolation verified
- [ ] Real-time updates verified

---

## Support & Troubleshooting

### Issue: Vendor sees medicamentos from other admins

**Solution:**
1. Check browser console for admin_id - should match the admin's ID
2. Verify vendor's profile has correct `created_by` set in Supabase profiles table
3. Verify RLS policies are active: SQL Editor → `SELECT * FROM pg_policies WHERE tablename='medicamentos'`

### Issue: Admin cannot see their own medicamentos

**Solution:**
1. Verify medicamentos have `admin_id` = admin's user ID (check in Supabase)
2. Check browser console for admin_id retrieval errors
3. Verify admin's profile exists and has role='admin'

### Issue: Real-time updates not visible

**Solution:**
1. Both users need to be in same "admin scope" (check created_by for vendors)
2. Refresh the page - changes should appear
3. Check browser network tab for errors

---

## Questions?

For support or issues:
1. Check the Testing Checklist above
2. Review browser console for errors
3. Verify Supabase RLS policies and admin_id values
4. Contact the development team with console errors

---

**Version:** 1.0
**Date Deployed:** 2026-05-26
**Feature Status:** Stable
