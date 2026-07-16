function showError(message) {
  const errorElement = document.getElementById('error-message');
  if (errorElement) {
    errorElement.textContent = message;
    errorElement.classList.add('show');
    
    // Auto-hide despues de 5 segundos
    setTimeout(() => {
      errorElement.classList.remove('show');
    }, 5000);
  }
}

async function handleLogin(event) {
  event.preventDefault();

  console.log("CLICK FUNCIONANDO");

  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;
  const errorElement = document.getElementById('error-message');

  // Limpiar error previo
  if (errorElement) {
    errorElement.classList.remove('show');
  }

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    console.error(error);
    showError("Email o contraseña incorrectos");
    return;
  }

  console.log("LOGIN OK", data);

  // Cargar perfil del usuario antes de redirigir
  if (typeof sistemaPermisos !== 'undefined') {
    const perfil = await sistemaPermisos.cargarPerfilUsuario();
    if (perfil && perfil.admin_id) {
      window.adminIdActual = perfil.admin_id;
      window.rolActual = perfil.rol;
      console.log('✓ Admin ID cargado:', window.adminIdActual);
    }
  }

  window.location.href = "../index.html";
}

// ========== FORGOT PASSWORD FUNCTIONALITY ==========
const forgotPasswordBtn = document.getElementById('forgot-password-btn');
const forgotPasswordModal = document.getElementById('forgot-password-modal');
const forgotPasswordForm = document.getElementById('forgot-password-form');
const forgotPasswordCancel = document.getElementById('forgot-password-cancel');
const forgotPasswordMessage = document.getElementById('forgot-password-message');
const forgotEmailInput = document.getElementById('forgot-email');

if (forgotPasswordBtn) {
  forgotPasswordBtn.addEventListener('click', () => {
    forgotPasswordModal.style.display = 'flex';
    forgotPasswordMessage.style.display = 'none';
    forgotEmailInput.value = '';
  });
}

if (forgotPasswordCancel) {
  forgotPasswordCancel.addEventListener('click', () => {
    forgotPasswordModal.style.display = 'none';
  });
}

// Cerrar modal al hacer click fuera
if (forgotPasswordModal) {
  forgotPasswordModal.addEventListener('click', (e) => {
    if (e.target === forgotPasswordModal) {
      forgotPasswordModal.style.display = 'none';
    }
  });
}

async function handleForgotPassword(event) {
  event.preventDefault();

  const email = document.getElementById('forgot-email').value.trim();

  if (!email) {
    showForgotPasswordMessage('Por favor ingresa tu correo electrónico', 'error');
    return;
  }

  try {
    // Determinar la URL de redirección correcta
    // Si estamos en pages/login.html, la URL base es ../pages/reset-password.html
    const baseUrl = window.location.origin;
    const pathArray = window.location.pathname.split('/').filter(Boolean);
    
    // Reconstruir la ruta correcta para reset-password.html
    let redirectUrl;
    if (pathArray.includes('pages')) {
      // Si estamos en /pages/, la ruta es /pages/reset-password.html
      redirectUrl = baseUrl + '/pages/reset-password.html';
    } else {
      // Si estamos en la raíz, la ruta es /pages/reset-password.html
      redirectUrl = baseUrl + '/pages/reset-password.html';
    }

    console.log('Redirect URL:', redirectUrl);

    // Enviar email de recuperación usando Supabase
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl
    });

    if (error) {
      console.error('Error:', error);
      if (error.message.includes('not registered')) {
        showForgotPasswordMessage('Este correo no está registrado en el sistema', 'error');
      } else {
        showForgotPasswordMessage('Error al enviar el correo. Por favor intenta de nuevo', 'error');
      }
      return;
    }

    showForgotPasswordMessage('Se ha enviado un enlace de recuperación a tu correo electrónico', 'success');
    
    // Cerrar modal después de 3 segundos
    setTimeout(() => {
      forgotPasswordModal.style.display = 'none';
    }, 3000);

  } catch (error) {
    console.error('Error:', error);
    showForgotPasswordMessage('Error al procesar la solicitud', 'error');
  }
}

function showForgotPasswordMessage(message, type) {
  forgotPasswordMessage.textContent = message;
  forgotPasswordMessage.style.display = 'block';
  
  if (type === 'success') {
    forgotPasswordMessage.style.background = 'linear-gradient(135deg, rgba(34, 197, 94, 0.1) 0%, rgba(200, 255, 200, 0.08) 100%)';
    forgotPasswordMessage.style.borderColor = 'var(--ok)';
    forgotPasswordMessage.style.color = 'var(--ok)';
  } else {
    forgotPasswordMessage.style.background = 'linear-gradient(135deg, rgba(255, 56, 56, 0.1) 0%, rgba(255, 200, 200, 0.08) 100%)';
    forgotPasswordMessage.style.borderColor = 'var(--danger)';
    forgotPasswordMessage.style.color = 'var(--danger)';
  }
}

if (forgotPasswordForm) {
  forgotPasswordForm.addEventListener('submit', handleForgotPassword);
}

// ========== SESSION CHECK FUNCTIONALITY ==========
async function checkUserSession() {
  try {
    const { data, error } = await supabaseClient.auth.getSession();
    
    if (error || !data.session) {
      // No hay sesión iniciada, redirigir a login
      window.location.href = '../pages/login.html';
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Error checking session:', error);
    window.location.href = '../pages/login.html';
    return false;
  }
}