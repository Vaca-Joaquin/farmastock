-- ========== IDENTIFY ADMIN OWNERSHIP ==========
-- Run this to identify which admin should own which medicines

-- 1. List all admins with their IDs
SELECT id, email, created_at
FROM public.profiles
WHERE rol = 'admin'
ORDER BY created_at;

-- 2. List all medicines without an admin (orphaned)
SELECT id, nombre, droga, cantidad, fecha_vencimiento, user_id, admin_id, created_at
FROM public.medicamentos
WHERE admin_id IS NULL AND eliminado = false
ORDER BY created_at DESC;

-- 3. Try to match orphaned medicines to admins by user_id
-- (assuming user_id might reference the admin)
SELECT 
  m.id,
  m.nombre,
  m.user_id,
  p.email as potential_admin_email,
  p.rol
FROM public.medicamentos m
LEFT JOIN public.profiles p ON m.user_id = p.id
WHERE m.admin_id IS NULL AND eliminado = false
ORDER BY m.created_at DESC;

-- 4. Show current admin-to-medicines mapping
SELECT 
  p.id as admin_id,
  p.email as admin_email,
  COUNT(m.id) as medicine_count
FROM public.profiles p
LEFT JOIN public.medicamentos m ON p.id = m.admin_id AND m.eliminado = false
WHERE p.rol = 'admin'
GROUP BY p.id, p.email
ORDER BY p.email;

-- 5. Show vendors and their associated admin
SELECT 
  v.id as vendor_id,
  v.email as vendor_email,
  v.created_by as admin_id,
  a.email as admin_email
FROM public.profiles v
LEFT JOIN public.profiles a ON v.created_by = a.id
WHERE v.rol = 'vendedor'
ORDER BY a.email, v.email;
