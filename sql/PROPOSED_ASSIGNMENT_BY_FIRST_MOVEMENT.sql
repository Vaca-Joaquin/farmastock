-- PROPOSED_ASSIGNMENT_BY_FIRST_MOVEMENT.sql
-- Propose an admin assignment for each legacy medicamento (admin_id IS NULL)
-- Strategy: find the earliest movement for that medicamento, take that movement.user_id,
-- then use that user's profile.created_by (the admin who created that vendor) as the proposed admin.

SELECT m.id AS medicamento_id,
       m.nombre,
       (SELECT mv.user_id
        FROM public.movimientos mv
        WHERE mv.medicamento_id = m.id
        ORDER BY mv.created_at ASC
        LIMIT 1) AS first_user_id,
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
ORDER BY m.nombre;

-- You can join the proposed_admin_id to auth.users to show emails:
-- SELECT p.medicamento_id, p.nombre, u.email AS proposed_admin_email
-- FROM (
--  <the query above>
-- ) p
-- LEFT JOIN auth.users u ON u.id = p.proposed_admin_id;
