# ✅ Inventory Isolation Fix - Deployment Checklist

## Pre-Deployment Checklist

### Code Changes
- [x] `medicamentos.js` - Query fixed (lines 258-264)
  - Changed from `.or()` to `.eq()` for admin_id
  - Added fallback for users without admin_id
  
- [x] `movements.js` - Queries fixed (lines 91-109, 144-154)
  - First query (medicines): Added admin_id filter
  - Second query (medicine names): Added admin_id filter
  
- [x] `permisos.js` - Vendor creation (lines 167-182)
  - Already sets `created_by` field correctly

### Code Review
- [x] No syntax errors in modified files
- [x] No `.or()` with admin_id in codebase
- [x] Both medicamentos.js and movements.js use `.eq()` properly
- [x] `obtenerAdminId()` function is called in movements.js

### Documentation Created
- [x] `INVENTORY_ISOLATION_COMPLETION_REPORT.md`
- [x] `DATABASE_CLEANUP_GUIDE.md`
- [x] `FINAL_STATUS.md`
- [x] `FIX_INVENTORY_ISOLATION.sql` (from previous work)
- [x] `IDENTIFY_ADMIN_OWNERSHIP.sql` (from previous work)

---

## Deployment Steps

### Step 1: Deploy Code (5-10 minutes)
- [ ] Merge code changes to main branch
  - [ ] medicamentos.js updates
  - [ ] movements.js updates
  - [ ] Verify permisos.js has created_by
  
- [ ] Deploy to staging environment
  
- [ ] Deploy to production

### Step 2: Database Cleanup (15-30 minutes)
- [ ] Open Supabase SQL Editor
  
- [ ] **Fix admin profiles** (Step 1 from DATABASE_CLEANUP_GUIDE.md):
  ```sql
  UPDATE public.profiles SET admin_id = id WHERE rol = 'admin' AND (admin_id IS NULL OR admin_id != id);
  UPDATE public.profiles SET admin_id = NULL WHERE rol = 'vendedor' AND admin_id IS NOT NULL;
  ```
  - [ ] Run verification queries
  - [ ] All admins have correct admin_id
  - [ ] All vendors have NULL admin_id
  
- [ ] **Identify orphaned medicines** (Step 2):
  ```sql
  SELECT * FROM public.medicamentos WHERE admin_id IS NULL AND eliminado = false;
  ```
  - [ ] Review results
  - [ ] Decide how to handle each orphaned medicine
  
- [ ] **Assign medicines to admins** (Step 3):
  - [ ] Choose assignment option (A, B, or C from guide)
  - [ ] Run appropriate UPDATE statements
  - [ ] Verify with: `SELECT COUNT(*) FROM public.medicamentos WHERE admin_id IS NULL AND eliminado = false;`
  - [ ] Result should be: **0**
  
- [ ] **Verify results** (Step 4):
  - [ ] Run all verification queries
  - [ ] Check medicine distribution by admin
  - [ ] Check vendor-to-admin relationships
  - [ ] All checks passed

### Step 3: Testing in Staging (20-30 minutes)

#### Browser Preparation
- [ ] Clear browser cache
  - DevTools → Application → Storage → Clear All
- [ ] Open incognito/private window for fresh session

#### Admin A Testing
- [ ] Login as Admin A
- [ ] Open DevTools → Network tab
- [ ] Open DevTools → Console
- [ ] Load inventory page
  - [ ] Verify no console errors
  - [ ] Verify network requests include `admin_id` filter
  - [ ] Verify ONLY Admin A's medicines display
- [ ] Add a test medicine
  - [ ] Verify medicine appears in list
  - [ ] Verify medicine has Admin A's admin_id (check in Network tab)
- [ ] View movements page
  - [ ] Verify ONLY Admin A's movements display
- [ ] Logout

#### Admin B Testing
- [ ] Login as Admin B
- [ ] Repeat all Admin A tests but for Admin B
  - [ ] Verify ONLY Admin B's medicines display
  - [ ] Verify medicine gets Admin B's admin_id
  - [ ] Verify ONLY Admin B's movements display
- [ ] Logout

#### Vendor Testing (under Admin A)
- [ ] Login as Vendor (created by Admin A)
- [ ] Open DevTools → Network tab
- [ ] Open DevTools → Console
- [ ] Load inventory page
  - [ ] Verify no console errors
  - [ ] Verify ONLY Admin A's medicines display
  - [ ] Vendor should NOT see Admin B's medicines
- [ ] View movements page
  - [ ] Verify ONLY Admin A's movements display
- [ ] Logout

#### Vendor Testing (under Admin B)
- [ ] Login as Vendor (created by Admin B)
- [ ] Load inventory page
  - [ ] Verify ONLY Admin B's medicines display
  - [ ] Vendor should NOT see Admin A's medicines
- [ ] View movements page
  - [ ] Verify ONLY Admin B's movements display
- [ ] Logout

#### Cross-Contamination Test (Optional but Recommended)
- [ ] Login as Admin A
- [ ] Open DevTools → Console
- [ ] Try to manually query Admin B's medicines:
  ```javascript
  await supabaseClient.from('medicamentos').select('*');
  ```
  - [ ] Should ONLY return Admin A's medicines (RLS blocks the rest)
- [ ] Logout

### Step 4: Production Readiness (5 minutes)

- [ ] All testing passed
- [ ] No console errors in any test
- [ ] No data corruption
- [ ] Confirm stakeholders are ready
- [ ] Create backup of database (if available)
- [ ] Schedule maintenance window (if needed)

---

## Rollback Plan

If something goes wrong:

### Option 1: Restore Previous Code (Fast)
```bash
# Revert code changes:
git revert <commit-hash>
# OR manually revert changes in:
# - medicamentos.js (lines 258-264)
# - movements.js (lines 91-109, 144-154)
```

### Option 2: Restore Database Backup
```sql
-- Don't delete medicines, just revert admin_id assignments
-- Ask your DBA or Supabase support for backup restoration
```

### Option 3: Manual Fix
```sql
-- Clear all admin_id from medicines (fallback to legacy behavior)
UPDATE public.medicamentos SET admin_id = NULL WHERE eliminado = false;

-- Clear admin_id from admins (fallback)
UPDATE public.profiles SET admin_id = NULL WHERE rol = 'admin';

-- This will make inventory visible to all admins again (temporarily)
-- But at least data won't be lost
```

---

## Success Criteria

✅ **All of these must be TRUE**

- [ ] Code deployed to production
- [ ] Database cleanup completed (0 orphaned medicines)
- [ ] Admin A sees ONLY Admin A's medicines
- [ ] Admin B sees ONLY Admin B's medicines
- [ ] Vendor A sees ONLY their admin's medicines
- [ ] Vendor B sees ONLY their admin's medicines
- [ ] Movements page shows correct isolation
- [ ] No console errors in any browser tab
- [ ] No RLS policy violations in Supabase logs
- [ ] Users confirm correct behavior

---

## Post-Deployment Monitoring

For the first 24-48 hours:

- [ ] Monitor Supabase logs for RLS policy violations
- [ ] Check browser console for errors (production monitoring)
- [ ] Get feedback from admins about inventory visibility
- [ ] Monitor database for any orphaned medicines appearing
- [ ] Check performance metrics (no degradation expected)
- [ ] Verify backups completed successfully

---

## Quick Reference

| Task | Time | Status |
|------|------|--------|
| Deploy code | 5-10 min | ⏳ Ready |
| Database cleanup | 15-30 min | ⏳ Ready |
| Staging tests | 20-30 min | ⏳ Ready |
| Readiness check | 5 min | ⏳ Ready |
| **Total** | **~1 hour** | ⏳ Ready |

---

## Emergency Contact

If issues arise:

1. **Check logs first**:
   - Supabase: Database → Logs
   - Browser: DevTools → Console
   - Network: DevTools → Network tab

2. **Review documentation**:
   - `DATABASE_CLEANUP_GUIDE.md` - Database issues
   - `INVENTORY_ISOLATION_COMPLETION_REPORT.md` - Code issues
   - `FINAL_STATUS.md` - General overview

3. **Rollback if needed**:
   - See Rollback Plan above
   - Restore from backup if available

---

**Last Updated**: 2026-05-26  
**Version**: 1.0  
**Status**: ✅ Ready for Deployment

---

## Sign-Off

When all steps are complete, confirm:

```
Deployment Date: ______________
Deployed by: ______________
Verified by: ______________
Notes: 

[ ] All checklists completed
[ ] All tests passed
[ ] No issues found
[ ] Ready for production use
```
