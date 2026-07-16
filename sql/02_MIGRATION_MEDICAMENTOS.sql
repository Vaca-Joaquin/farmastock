-- ============================================================================
-- 02_MIGRATION_MEDICAMENTOS.sql
-- Fase 2: Migrar medicamentos a estar totalmente scoped por admin_id
-- ============================================================================
-- EJECUTAR SEGUNDO (después de 01_MIGRATION_PROFILES.sql)
-- Transacción segura: puedes hacer ROLLBACK si algo falla
-- ============================================================================

-- ============================================================================
-- AUDITORÍA PRE-MIGRACIÓN
-- ============================================================================

SELECT 
  COUNT(*) as total_medicamentos,
  COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as medicamentos_sin_admin_id,
  COUNT(DISTINCT admin_id) as admins_con_medicamentos
FROM medicamentos
WHERE eliminado = FALSE;

-- Medicamentos problemáticos (sin admin_id):
SELECT 
  id,
  nombre,
  droga,
  cantidad,
  proveedor,
  created_at
FROM medicamentos
WHERE admin_id IS NULL AND eliminado = FALSE
ORDER BY created_at DESC;

-- ============================================================================
-- PASO 1: Asignar medicamentos sin admin_id usando movimientos
-- ============================================================================
-- Si un medicamento no tiene admin_id, buscar el admin_id del movimiento más antiguo

BEGIN;

UPDATE medicamentos m
SET admin_id = (
  SELECT DISTINCT mov.admin_id 
  FROM movimientos mov
  WHERE mov.medicamento_id = m.id
  ORDER BY mov.created_at ASC
  LIMIT 1
)
WHERE m.admin_id IS NULL
  AND m.eliminado = FALSE
  AND EXISTS (
    SELECT 1 FROM movimientos 
    WHERE medicamento_id = m.id 
    AND admin_id IS NOT NULL
  );

COMMIT;

-- Auditoría: ¿Cuántos se asignaron?
SELECT 
  COUNT(*) as total_medicamentos,
  COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as aun_sin_admin_id
FROM medicamentos
WHERE eliminado = FALSE;

-- ============================================================================
-- PASO 2: Medicamentos huérfanos (sin movimientos) -> asignar al primer admin
-- ============================================================================
-- REVISAR MANUALMENTE cuáles son estos medicamentos
-- Estos son datos problemáticos que deberían ser eliminados

SELECT 
  id,
  nombre,
  droga,
  cantidad,
  proveedor,
  created_at
FROM medicamentos
WHERE admin_id IS NULL 
  AND eliminado = FALSE
  AND id NOT IN (SELECT DISTINCT medicamento_id FROM movimientos)
ORDER BY created_at DESC;

-- Si necesitas asignarlos (no recomendado):
-- BEGIN;
-- UPDATE medicamentos
-- SET admin_id = (SELECT id FROM profiles WHERE rol='admin' LIMIT 1)
-- WHERE admin_id IS NULL AND eliminado = FALSE;
-- COMMIT;

-- ============================================================================
-- PASO 3: Validar que NO hay medicamentos sin admin_id
-- ============================================================================

SELECT COUNT(*) as medicamentos_sin_admin_id
FROM medicamentos
WHERE admin_id IS NULL AND eliminado = FALSE;

-- Si el resultado es 0, continuar; si no, revisar paso 2

-- ============================================================================
-- PASO 4: Hacer admin_id NOT NULL en medicamentos
-- ============================================================================

BEGIN;

ALTER TABLE medicamentos 
ALTER COLUMN admin_id SET NOT NULL;

-- Agregar foreign key constraint si no existe
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT constraint_name 
    FROM information_schema.table_constraints 
    WHERE table_name = 'medicamentos' 
    AND constraint_name = 'fk_medicamentos_admin_id'
  ) THEN
    ALTER TABLE medicamentos
    ADD CONSTRAINT fk_medicamentos_admin_id
    FOREIGN KEY (admin_id) REFERENCES profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

COMMIT;

-- ============================================================================
-- PASO 5: Crear índices para mejor performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_medicamentos_admin_id ON medicamentos(admin_id);
CREATE INDEX IF NOT EXISTS idx_medicamentos_admin_eliminado ON medicamentos(admin_id, eliminado);

-- ============================================================================
-- AUDITORÍA POST-MIGRACIÓN
-- ============================================================================

-- Estado final de medicamentos
SELECT 
  COUNT(*) as total_medicamentos,
  COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as sin_admin_id,
  COUNT(DISTINCT admin_id) as admins_con_medicamentos
FROM medicamentos
WHERE eliminado = FALSE;

-- Distribución por admin
SELECT 
  p.email as admin_email,
  COUNT(m.id) as medicamentos_count
FROM medicamentos m
JOIN profiles p ON m.admin_id = p.id
WHERE m.eliminado = FALSE
GROUP BY p.id, p.email
ORDER BY medicamentos_count DESC;

-- Validar que todos tienen admin_id válido
SELECT COUNT(*) as invalid_admin_id
FROM medicamentos m
WHERE admin_id NOT IN (SELECT id FROM profiles)
  OR admin_id IS NULL;

SELECT 'Medicamentos migration complete!' as status;
