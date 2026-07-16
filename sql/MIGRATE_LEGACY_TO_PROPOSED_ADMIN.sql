-- MIGRATE_LEGACY_TO_PROPOSED_ADMIN.sql
-- Transactional migration that assigns admin_id to legacy medicamentos
-- based on the PROPOSED_ASSIGNMENT_BY_FIRST_MOVEMENT logic.
-- IMPORTANT: Run AUDIT_LEGACY_INVENTORY.sql and PROPOSED_ASSIGNMENT_BY_FIRST_MOVEMENT.sql first
-- and review proposed_admin_id results. Backup your DB before running this.

BEGIN;

WITH proposals AS (
  SELECT m.id AS medicamento_id,
         (SELECT p.created_by
          FROM public.profiles p
          WHERE p.id = (
            SELECT mv.user_id
            FROM public.movimientos mv
            WHERE mv.medicamento_id = m.id
            ORDER BY mv.created_at ASC
            LIMIT 1
          )
         ) AS proposed_admin_id
  FROM public.medicamentos m
  WHERE m.admin_id IS NULL AND m.eliminado = false
)
UPDATE public.medicamentos m
SET admin_id = proposals.proposed_admin_id
FROM proposals
WHERE m.id = proposals.medicamento_id
  AND proposals.proposed_admin_id IS NOT NULL
  AND coalesce(proposals.proposed_admin_id::text, '') <> '';

-- Optional: log how many rows updated
SELECT COUNT(*) AS updated_count FROM public.medicamentos WHERE admin_id IS NOT NULL AND eliminado = false;

COMMIT;
