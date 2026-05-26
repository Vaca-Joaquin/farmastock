-- ========== RLS POLICIES FOR ADMIN-SCOPED INVENTORY ==========
-- These policies replace UPDATE_RLS_SHARED_INVENTORY.sql
-- Now: each admin has private inventory, shared with their vendors

-- ========== TABLE: medicamentos ==========
ALTER TABLE public.medicamentos ENABLE ROW LEVEL SECURITY;

-- Drop OLD policies from UPDATE_RLS_SHARED_INVENTORY.sql
DROP POLICY IF EXISTS "Anyone authenticated can view medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Anyone authenticated can insert medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Anyone authenticated can update medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Anyone authenticated can delete medicamentos" ON public.medicamentos;

-- NEW POLICIES: Admin-scoped inventory

-- 1. VIEW: Users can see medicamentos from their admin
--    - Admins see their own medicamentos (admin_id = their id)
--    - Vendors see medicamentos of the admin who created them
CREATE POLICY "view_medicamentos_by_admin_scope"
  ON public.medicamentos
  FOR SELECT
  USING (
    admin_id = auth.uid() OR  -- Admin sees own medicamentos
    admin_id IN (
      SELECT created_by FROM public.profiles
      WHERE id = auth.uid() AND rol = 'vendedor'
    ) OR  -- Vendor sees medicamentos of their admin
    admin_id IS NULL  -- Legacy: shared medicamentos visible to all
  );

-- 2. INSERT: Only authenticated users can insert (will set admin_id from profiles)
CREATE POLICY "insert_medicamentos"
  ON public.medicamentos
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- 3. UPDATE: Users can update medicamentos within their admin scope
CREATE POLICY "update_medicamentos_by_admin_scope"
  ON public.medicamentos
  FOR UPDATE
  USING (
    admin_id = auth.uid() OR  -- Admin updates own medicamentos
    admin_id IN (
      SELECT created_by FROM public.profiles
      WHERE id = auth.uid() AND rol = 'vendedor'
    ) OR  -- Vendor updates medicamentos of their admin
    admin_id IS NULL  -- Legacy: shared medicamentos updatable by all
  );

-- 4. DELETE: Users can delete medicamentos within their admin scope
CREATE POLICY "delete_medicamentos_by_admin_scope"
  ON public.medicamentos
  FOR DELETE
  USING (
    admin_id = auth.uid() OR  -- Admin deletes own medicamentos
    admin_id IN (
      SELECT created_by FROM public.profiles
      WHERE id = auth.uid() AND rol = 'vendedor'
    ) OR  -- Vendor deletes medicamentos of their admin
    admin_id IS NULL  -- Legacy: shared medicamentos deletable by all
  );

-- Permissions
GRANT SELECT ON public.medicamentos TO authenticated;
GRANT INSERT ON public.medicamentos TO authenticated;
GRANT UPDATE ON public.medicamentos TO authenticated;
GRANT DELETE ON public.medicamentos TO authenticated;

-- ========== TABLE: movimientos ==========
ALTER TABLE public.movimientos ENABLE ROW LEVEL SECURITY;

-- Drop OLD policies
DROP POLICY IF EXISTS "Anyone authenticated can view movimientos" ON public.movimientos;
DROP POLICY IF EXISTS "Anyone authenticated can insert movimientos" ON public.movimientos;

-- NEW POLICIES: Movimientos scoped to medicamentos' admin

-- 1. VIEW: Users can see movimientos for medicamentos in their scope
CREATE POLICY "view_movimientos_by_scope"
  ON public.movimientos
  FOR SELECT
  USING (
    medicamento_id IN (
      SELECT id FROM public.medicamentos
      WHERE admin_id = auth.uid() OR admin_id IS NULL OR
            admin_id IN (SELECT created_by FROM public.profiles WHERE id = auth.uid() AND rol = 'vendedor')
    )
  );

-- 2. INSERT: Only authenticated users can insert movimientos
CREATE POLICY "insert_movimientos"
  ON public.movimientos
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- Permissions
GRANT SELECT ON public.movimientos TO authenticated;
GRANT INSERT ON public.movimientos TO authenticated;
GRANT UPDATE ON public.movimientos TO authenticated;

-- ========== End RLS Policies ==========
