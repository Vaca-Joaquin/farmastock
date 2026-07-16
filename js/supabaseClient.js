const SUPABASE_URL = "https://srkklsiepfakxqpzfysm.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNya2tsc2llcGZha3hxcHpmeXNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc3Mjg4MzgsImV4cCI6MjA5MzMwNDgzOH0.eLYl5mF1TkeP-o0UkfAoUJdPFJDqN1p6_tMsCY1Uq2E";

// Crear el cliente de Supabase
let supabaseClient;

if (typeof supabase !== 'undefined' && supabase.createClient) {
  supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  window.supabaseClient = supabaseClient;
  console.log('✓ Cliente de Supabase creado correctamente');
} else {
  console.error('✗ Error: librería de Supabase no cargada');
}

// ============================================================================
// FUNCIÓN HELPER: Obtener admin_id del usuario actual
// ============================================================================
async function getAdminIdForUser() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) return null;
  const { data: profile, error } = await supabaseClient
    .from('profiles')
    .select('admin_id, rol')
    .eq('id', user.id)
    .single();
  if (error || !profile) return null;
  return { adminId: profile.admin_id, rol: profile.rol, userId: user.id };
}
window.getAdminIdForUser = getAdminIdForUser;