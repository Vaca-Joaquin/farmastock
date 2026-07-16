document.addEventListener('DOMContentLoaded', () => {
  console.log('=== HEADER.JS INICIANDO ===');
  
  const btnSettings = document.getElementById('btn-settings');
  const settingsDropdown = document.getElementById('settings-dropdown');
  const btnLogout = document.getElementById('btn-logout');
  const btnChangePassword = document.getElementById('btn-change-password');
  const userEmail = document.getElementById('user-email');

  console.log('Elementos encontrados:', {
    btnSettings: !!btnSettings,
    settingsDropdown: !!settingsDropdown,
    btnLogout: !!btnLogout,
    btnChangePassword: !!btnChangePassword,
    userEmail: !!userEmail
  });

  // Modales
  const logoutModal = document.getElementById('logout-modal');
  const changePasswordModal = document.getElementById('change-password-modal');
  const modalOverlay = document.getElementById('modal-overlay');
  const btnCancelLogout = document.getElementById('btn-cancel-logout');
  const btnConfirmLogout = document.getElementById('btn-confirm-logout');
  const btnCancelChangePassword = document.getElementById('btn-cancel-change-password');
  const btnSavePassword = document.getElementById('btn-save-password');
  const changePasswordMessage = document.getElementById('change-password-message');
  const currentPasswordInput = document.getElementById('current-password');
  const newPasswordInput = document.getElementById('new-password');
  const confirmPasswordInput = document.getElementById('confirm-password');

  console.log('Modales encontrados:', {
    logoutModal: !!logoutModal,
    changePasswordModal: !!changePasswordModal,
    modalOverlay: !!modalOverlay,
    btnConfirmLogout: !!btnConfirmLogout
  });

  // Obtener y mostrar el email del usuario
  function cargarEmailUsuario() {
    try {
      if (!window.supabaseClient) {
        console.error('⚠️  Supabase no disponible');
        return;
      }

      window.supabaseClient.auth.getUser().then(({ data: { user }, error }) => {
        if (error) {
          console.error('❌ Error obteniendo usuario:', error);
          return;
        }
        
        if (!user?.email) {
          console.warn('❌ No hay email en user');
          return;
        }

        console.log('✓ User email encontrado:', user.email);
        
        if (userEmail) {
          userEmail.textContent = user.email;
          console.log('✓ Email mostrado en UI:', userEmail.textContent);
        } else {
          console.error('❌ userEmail element no encontrado');
        }
      }).catch(error => {
        console.error('❌ Error en promise:', error);
      });
    } catch (error) {
      console.error('❌ Error en cargarEmailUsuario:', error);
    }
  }

  // Cargar email al iniciar
  console.log('→ Llamando cargarEmailUsuario()');
  cargarEmailUsuario();

  // Abrir/cerrar menú de settings
  if (btnSettings) {
    console.log('→ Registrando listener para btn-settings');
    btnSettings.addEventListener('click', () => {
      console.log('🔔 CLICK en settings, dropdown:', settingsDropdown ? 'existe' : 'NO existe');
      if (settingsDropdown) {
        settingsDropdown.classList.toggle('open');
        console.log('✓ Toggled open class. Estado actual:', settingsDropdown.classList.contains('open'));
      }
    });
  } else {
    console.error('❌ btn-settings no encontrado');
  }

  // Cerrar menú cuando se hace clic fuera
  document.addEventListener('click', (e) => {
    if (settingsDropdown && !e.target.closest('.header-menu')) {
      settingsDropdown.classList.remove('open');
    }
  });

  // ========== CAMBIAR CONTRASEÑA ==========
  if (btnChangePassword) {
    console.log('→ Registrando listener para btn-change-password');
    btnChangePassword.addEventListener('click', () => {
      console.log('🔔 CLICK en cambiar contraseña');
      if (settingsDropdown) settingsDropdown.classList.remove('open');
      if (changePasswordModal) {
        changePasswordModal.classList.add('open');
        console.log('✓ changePasswordModal abierto');
        if (modalOverlay) {
          modalOverlay.classList.add('open');
          console.log('✓ modalOverlay abierto');
        }
        // Limpiar campos
        if (currentPasswordInput) currentPasswordInput.value = '';
        if (newPasswordInput) newPasswordInput.value = '';
        if (confirmPasswordInput) confirmPasswordInput.value = '';
        if (changePasswordMessage) changePasswordMessage.classList.add('hidden');
      } else {
        console.error('❌ changePasswordModal no encontrado');
      }
    });
  } else {
    console.error('❌ btn-change-password no encontrado');
  }

  if (btnCancelChangePassword) {
    console.log('→ Registrando listener para btn-cancel-change-password');
    btnCancelChangePassword.addEventListener('click', () => {
      console.log('🔔 CLICK en cancelar cambiar contraseña');
      if (changePasswordModal) changePasswordModal.classList.remove('open');
      if (modalOverlay) modalOverlay.classList.remove('open');
    });
  }

  if (btnSavePassword) {
    console.log('→ Registrando listener para btn-save-password');
    btnSavePassword.addEventListener('click', async () => {
      console.log('🔔 CLICK en guardar contraseña');
      const currentPassword = currentPasswordInput?.value?.trim() || '';
      const newPassword = newPasswordInput?.value?.trim() || '';
      const confirmPassword = confirmPasswordInput?.value?.trim() || '';

      // Validaciones
      if (!currentPassword) {
        mostrarMensajePassword('Ingresa tu contraseña actual', 'error');
        return;
      }

      if (!newPassword) {
        mostrarMensajePassword('Ingresa tu nueva contraseña', 'error');
        return;
      }

      if (newPassword.length < 6) {
        mostrarMensajePassword('La contraseña debe tener al menos 6 caracteres', 'error');
        return;
      }

      if (newPassword !== confirmPassword) {
        mostrarMensajePassword('Las contraseñas no coinciden', 'error');
        return;
      }

      try {
        if (btnSavePassword) btnSavePassword.disabled = true;

        const email = userEmail?.textContent?.trim();
        if (!email) {
          throw new Error('No se pudo obtener el email del usuario');
        }

        // Verificar contraseña actual
        const { error: signInError } = await window.supabaseClient.auth.signInWithPassword({
          email: email,
          password: currentPassword
        });

        if (signInError) {
          mostrarMensajePassword('La contraseña actual es incorrecta', 'error');
          if (btnSavePassword) btnSavePassword.disabled = false;
          return;
        }

        // Cambiar contraseña
        const { error: updateError } = await window.supabaseClient.auth.updateUser({
          password: newPassword
        });

        if (updateError) {
          throw updateError;
        }

        mostrarMensajePassword('✓ Contraseña actualizada correctamente', 'success');
        
        setTimeout(() => {
          if (changePasswordModal) changePasswordModal.classList.remove('open');
          if (modalOverlay) modalOverlay.classList.remove('open');
        }, 1500);
      } catch (error) {
        console.error('Error al cambiar contraseña:', error);
        mostrarMensajePassword('Error: ' + (error?.message || 'Intenta de nuevo'), 'error');
      } finally {
        if (btnSavePassword) btnSavePassword.disabled = false;
      }
    });
  }

  function mostrarMensajePassword(texto, tipo = 'success') {
    if (!changePasswordMessage) return;
    changePasswordMessage.textContent = texto;
    changePasswordMessage.className = `form-message ${tipo}`;
    changePasswordMessage.classList.remove('hidden');

    if (tipo === 'success') {
      setTimeout(() => {
        if (changePasswordMessage) changePasswordMessage.classList.add('hidden');
      }, 3000);
    }
  }

  // ========== TOGGLE PASSWORD VISIBILITY ==========
  const toggleCurrentPassword = document.getElementById('toggle-current-password');
  const toggleNewPassword = document.getElementById('toggle-new-password');
  const toggleConfirmPassword = document.getElementById('toggle-confirm-password');

  function setupPasswordToggle(toggleButton, inputElement) {
    if (!toggleButton || !inputElement) return;
    toggleButton.addEventListener('click', (e) => {
      e.preventDefault();
      const type = inputElement.getAttribute('type');
      if (type === 'password') {
        inputElement.setAttribute('type', 'text');
        toggleButton.textContent = '👁‍🗨';
      } else {
        inputElement.setAttribute('type', 'password');
        toggleButton.textContent = '👁';
      }
    });
  }

  setupPasswordToggle(toggleCurrentPassword, currentPasswordInput);
  setupPasswordToggle(toggleNewPassword, newPasswordInput);
  setupPasswordToggle(toggleConfirmPassword, confirmPasswordInput);

  // ========== CERRAR SESIÓN ==========
  if (btnLogout) {
    console.log('→ Registrando listener para btn-logout');
    btnLogout.addEventListener('click', () => {
      console.log('🔔 CLICK en cerrar sesión');
      if (settingsDropdown) settingsDropdown.classList.remove('open');
      if (logoutModal) {
        logoutModal.classList.add('open');
        console.log('✓ logoutModal abierto');
      }
      if (modalOverlay) {
        modalOverlay.classList.add('open');
        console.log('✓ modalOverlay abierto');
      }
    });
  } else {
    console.error('❌ btn-logout no encontrado');
  }

  if (btnCancelLogout) {
    console.log('→ Registrando listener para btn-cancel-logout');
    btnCancelLogout.addEventListener('click', () => {
      console.log('🔔 CLICK en cancelar logout');
      if (logoutModal) logoutModal.classList.remove('open');
      if (modalOverlay) modalOverlay.classList.remove('open');
    });
  }

  if (btnConfirmLogout) {
    console.log('→ Registrando listener para btn-confirm-logout');
    btnConfirmLogout.addEventListener('click', async () => {
      console.log('🔔 CLICK en confirmar logout');
      try {
        if (btnConfirmLogout) btnConfirmLogout.disabled = true;
        const { error } = await window.supabaseClient.auth.signOut();
        if (error) throw error;
        console.log('✓ Logout successful');
        const basePath = window.location.pathname.includes('/pages/') ? '../pages/' : './pages/';
        window.location.href = basePath + 'login.html';
      } catch (error) {
        console.error('Error al cerrar sesión:', error);
        alert('Error al cerrar sesión');
        if (btnConfirmLogout) btnConfirmLogout.disabled = false;
      }
    });
  }

  // Cerrar modales al hacer clic en el overlay
  if (modalOverlay) {
    console.log('→ Registrando listener para modalOverlay');
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) {
        if (logoutModal) logoutModal.classList.remove('open');
        if (changePasswordModal) changePasswordModal.classList.remove('open');
        modalOverlay.classList.remove('open');
        console.log('✓ Modales cerrados');
      }
    });
  }

  console.log('=== HEADER.JS COMPLETADO ===');
});
