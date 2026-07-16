-- ============================================================================
-- 01_MIGRATION_PROFILES.sql
-- Fase 1: Limpiar y estandarizar tabla profiles
-- ============================================================================
-- EJECUTAR PRIMERO
-- Transacción segura: puedes hacer ROLLBACK si algo falla
-- ============================================================================

BEGIN;

-- ============================================================================
-- PASO 1: Asegurar que cada ADMIN tenga admin_id = su propio id
-- ============================================================================
UPDATE profiles
SET admin_id = id
WHERE rol = 'admin' AND admin_id IS NULL;

COMMIT;

-- ============================================================================
-- Auditoría: Verificar que todos los ADMINs tienen admin_id = id
-- ============================================================================
SELECT 
  id,
  email,
  rol,
  admin_id,
  CASE WHEN admin_id = id THEN '✓ OK' ELSE '❌ ERROR' END as check_admin
FROM profiles
WHERE rol = 'admin'
ORDER BY email;

-- ============================================================================
-- PASO 2: Limpiar VENDEDORES - Asegurar que admin_id = created_by
-- ============================================================================

BEGIN;

UPDATE profiles
SET admin_id = created_by
WHERE rol = 'vendedor' AND created_by IS NOT NULL AND admin_id IS NULL;

-- PASO 2B: Para vendedores huérfanos sin created_by
-- REVISAR MANUALMENTE - estos datos son problemáticos
-- Opción 1: Asignar al primer admin disponible
-- Opción 2: Eliminar el registro (más seguro)

-- Para AUDITAR primero:
SELECT 
  id,
  email,
  rol,
  created_by,
  admin_id
FROM profiles
WHERE rol = 'vendedor' 
  AND (admin_id IS NULL OR created_by IS NULL)
ORDER BY email;

-- Si necesitas arreglarlos: (CUIDADO - ejecutar después de revisar)
-- UPDATE profiles
-- SET admin_id = (SELECT id FROM profiles WHERE rol='admin' LIMIT 1),
--     created_by = (SELECT id FROM profiles WHERE rol='admin' LIMIT 1)
-- WHERE rol = 'vendedor' AND (admin_id IS NULL OR created_by IS NULL);

COMMIT;

-- ============================================================================
-- Auditoría: Verificar que todos los VENDEDORES tienen admin_id correcto
-- ============================================================================
SELECT 
  v.id,
  v.email,
  v.rol,
  v.created_by,
  v.admin_id,
  a.email as admin_email,
  CASE 
    WHEN v.admin_id = a.id THEN '✓ OK'
    ELSE '❌ ERROR'
  END as check_vendedor
FROM profiles v
LEFT JOIN profiles a ON v.admin_id = a.id
WHERE v.rol = 'vendedor'
ORDER BY v.email;

-- ============================================================================
-- PASO 3: Validar integridad de datos
-- ============================================================================

-- Todos los profiles tienen admin_id?
SELECT COUNT(*) as total_profiles,
       COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as profiles_sin_admin_id
FROM profiles;

-- Todos los admin_id hacen referencia a profiles existentes?
SELECT COUNT(*) as invalid_admin_id
FROM profiles
WHERE admin_id NOT IN (SELECT id FROM profiles);

-- ============================================================================
-- PASO 4: Hacer admin_id NOT NULL (después de auditoría exitosa)
-- ============================================================================
-- SOLO después de verificar que la auditoría anterior retorna 0 filas

BEGIN;

ALTER TABLE profiles 
ALTER COLUMN admin_id SET NOT NULL;

-- Agregar constraint de foreign key si no existe
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT constraint_name 
    FROM information_schema.table_constraints 
    WHERE table_name = 'profiles' 
    AND constraint_name = 'fk_profiles_admin_id'
  ) THEN
    ALTER TABLE profiles
    ADD CONSTRAINT fk_profiles_admin_id
    FOREIGN KEY (admin_id) REFERENCES profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

COMMIT;

-- ============================================================================
-- PASO 5: Crear índices para mejor performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_admin_id ON profiles(admin_id);
CREATE INDEX IF NOT EXISTS idx_profiles_rol ON profiles(rol);
CREATE INDEX IF NOT EXISTS idx_profiles_created_by ON profiles(created_by);

-- ============================================================================
-- Auditoría Final: Estado de profiles
-- ============================================================================

SELECT 
  COUNT(*) as total_profiles,
  COUNT(CASE WHEN rol = 'admin' THEN 1 END) as admins,
  COUNT(CASE WHEN rol = 'vendedor' THEN 1 END) as vendedores,
  COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as sin_admin_id
FROM profiles;

SELECT 'Profiles migration complete!' as status;
