-- ========== FIX INVENTORY ISOLATION ISSUE ==========
-- This script fixes the problem where inventories from different admins were mixed

-- 1. For admins: ensure their admin_id points to themselves
UPDATE public.profiles
SET admin_id = id
WHERE rol = 'admin' AND (admin_id IS NULL OR admin_id != id);

-- 2. For vendors: they should NOT have admin_id set (it's derived from created_by)
UPDATE public.profiles
SET admin_id = NULL
WHERE rol = 'vendedor' AND admin_id IS NOT NULL;

-- 3. Ensure all medicines have an admin_id set
-- For medicines without admin_id, assign them to the first admin (or handle as needed)
-- WARNING: This is a temporary fix. Review the output before applying.
-- Ideally, each medicine should belong to the admin who created it.

-- Option A: If you know which medicines belong to which admin, UPDATE accordingly
-- Example: 
-- UPDATE public.medicamentos SET admin_id = 'admin-uuid-here' 
-- WHERE admin_id IS NULL AND nombre = 'specific-medicine';

-- Option B: Assign all orphaned medicines to a specific admin (change the UUID)
-- Uncomment the line below and replace 'admin-uuid' with actual admin ID:
-- UPDATE public.medicamentos 
-- SET admin_id = 'your-admin-uuid-here' 
-- WHERE admin_id IS NULL;

-- Option C: Delete all orphaned medicines (if they're test data)
-- Uncomment if needed:
-- DELETE FROM public.medicamentos WHERE admin_id IS NULL;

-- 4. Verify the results
SELECT 
  'Medicines without admin_id' as check_type,
  COUNT(*) as count
FROM public.medicamentos 
WHERE admin_id IS NULL AND eliminado = false;

SELECT 
  'Admins with correct admin_id' as check_type,
  COUNT(*) as count
FROM public.profiles 
WHERE rol = 'admin' AND admin_id = id;

SELECT 
  'Vendors assigned to admins' as check_type,
  COUNT(*) as count
FROM public.profiles 
WHERE rol = 'vendedor' AND created_by IS NOT NULL;

-- 5. Show medicine distribution by admin
SELECT 
  admin_id,
  (SELECT email FROM public.profiles p WHERE p.id = m.admin_id) as admin_email,
  COUNT(*) as medicine_count
FROM public.medicamentos m
WHERE eliminado = false AND admin_id IS NOT NULL
GROUP BY admin_id
ORDER BY admin_email;
