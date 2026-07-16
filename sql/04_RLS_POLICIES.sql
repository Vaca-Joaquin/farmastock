-- ============================================================================
-- 04_RLS_POLICIES.sql
-- Fase 4: Configurar Row Level Security (RLS) en Supabase
-- ============================================================================
-- EJECUTAR CUARTO (después de 03_MIGRATION_MOVIMIENTOS.sql)
-- Esta es la capa de seguridad más importante - protege a nivel de BD
-- ============================================================================

-- ============================================================================
-- PREMISA FUNDAMENTAL
-- ============================================================================
-- La seguridad NO depende de JavaScript o frontend
-- Supabase RLS es la ÚNICA fuente de verdad
-- Un usuario NO puede acceder a datos de otro admin incluso si modifica frontend
-- ============================================================================

-- ============================================================================
-- PARTE 1: HABILITAR RLS EN TODAS LAS TABLAS
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE medicamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE movimientos ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PARTE 2: LIMPIAR POLÍTICAS ANTIGUAS
-- ============================================================================

-- Limpiar policies de profiles
DROP POLICY IF EXISTS "view_own_profile" ON profiles;
DROP POLICY IF EXISTS "admin_view_own_vendedores" ON profiles;
DROP POLICY IF EXISTS "users_can_view_own_profile" ON profiles;
DROP POLICY IF EXISTS "users_can_update_own_profile" ON profiles;
DROP POLICY IF EXISTS "authenticated_can_insert_own_profile" ON profiles;
DROP POLICY IF EXISTS "admins_can_view_all_profiles" ON profiles;
DROP POLICY IF EXISTS "admins_can_update_all_profiles" ON profiles;
DROP POLICY IF EXISTS "admins_can_insert_profiles" ON profiles;

-- Limpiar policies de medicamentos
DROP POLICY IF EXISTS "view_medicamentos" ON medicamentos;
DROP POLICY IF EXISTS "insert_medicamentos" ON medicamentos;
DROP POLICY IF EXISTS "update_medicamentos" ON medicamentos;
DROP POLICY IF EXISTS "delete_medicamentos" ON medicamentos;
DROP POLICY IF EXISTS "view_medicamentos_by_admin_scope" ON medicamentos;
DROP POLICY IF EXISTS "update_medicamentos_by_admin_scope" ON medicamentos;
DROP POLICY IF EXISTS "delete_medicamentos_by_admin_scope" ON medicamentos;

-- Limpiar policies de movimientos
DROP POLICY IF EXISTS "view_movimientos" ON movimientos;
DROP POLICY IF EXISTS "insert_movimientos" ON movimientos;
DROP POLICY IF EXISTS "update_movimientos" ON movimientos;
DROP POLICY IF EXISTS "delete_movimientos" ON movimientos;
DROP POLICY IF EXISTS "view_movimientos_by_scope" ON movimientos;

-- ============================================================================
-- PARTE 3: POLÍTICAS PARA TABLA PROFILES
-- ============================================================================

-- Política 3.1: Cada usuario puede ver su propio perfil
CREATE POLICY "profiles_users_view_own"
  ON profiles
  FOR SELECT
  USING (id = auth.uid());

-- Política 3.2: Admin puede ver sus vendedores
CREATE POLICY "profiles_admin_view_vendedores"
  ON profiles
  FOR SELECT
  USING (
    -- El usuario es admin y ve sus vendedores
    (SELECT rol FROM profiles WHERE id = auth.uid()) = 'admin'
    AND
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
    AND
    id != auth.uid()  -- No ver a sí mismo aquí (ya está en política 3.1)
  );

-- Política 3.3: Cada usuario puede actualizar su propio perfil
CREATE POLICY "profiles_users_update_own"
  ON profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Política 3.4: Solo Supabase Functions pueden insertar nuevos profiles
-- (El usuario logueado puede crear su propio profile en signup)
CREATE POLICY "profiles_authenticated_insert_own"
  ON profiles
  FOR INSERT
  WITH CHECK (id = auth.uid());

-- ============================================================================
-- PARTE 4: POLÍTICAS PARA TABLA MEDICAMENTOS
-- ============================================================================
-- REGLA FUNDAMENTAL:
-- - Admin ve sus medicamentos (admin_id = su id)
-- - Vendedor ve medicamentos del admin que lo creó (admin_id = admin_id del vendedor)
-- ============================================================================

-- Política 4.1: VER medicamentos - Solo por admin_id correspondiente
CREATE POLICY "medicamentos_users_view"
  ON medicamentos
  FOR SELECT
  USING (
    -- El admin_id del medicamento debe coincidir con el admin_id del usuario actual
    admin_id = (
      SELECT admin_id FROM profiles WHERE id = auth.uid()
    )
  );

-- Política 4.2: INSERTAR medicamentos - Solo el admin puede, y debe asignar su admin_id
CREATE POLICY "medicamentos_users_insert"
  ON medicamentos
  FOR INSERT
  WITH CHECK (
    -- Solo admins pueden crear medicamentos
    (SELECT rol FROM profiles WHERE id = auth.uid()) = 'admin'
    AND
    -- El admin_id del medicamento debe ser el del usuario
    admin_id = (
      SELECT admin_id FROM profiles WHERE id = auth.uid()
    )
  );

-- Política 4.3: ACTUALIZAR medicamentos - Solo el admin propietario
CREATE POLICY "medicamentos_users_update"
  ON medicamentos
  FOR UPDATE
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
  )
  WITH CHECK (
    -- No permitir cambiar admin_id (para evitar que un admin edite medicamentos de otro)
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
  );

-- Política 4.4: ELIMINAR medicamentos - Solo el admin propietario
CREATE POLICY "medicamentos_users_delete"
  ON medicamentos
  FOR DELETE
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
  );

-- ============================================================================
-- PARTE 5: POLÍTICAS PARA TABLA MOVIMIENTOS
-- ============================================================================
-- REGLA FUNDAMENTAL:
-- - Admin ve sus movimientos (admin_id = su id)
-- - Vendedor ve movimientos del admin que lo creó (admin_id = admin_id del vendedor)
-- ============================================================================

-- Política 5.1: VER movimientos - Solo por admin_id correspondiente
CREATE POLICY "movimientos_users_view"
  ON movimientos
  FOR SELECT
  USING (
    admin_id = (
      SELECT admin_id FROM profiles WHERE id = auth.uid()
    )
  );

-- Política 5.2: INSERTAR movimientos - Admin y Vendedor pueden
-- IMPORTANTE: El medicamento debe pertenecer al mismo admin
CREATE POLICY "movimientos_users_insert"
  ON movimientos
  FOR INSERT
  WITH CHECK (
    -- El movimiento debe asignarse al admin_id del usuario
    admin_id = (
      SELECT admin_id FROM profiles WHERE id = auth.uid()
    )
    AND
    -- El medicamento debe existir y pertenecer al mismo admin
    medicamento_id IN (
      SELECT id FROM medicamentos
      WHERE admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
    )
  );

-- Política 5.3: ACTUALIZAR movimientos - Solo del admin propietario
CREATE POLICY "movimientos_users_update"
  ON movimientos
  FOR UPDATE
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
  )
  WITH CHECK (
    -- No permitir cambiar admin_id ni medicamento_id
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
    AND
    medicamento_id IN (
      SELECT id FROM medicamentos
      WHERE admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
    )
  );

-- Política 5.4: ELIMINAR movimientos - Solo del admin propietario
CREATE POLICY "movimientos_users_delete"
  ON movimientos
  FOR DELETE
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
  );

-- ============================================================================
-- PARTE 6: PERMISOS OTORGADOS A ROLES AUTHENTICATED
-- ============================================================================

-- Permisos en profiles
GRANT SELECT ON profiles TO authenticated;
GRANT INSERT ON profiles TO authenticated;
GRANT UPDATE ON profiles TO authenticated;

-- Permisos en medicamentos
GRANT SELECT ON medicamentos TO authenticated;
GRANT INSERT ON medicamentos TO authenticated;
GRANT UPDATE ON medicamentos TO authenticated;
GRANT DELETE ON medicamentos TO authenticated;

-- Permisos en movimientos
GRANT SELECT ON movimientos TO authenticated;
GRANT INSERT ON movimientos TO authenticated;
GRANT UPDATE ON movimientos TO authenticated;
GRANT DELETE ON movimientos TO authenticated;

-- ============================================================================
-- PARTE 7: VERIFICACIÓN DE CONFIGURACIÓN
-- ============================================================================

-- Verificar que RLS está habilitado
SELECT 
  schemaname,
  tablename,
  rowsecurity
FROM pg_tables
WHERE tablename IN ('profiles', 'medicamentos', 'movimientos')
ORDER BY tablename;

-- Verificar que las políticas están creadas
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  cmd
FROM pg_policies
WHERE tablename IN ('profiles', 'medicamentos', 'movimientos')
ORDER BY tablename, policyname;

SELECT 'RLS policies created successfully!' as status;

-- ============================================================================
-- PARTE 8: TEST DE RLS (EJECUTAR EN SQL EDITOR CON MODO DE USUARIO ESPECÍFICO)
-- ============================================================================
-- NOTA: Estas son consultas de prueba - comentadas
-- Ejecutarlas manualmente en Supabase SQL Editor cambiando el contexto de usuario

-- Test 1: Admin A ve solo sus medicamentos
-- SET role authenticated;
-- SELECT * FROM medicamentos WHERE admin_id = admin_id_de_admin_a;

-- Test 2: Intentar ver medicamentos de Admin B (debe fallar - 0 resultados)
-- SET role authenticated;
-- SELECT * FROM medicamentos WHERE admin_id = admin_id_de_admin_b;

-- Test 3: Verificar que RLS rechaza
-- SELECT COUNT(*) FROM medicamentos; -- Debe retornar solo medicamentos del usuario actual
