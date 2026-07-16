// ========== RESET PASSWORD FUNCTIONALITY ==========

const resetForm = document.getElementById('reset-form');
const newPasswordInput = document.getElementById('new-password');
const confirmPasswordInput = document.getElementById('confirm-password');
const toggleNewPassword = document.getElementById('toggle-new-password');
const toggleConfirmPassword = document.getElementById('toggle-confirm-password');
const resetMessage = document.getElementById('reset-message');
const resetSubmitBtn = document.getElementById('reset-submit-btn');

// Toggle password visibility
toggleNewPassword.addEventListener('click', (e) => {
  e.preventDefault();
  const type = newPasswordInput.type === 'password' ? 'text' : 'password';
  newPasswordInput.type = type;
  toggleNewPassword.textContent = type === 'password' ? '👁' : '👁‍🗨';
});

toggleConfirmPassword.addEventListener('click', (e) => {
  e.preventDefault();
  const type = confirmPasswordInput.type === 'password' ? 'text' : 'password';
  confirmPasswordInput.type = type;
  toggleConfirmPassword.textContent = type === 'password' ? '👁' : '👁‍🗨';
});

function showMessage(message, type = 'error') {
  resetMessage.textContent = message;
  resetMessage.classList.remove('success', 'show');
  
  if (type === 'success') {
    resetMessage.classList.add('success');
  }
  
  resetMessage.classList.add('show');
}

async function handleResetPassword(event) {
  event.preventDefault();

  const newPassword = newPasswordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  // Validaciones
  if (!newPassword || !confirmPassword) {
    showMessage('Por favor completa todos los campos');
    return;
  }

  if (newPassword.length < 6) {
    showMessage('La contraseña debe tener al menos 6 caracteres');
    return;
  }

  if (newPassword !== confirmPassword) {
    showMessage('Las contraseñas no coinciden');
    return;
  }

  try {
    resetSubmitBtn.disabled = true;
    resetSubmitBtn.textContent = 'Procesando...';

    // Actualizar contraseña usando Supabase
    const { data, error } = await supabaseClient.auth.updateUser({
      password: newPassword
    });

    if (error) {
      console.error('Error:', error);
      showMessage(error.message || 'Error al cambiar la contraseña. Por favor intenta de nuevo');
      return;
    }

    showMessage('✓ Contraseña restablecida correctamente. Redirigiendo al login...', 'success');
    
    // Redirigir al login después de 2 segundos
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 2000);

  } catch (error) {
    console.error('Error:', error);
    showMessage('Error al procesar la solicitud');
  } finally {
    resetSubmitBtn.disabled = false;
    resetSubmitBtn.textContent = 'Restablecer Contraseña';
  }
}

resetForm.addEventListener('submit', handleResetPassword);

// Validar que el usuario llegó aquí desde el link de recuperación
window.addEventListener('load', async () => {
  try {
    // Escuchar cambios de estado de autenticación
    // Supabase procesa automáticamente el token de recuperación en la URL
    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth event:', event);
      console.log('Session:', session ? 'Establecida' : 'No establecida');
      
      if (event === 'INITIAL_SESSION' || event === 'USER_UPDATED') {
        if (session) {
          console.log('✓ Sesión de recuperación establecida');
          resetForm.style.display = 'flex';
        } else {
          console.warn('⚠ No hay sesión activa');
          showMessage('Debes usar el link de recuperación que recibiste en tu correo');
          resetForm.style.display = 'none';
        }
      }
    });
    
    return () => subscription?.unsubscribe();
  } catch (error) {
    console.error('Error verificando sesión:', error);
    showMessage('Error al verificar la sesión');
  }
});

// Inicialmente ocultar el formulario hasta confirmar la sesión
resetForm.style.display = 'none';
