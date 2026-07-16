-- RLS_STRICT_UPDATE_INSTRUCTIONS.sql
-- Instructions & example policies to enforce strict admin scoping (REMOVE admin_id IS NULL clauses)

-- IMPORTANT: Run this only after migrating legacy medicamentos and verifying correctness.

-- Example: Replace the SELECT policy for medicamentos to NO LONGER allow admin_id IS NULL
DROP POLICY IF EXISTS "view_medicamentos_by_admin_scope" ON public.medicamentos;
CREATE POLICY "view_medicamentos_by_admin_scope"
  ON public.medicamentos
  FOR SELECT
  USING (
    admin_id = auth.uid() OR
    admin_id IN (
      SELECT created_by FROM public.profiles WHERE id = auth.uid() AND rol = 'vendedor'
    )
  );

DROP POLICY IF EXISTS "update_medicamentos_by_admin_scope" ON public.medicamentos;
CREATE POLICY "update_medicamentos_by_admin_scope"
  ON public.medicamentos
  FOR UPDATE
  USING (
    admin_id = auth.uid() OR
    admin_id IN (
      SELECT created_by FROM public.profiles WHERE id = auth.uid() AND rol = 'vendedor'
    )
  );

DROP POLICY IF EXISTS "delete_medicamentos_by_admin_scope" ON public.medicamentos;
CREATE POLICY "delete_medicamentos_by_admin_scope"
  ON public.medicamentos
  FOR DELETE
  USING (
    admin_id = auth.uid() OR
    admin_id IN (
      SELECT created_by FROM public.profiles WHERE id = auth.uid() AND rol = 'vendedor'
    )
  );

-- Movimientos: view movimientos only for medicamentos that belong to the user/admin
DROP POLICY IF EXISTS "view_movimientos_by_scope" ON public.movimientos;
CREATE POLICY "view_movimientos_by_scope"
  ON public.movimientos
  FOR SELECT
  USING (
    medicamento_id IN (
      SELECT id FROM public.medicamentos WHERE admin_id = auth.uid()
      UNION
      SELECT id FROM public.medicamentos WHERE admin_id IN (
        SELECT created_by FROM public.profiles WHERE id = auth.uid() AND rol = 'vendedor'
      )
    )
  );

-- Grant permissions (re-apply if needed)
GRANT SELECT ON public.medicamentos TO authenticated;
GRANT INSERT ON public.medicamentos TO authenticated;
GRANT UPDATE ON public.medicamentos TO authenticated;
GRANT DELETE ON public.medicamentos TO authenticated;

GRANT SELECT ON public.movimientos TO authenticated;
GRANT INSERT ON public.movimientos TO authenticated;
