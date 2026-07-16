-- ASSIGN_ALL_LEGACY_TO_JOAQUIN.sql
-- Quick option: assign all legacy (admin_id IS NULL) medicamentos to
-- the admin with email 'joaquinvaca100@gmail.com'. Use ONLY if you trust this choice.

-- 1) Find the admin UUID
SELECT id FROM auth.users WHERE email = 'joaquinvaca100@gmail.com' LIMIT 1;

-- 2) After replacing <JOAQUIN_UUID> with the real UUID returned above, run:
-- BEGIN;  -- optional transaction
-- UPDATE public.medicamentos
-- SET admin_id = '<JOAQUIN_UUID>'
-- WHERE admin_id IS NULL AND eliminado = false;
-- COMMIT; -- optional

-- 3) Verify
SELECT COUNT(*) FROM public.medicamentos WHERE admin_id = '<JOAQUIN_UUID>' AND eliminado = false;
