ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS rol TEXT NOT NULL DEFAULT 'vendedor' CHECK (rol IN ('admin', 'supervisor', 'vendedor'));

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS permisos JSONB DEFAULT '{
  "can_view_movements": true,
  "can_export": false,
  "can_edit_prices": false,
  "can_manage_users": false
}'::jsonb;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo', 'suspendido', 'eliminado'));

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_rol ON public.profiles(rol);
CREATE INDEX IF NOT EXISTS idx_profiles_estado ON public.profiles(estado);
CREATE INDEX IF NOT EXISTS idx_profiles_created_by ON public.profiles(created_by);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_can_view_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "users_can_update_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "admins_can_view_all_profiles" ON public.profiles;
DROP POLICY IF EXISTS "admins_can_update_all_profiles" ON public.profiles;
DROP POLICY IF EXISTS "admins_can_insert_profiles" ON public.profiles;
DROP POLICY IF EXISTS "authenticated_can_insert_own_profile" ON public.profiles;

CREATE POLICY "users_can_view_own_profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "users_can_update_own_profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "authenticated_can_insert_own_profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

REVOKE ALL ON public.profiles FROM authenticated;
REVOKE ALL ON public.profiles FROM public;

GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT ON public.profiles TO authenticated;
GRANT UPDATE ON public.profiles TO authenticated;

GRANT SELECT ON public.medicamentos TO authenticated;
GRANT INSERT ON public.medicamentos TO authenticated;
GRANT UPDATE ON public.medicamentos TO authenticated;

GRANT SELECT ON public.movimientos TO authenticated;
GRANT INSERT ON public.movimientos TO authenticated;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ========== ADD ADMIN_ID SUPPORT ==========
-- Add admin_id column to medicamentos (reference to profiles.id of the admin)
ALTER TABLE public.medicamentos
ADD COLUMN IF NOT EXISTS admin_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Index for querying medicamentos by admin
CREATE INDEX IF NOT EXISTS idx_medicamentos_admin_id ON public.medicamentos(admin_id);

-- Make admin_id NOT NULL for new records (existing ones stay NULL until migrated)
-- ALTER TABLE public.medicamentos ALTER COLUMN admin_id SET NOT NULL; -- DO THIS AFTER MIGRATION

-- Add admin_id to profiles table (if not exists)
-- Store admin's own ID for reference (helps with queries)
-- This column tracks the "admin" user themselves (not their parent, for future hierarchy)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Index for querying profiles by admin
CREATE INDEX IF NOT EXISTS idx_profiles_admin_id ON public.profiles(admin_id);
