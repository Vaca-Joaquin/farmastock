-- ============================================================================
-- 03_MIGRATION_MOVIMIENTOS.sql
-- Fase 3: Migrar movimientos a estar totalmente scoped por admin_id
-- ============================================================================
-- EJECUTAR TERCERO (después de 02_MIGRATION_MEDICAMENTOS.sql)
-- Transacción segura: puedes hacer ROLLBACK si algo falla
-- ============================================================================

-- ============================================================================
-- AUDITORÍA PRE-MIGRACIÓN
-- ============================================================================

SELECT 
  COUNT(*) as total_movimientos,
  COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as movimientos_sin_admin_id
FROM movimientos;

-- Movimientos problemáticos:
SELECT 
  id,
  medicamento_id,
  admin_id,
  tipo_movimiento,
  cantidad,
  created_at
FROM movimientos
WHERE admin_id IS NULL
ORDER BY created_at DESC
LIMIT 20;

-- ============================================================================
-- PASO 1: Asignar admin_id desde medicamentos
-- ============================================================================
-- Cada movimiento debe tener el admin_id del medicamento al que pertenece

BEGIN;

UPDATE movimientos m
SET admin_id = (
  SELECT med.admin_id FROM medicamentos med
  WHERE med.id = m.medicamento_id
)
WHERE m.admin_id IS NULL
  AND m.medicamento_id IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM medicamentos 
    WHERE id = m.medicamento_id 
    AND admin_id IS NOT NULL
  );

COMMIT;

-- Auditoría: ¿Cuántos se asignaron?
SELECT 
  COUNT(*) as total_movimientos,
  COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as aun_sin_admin_id
FROM movimientos;

-- ============================================================================
-- PASO 2: Movimientos huérfanos (medicamento inexistente)
-- ============================================================================
-- REVISAR: Estos movimientos apuntan a medicamentos que no existen

SELECT 
  id,
  medicamento_id,
  admin_id,
  created_at
FROM movimientos
WHERE medicamento_id NOT IN (SELECT id FROM medicamentos)
  OR medicamento_id IS NULL
ORDER BY created_at DESC;

-- OPCIÓN A: Eliminarlos (recomendado - son data corrupta)
-- BEGIN;
-- DELETE FROM movimientos
-- WHERE medicamento_id NOT IN (SELECT id FROM medicamentos)
--    OR medicamento_id IS NULL;
-- COMMIT;

-- OPCIÓN B: Asignarlos al primer admin (no recomendado)
-- BEGIN;
-- UPDATE movimientos
-- SET admin_id = (SELECT id FROM profiles WHERE rol='admin' LIMIT 1)
-- WHERE admin_id IS NULL;
-- COMMIT;

-- ============================================================================
-- PASO 3: Validar que NO hay movimientos sin admin_id
-- ============================================================================

SELECT COUNT(*) as movimientos_sin_admin_id
FROM movimientos
WHERE admin_id IS NULL;

-- Si el resultado es 0, continuar; si no, revisar pasos anteriores

-- ============================================================================
-- PASO 4: Hacer admin_id NOT NULL en movimientos
-- ============================================================================

BEGIN;

ALTER TABLE movimientos 
ALTER COLUMN admin_id SET NOT NULL;

-- Agregar foreign key constraint si no existe
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT constraint_name 
    FROM information_schema.table_constraints 
    WHERE table_name = 'movimientos' 
    AND constraint_name = 'fk_movimientos_admin_id'
  ) THEN
    ALTER TABLE movimientos
    ADD CONSTRAINT fk_movimientos_admin_id
    FOREIGN KEY (admin_id) REFERENCES profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

COMMIT;

-- ============================================================================
-- PASO 5: Crear índices para mejor performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_movimientos_admin_id ON movimientos(admin_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_admin_medicamento ON movimientos(admin_id, medicamento_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_created_at ON movimientos(created_at DESC);

-- ============================================================================
-- AUDITORÍA POST-MIGRACIÓN
-- ============================================================================

-- Estado final
SELECT 
  COUNT(*) as total_movimientos,
  COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as sin_admin_id
FROM movimientos;

-- Distribución por admin
SELECT 
  p.email as admin_email,
  COUNT(m.id) as movimientos_count
FROM movimientos m
JOIN profiles p ON m.admin_id = p.id
GROUP BY p.id, p.email
ORDER BY movimientos_count DESC;

-- Verificar que admin_id de movimientos = admin_id de medicamentos
SELECT COUNT(*) as mismatches
FROM movimientos m
JOIN medicamentos med ON m.medicamento_id = med.id
WHERE m.admin_id != med.admin_id;

-- Si el resultado es 0, perfecto - todo está alineado

-- Validar integridad
SELECT COUNT(*) as invalid_records
FROM movimientos
WHERE admin_id IS NULL
  OR medicamento_id IS NULL
  OR admin_id NOT IN (SELECT id FROM profiles);

SELECT 'Movimientos migration complete!' as status;
