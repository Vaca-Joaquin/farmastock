-- ========== POLITICAS RLS PARA INVENTARIO COMPARTIDO ==========
-- Estas políticas permiten que todos los usuarios autenticados vean y modifiquen
-- el inventario de medicamentos y movimientos de forma compartida

-- ========== TABLA: medicamentos ==========
-- Habilitar RLS si no está habilitado
ALTER TABLE public.medicamentos ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas anteriores
DROP POLICY IF EXISTS "Users can view own medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Users can insert own medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Users can update own medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Users can delete own medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Anyone can view medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Anyone can insert medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Anyone can update medicamentos" ON public.medicamentos;
DROP POLICY IF EXISTS "Anyone can delete medicamentos" ON public.medicamentos;

-- Nuevas políticas para inventario compartido
CREATE POLICY "Anyone authenticated can view medicamentos"
  ON public.medicamentos
  FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Anyone authenticated can insert medicamentos"
  ON public.medicamentos
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Anyone authenticated can update medicamentos"
  ON public.medicamentos
  FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Anyone authenticated can delete medicamentos"
  ON public.medicamentos
  FOR DELETE
  USING (auth.role() = 'authenticated');

-- Permisos para la tabla medicamentos
GRANT SELECT ON public.medicamentos TO authenticated;
GRANT INSERT ON public.medicamentos TO authenticated;
GRANT UPDATE ON public.medicamentos TO authenticated;
GRANT DELETE ON public.medicamentos TO authenticated;

-- ========== TABLA: movimientos ==========
-- Habilitar RLS si no está habilitado
ALTER TABLE public.movimientos ENABLE ROW LEVEL SECURITY;

-- Eliminar políticas anteriores
DROP POLICY IF EXISTS "Users can view own movimientos" ON public.movimientos;
DROP POLICY IF EXISTS "Users can insert own movimientos" ON public.movimientos;
DROP POLICY IF EXISTS "Anyone can view movimientos" ON public.movimientos;
DROP POLICY IF EXISTS "Anyone can insert movimientos" ON public.movimientos;

-- Nuevas políticas para movimientos compartidos
CREATE POLICY "Anyone authenticated can view movimientos"
  ON public.movimientos
  FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "Anyone authenticated can insert movimientos"
  ON public.movimientos
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- Permisos para la tabla movimientos
GRANT SELECT ON public.movimientos TO authenticated;
GRANT INSERT ON public.movimientos TO authenticated;
GRANT UPDATE ON public.movimientos TO authenticated;

-- ========== Fin de políticas RLS ==========
