// ========== SISTEMA DE NAVEGACIÓN CON CONTROL DE PERMISOS ==========

class NavigationController {
  constructor() {
    this.sistemaPermisos = new SistemaPermisos();
    this.permisosDisponibles = {
      can_view_movements: { label: 'Movimientos', icon: '📋', url: './pages/movements.html' },
      can_export: { label: 'Exportar', icon: '📊', url: './pages/pricing.html' },
      can_edit_prices: { label: 'Precios', icon: '💰', url: './pages/pricing.html' },
      can_manage_users: { label: 'Usuarios', icon: '👥', url: './pages/admin-panel.html' }
    };
  }

  /**
   * Inicializar el controlador de navegación
   */
  async inicializar() {
    try {
      // Cargar perfil del usuario
      await this.sistemaPermisos.cargarPerfilUsuario();
      
      // Si es admin, mostrar panel de admin
      if (this.sistemaPermisos.esAdmin()) {
        this.mostrarBotonAdmin();
        return;
      }

      // Si es vendedor, mostrar solo opciones habilitadas
      if (this.sistemaPermisos.esVendedor()) {
        this.actualizarMenuVendedor();
        this.protegerAccesoVendedor();
      }
    } catch (error) {
      console.error('Error inicializando navegación:', error);
    }
  }

  /**
   * Actualizar el menú para mostrar solo opciones del vendedor
   */
  actualizarMenuVendedor() {
    const permisos = this.sistemaPermisos.obtenerPermisos();
    
    // Ocultar botón de movimientos si no tiene permiso
    const btnMovements = document.getElementById('btn-movements');
    if (btnMovements) {
      btnMovements.style.display = permisos.can_view_movements ? 'block' : 'none';
    }

    // Ocultar botón de precios si no tiene permiso
    const btnPricing = document.getElementById('btn-pricing');
    if (btnPricing) {
      btnPricing.style.display = permisos.can_edit_prices ? 'block' : 'none';
    }

    // Ocultar botón de admin (nunca debería verse para vendedor)
    const btnAdminPanel = document.getElementById('btn-admin-panel');
    if (btnAdminPanel) {
      btnAdminPanel.style.display = 'none';
    }

    // Actualizar menú de settings si existe
    this.actualizarMenuSettings(permisos);
  }

  /**
   * Actualizar menú de settings con opciones según permisos
   */
  actualizarMenuSettings(permisos) {
    const settingsDropdown = document.getElementById('settings-dropdown');
    if (!settingsDropdown) return;

    // Opción de Cambiar contraseña (siempre disponible)
    let html = '<div class="user-email-item" id="user-email"></div>';
    html += '<button class="dropdown-item" id="btn-change-password">Cambiar contraseña</button>';

    // Opción de Exportar (si tiene permiso)
    if (permisos.can_export) {
      html += '<button class="dropdown-item" id="btn-export" onclick="alert(\'Función de exportar en desarrollo\')">📊 Exportar Datos</button>';
    }

    // Siempre mostrar cerrar sesión
    html += '<button class="dropdown-item logout-item" id="btn-logout">Cerrar sesión</button>';

    settingsDropdown.innerHTML = html;
  }

  /**
   * Mostrar botón de admin
   */
  mostrarBotonAdmin() {
    const btnAdminPanel = document.getElementById('btn-admin-panel');
    if (btnAdminPanel) {
      btnAdminPanel.style.display = 'block';
    }
  }

  /**
   * Proteger acceso a páginas según permisos
   */
  async protegerAccesoVendedor() {
    // Obtener la página actual desde la URL
    const url = window.location.pathname;
    const permisos = this.sistemaPermisos.obtenerPermisos();

    // Proteger acceso a movimientos
    if (url.includes('movements.html') && !permisos.can_view_movements) {
      this.bloquearAcceso('No tienes permiso para ver movimientos');
      return;
    }

    // Proteger acceso a precios
    if (url.includes('pricing.html') && !permisos.can_edit_prices && !permisos.can_export) {
      this.bloquearAcceso('No tienes permiso para ver precios');
      return;
    }

    // Proteger acceso a admin
    if (url.includes('admin-panel.html')) {
      if (!this.sistemaPermisos.esAdmin()) {
        this.bloquearAcceso('Acceso denegado: Esta página solo es para administradores');
        return;
      }
    }
  }

  /**
   * Bloquear acceso mostrando mensaje
   */
  bloquearAcceso(mensaje) {
    document.body.innerHTML = `
      <div style="
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        background: var(--bg);
        color: var(--danger);
        font-size: 1.2rem;
        text-align: center;
        padding: 2rem;
        font-family: var(--font-mono);
      ">
        <div>
          <div style="font-size: 3rem; margin-bottom: 1rem;">🔒</div>
          <div>${mensaje}</div>
          <button onclick="window.location.href='../index.html'" style="
            margin-top: 2rem;
            padding: 0.75rem 1.5rem;
            background: var(--accent);
            color: var(--bg);
            border: none;
            border-radius: var(--radius);
            cursor: pointer;
            font-weight: 600;
          ">Ir al Inicio</button>
        </div>
      </div>
    `;
  }

  /**
   * Mostrar indicador de permisos en el UI (para debug)
   */
  mostrarIndicadorPermisos() {
    const permisos = this.sistemaPermisos.obtenerPermisos();
    console.log('📋 Permisos disponibles:', {
      'Ver Movimientos': permisos.can_view_movements,
      'Exportar': permisos.can_export,
      'Editar Precios': permisos.can_edit_prices,
      'Gestionar Usuarios': permisos.can_manage_users
    });
  }
}

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', async () => {
  const navController = new NavigationController();
  await navController.inicializar();
  navController.mostrarIndicadorPermisos();
});
