-- ========== MIGRATION: Assign admin_id to existing medicamentos ==========
-- THIS SCRIPT HANDLES MEDICAMENTOS CREATED BEFORE ADMIN_ID SUPPORT

-- STRATEGY: Option A (RECOMMENDED)
-- Keep existing medicamentos with admin_id = NULL (visible to all users)
-- This ensures backward compatibility: existing shared inventory remains shared
-- New medicamentos added going forward WILL have admin_id set (segregated by admin)

-- WHY Option A?
-- 1. Backward compatible - existing data is not disrupted
-- 2. Simple - no data migration needed
-- 3. Safe - no risk of accidentally assigning to wrong admin
-- 4. Flexible - can always migrate specific items later if needed

-- Alternative (NOT chosen): Option B would assign all existing to first admin
-- UPDATE public.medicamentos
-- SET admin_id = (SELECT id FROM auth.users WHERE id IN (SELECT id FROM profiles WHERE rol='admin') LIMIT 1)
-- WHERE admin_id IS NULL AND eliminado != true;

-- VERIFICATION QUERY:
-- Run this to see how many medicamentos are "shared" (no admin assigned yet)
SELECT COUNT(*) as "medicamentos_sin_admin_id_shared_inventory"
FROM public.medicamentos
WHERE admin_id IS NULL;

-- RLS policies will treat admin_id = NULL as "visible to all authenticated users"
-- This is defined in NEW_RLS_POLICIES_ADMIN_INVENTORY.sql
