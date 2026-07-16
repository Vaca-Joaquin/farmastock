-- AUDIT_LEGACY_INVENTORY.sql
-- List medicamentos that have no admin_id (legacy shared inventory)
-- Run this first to inspect which records are unassigned

SELECT id, nombre, cantidad, fecha_vencimiento, proveedor
FROM public.medicamentos
WHERE admin_id IS NULL
  AND eliminado = false
ORDER BY nombre;

-- Count how many legacy records exist
SELECT COUNT(*) AS legacy_medicamentos_count
FROM public.medicamentos
WHERE admin_id IS NULL
  AND eliminado = false;

-- Show distribution of medicamentos per admin (assigned)
SELECT admin_id, COUNT(*) AS count
FROM public.medicamentos
WHERE admin_id IS NOT NULL
  AND eliminado = false
GROUP BY admin_id
ORDER BY count DESC;

-- Profiles sanity checks
SELECT id, email, rol, created_by, admin_id
FROM public.profiles
WHERE rol = 'vendedor' AND (created_by IS NULL OR coalesce(created_by::text, '') = '')
ORDER BY email;

SELECT id, email, rol, created_by, admin_id
FROM public.profiles
WHERE rol = 'admin' AND (admin_id IS NULL OR admin_id != id)
ORDER BY email;
