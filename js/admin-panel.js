let vendedoresActuales = [];
let vendedoresEliminados = [];
let vendedorSeleccionado = null;
let permisoSeleccionados = {};
let vendedorRestaurarId = null;
let vendedorRestaurarEmail = null;

// Funciones helper para controlar modales y overlay
function abrirModal(modalId) {
  const modal = document.getElementById(modalId);
  const overlay = document.getElementById('modal-overlay');
  if (modal) modal.classList.add('open');
  if (overlay) overlay.classList.add('open');
}

function cerrarModal(modalId) {
  const modal = document.getElementById(modalId);
  const overlay = document.getElementById('modal-overlay');
  if (modal) modal.classList.remove('open');
  
  // Verificar si hay algún modal abierto
  const modalosAbiertos = document.querySelectorAll('.modal.open');
  if (modalosAbiertos.length === 0 && overlay) {
    overlay.classList.remove('open');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  if (typeof sistemaPermisos !== 'undefined') {
    await sistemaPermisos.cargarPerfilUsuario();
    if (!sistemaPermisos.esAdmin()) {
      alert('No tienes permiso para acceder a esta página');
      window.location.href = '../index.html';
      return;
    }
  }

  inicializarPanel();
  cargarEmailUsuario();
});

async function cargarEmailUsuario() {
  try {
    const { data } = await window.supabaseClient.auth.getSession();
    if (data.session?.user?.email) {
      const el = document.getElementById('user-email');
      if (el) el.textContent = data.session.user.email;
    }
  } catch (error) {
    console.error('Error cargando email:', error);
  }
}

async function inicializarPanel() {
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', cambiarTab);
  });

  const form = document.getElementById('create-vendor-form');
  if (form) form.addEventListener('submit', handleCrearVendedor);

  // Agregar listener al overlay para cerrar modales
  const overlay = document.getElementById('modal-overlay');
  if (overlay) {
    overlay.addEventListener('click', cerrarTodosLosModales);
  }

  document.getElementById('close-modal-btn')?.addEventListener('click', cerrarEditPermisosModal);
  document.getElementById('btn-cancel-modal')?.addEventListener('click', cerrarEditPermisosModal);
  document.getElementById('btn-save-permisos')?.addEventListener('click', guardarPermisos);

  document.getElementById('close-estado-modal-btn')?.addEventListener('click', cerrarChangeEstadoModal);
  document.getElementById('btn-cancel-estado')?.addEventListener('click', cerrarChangeEstadoModal);
  document.getElementById('btn-confirm-estado')?.addEventListener('click', confirmarCambioEstado);

  document.getElementById('close-delete-modal-btn')?.addEventListener('click', cerrarConfirmarEliminarModal);
  document.getElementById('btn-cancel-delete')?.addEventListener('click', cerrarConfirmarEliminarModal);
  document.getElementById('btn-confirm-delete')?.addEventListener('click', confirmarEliminarVendedor);

  document.getElementById('close-restore-modal-btn')?.addEventListener('click', cerrarConfirmarRestaurarModal);
  document.getElementById('btn-cancel-restore')?.addEventListener('click', cerrarConfirmarRestaurarModal);
  document.getElementById('btn-confirm-restore')?.addEventListener('click', confirmarRestaurarVendedor);

  const btnLogout = document.getElementById('btn-logout');
  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      await window.supabaseClient.auth.signOut();
      window.location.href = '../pages/login.html';
    });
  }

  const btnBackHome = document.getElementById('btn-back-home');
  if (btnBackHome) {
    btnBackHome.addEventListener('click', () => {
      window.location.href = '../index.html';
    });
  }

  await Promise.all([cargarVendedores(), cargarVendedoresEliminados()]);
}

// Función para cerrar todos los modales
function cerrarTodosLosModales() {
  document.querySelectorAll('.modal.open').forEach(modal => {
    modal.classList.remove('open');
  });
  const overlay = document.getElementById('modal-overlay');
  if (overlay) overlay.classList.remove('open');
}

// Event delegation para los botones de editar y cambiar estado
document.addEventListener('click', (e) => {
  // Botón de editar permisos
  if (e.target.closest('.btn-edit')) {
    const btn = e.target.closest('.btn-edit');
    const vendedorId = btn.dataset.vendorId;
    const vendedorEmail = btn.dataset.vendorEmail;
    const permisos = JSON.parse(btn.dataset.permisos || '{}');
    abrirEditPermisosModal(vendedorId, vendedorEmail, permisos);
  }

  // Botón de cambiar estado
  if (e.target.closest('.btn-toggle')) {
    const btn = e.target.closest('.btn-toggle');
    const vendedorId = btn.dataset.vendorId;
    const vendedorEstado = btn.dataset.vendorEstado;
    abrirChangeEstadoModal(vendedorId, vendedorEstado);
  }

  // Botón de eliminar vendedor
  if (e.target.closest('.btn-delete')) {
    const btn = e.target.closest('.btn-delete');
    const vendedorId = btn.dataset.vendorId;
    const vendedorEmail = btn.dataset.vendorEmail;
    abrirConfirmarEliminarModal(vendedorId, vendedorEmail);
  }

  // Botón de restaurar vendedor
  if (e.target.closest('.btn-restore')) {
    const btn = e.target.closest('.btn-restore');
    const vendedorId = btn.dataset.vendorId;
    const vendedorEmail = btn.dataset.vendorEmail;
    abrirConfirmarRestaurarModal(vendedorId, vendedorEmail);
  }
});

// ========== TABS ==========
function cambiarTab(e) {
  const tabName = e.target.dataset.tab;

  // Remover clase activa de todos los tabs
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.classList.remove('active');
  });
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.remove('active');
  });

  // Agregar clase activa al tab seleccionado
  e.target.classList.add('active');
  document.getElementById(`tab-${tabName}`).classList.add('active');

  // Si es la tab de gestionar, cargar vendedores
  if (tabName === 'manage') {
    cargarVendedores();
  }

  // Si es la tab de eliminados, cargar vendedores eliminados
  if (tabName === 'deleted') {
    cargarVendedoresEliminados();
  }
}

async function handleCrearVendedor(e) {
  e.preventDefault();

  const email = document.getElementById('new-vendor-email').value.trim();
  const password = document.getElementById('new-vendor-password').value.trim();
  const btnSubmit = e.target.querySelector('button[type="submit"]');

  if (!email || !password) {
    mostrarMensaje('Completa todos los campos', 'error');
    return;
  }

  if (password.length < 6) {
    mostrarMensaje('La contraseña debe tener al menos 6 caracteres', 'error');
    return;
  }

  try {
    btnSubmit.disabled = true;
    mostrarMensaje('Creando vendedor...', 'info');

    // Obtener el token de sesión para autenticación
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session?.access_token) {
      throw new Error('No hay sesión activa');
    }

    // Llamar a la Edge Function
    const response = await fetch(
      `${window.supabaseClient.supabaseUrl}/functions/v1/create-vendor`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          email: email,
          password: password,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const mensajeError = data.details ? `${data.error} - ${data.details}` : data.error;
      throw new Error(mensajeError || 'Error al crear vendedor');
    }

    // Insertar o actualizar el perfil del vendedor
    const userId = data.user.id;
    const { data: { user: adminUser } } = await window.supabaseClient.auth.getUser();
    
    const { error: profileError } = await window.supabaseClient
      .from('profiles')
      .upsert([{
        id: userId,
        email: email,
        rol: 'vendedor',
        created_by: adminUser?.id || null,
        admin_id: adminUser?.id || null,
        permisos: {
          can_view_movements: true,
          can_export: false,
          can_edit_prices: false,
          can_manage_users: false,
        },
        estado: 'activo',
      }]);

    if (profileError) throw new Error('Error al crear perfil: ' + profileError.message);

    document.getElementById('create-vendor-form').reset();
    mostrarMensaje('✓ Vendedor creado correctamente', 'success');
    await cargarVendedores();
  } catch (error) {
    console.error('Error creando vendedor:', error);
    mostrarMensaje('Error: ' + (error.message || 'No se pudo crear el vendedor'), 'error');
  } finally {
    btnSubmit.disabled = false;
  }
}

async function cargarVendedores() {
  try {
    // Obtener el ID del admin actual
    const { data: { user } } = await window.supabaseClient.auth.getUser();
    if (!user) {
      console.error('No hay usuario autenticado');
      return;
    }

    // Obtener solo los vendedores creados por este admin (excluir eliminados)
    const { data: vendedores, error } = await window.supabaseClient
      .from('profiles')
      .select('*')
      .eq('rol', 'vendedor')
      .eq('created_by', user.id)
      .neq('estado', 'eliminado')
      .order('created_at', { ascending: false });

    if (error) throw error;

    vendedoresActuales = vendedores || [];

    const container = document.getElementById('vendors-list-container');
    if (!container) return;

    if (vendedoresActuales.length === 0) {
      container.innerHTML = '<div class="empty-state"><p>No hay vendedores registrados aún</p></div>';
      return;
    }

    let html = `
      <div class="vendors-table-container">
        <table class="vendors-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Estado</th>
              <th>Permisos</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
    `;

    vendedoresActuales.forEach((v, idx) => {
      const permisoJson = JSON.stringify(v.permisos || {});
      html += `
        <tr data-vendor-id="${v.id}">
          <td class="vendor-email">${escapeHtml(v.email)}</td>
          <td><span class="vendor-estado ${v.estado}">${v.estado}</span></td>
          <td><div class="vendor-permisos">${generarPermisosHtml(v.permisos)}</div></td>
          <td>
            <div class="vendor-actions">
              <button class="btn btn-ghost btn-action btn-edit" data-vendor-id="${v.id}" data-vendor-email="${escapeHtml(v.email)}" data-permisos='${permisoJson}' title="Editar Permisos">✏️ Editar</button>
              <button class="btn btn-ghost btn-action btn-toggle" data-vendor-id="${v.id}" data-vendor-estado="${v.estado}" title="Cambiar Estado">⚙️ Estado</button>
              <button class="btn btn-ghost btn-action btn-delete" data-vendor-id="${v.id}" data-vendor-email="${escapeHtml(v.email)}" title="Eliminar">🗑️ Eliminar</button>
            </div>
          </td>
        </tr>
      `;
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
  } catch (error) {
    console.error('Error cargando vendedores:', error);
    mostrarMensaje('Error al cargar vendedores', 'error');
  }
}

// ========== CARGAR VENDEDORES ELIMINADOS ==========
async function cargarVendedoresEliminados() {
  try {
    const { data } = await window.supabaseClient.auth.getSession();
    if (!data.session?.user?.id) return;

    const user = data.session.user;

    const { data: vendedores, error } = await window.supabaseClient
      .from('profiles')
      .select('*')
      .eq('rol', 'vendedor')
      .eq('created_by', user.id)
      .eq('estado', 'eliminado')
      .order('deleted_at', { ascending: false });

    if (error) throw error;

    vendedoresEliminados = vendedores || [];

    const container = document.getElementById('deleted-vendors-list-container');
    if (!container) return;

    if (vendedoresEliminados.length === 0) {
      container.innerHTML = '<div class="empty-state"><p>No hay vendedores eliminados</p></div>';
      return;
    }

    let html = `
      <div class="vendors-table-container">
        <table class="vendors-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Eliminado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
    `;

    vendedoresEliminados.forEach(v => {
      const deletedDate = v.deleted_at ? new Date(v.deleted_at).toLocaleDateString() : '-';
      html += `
        <tr>
          <td>${escapeHtml(v.email)}</td>
          <td>${deletedDate}</td>
          <td class="action-buttons">
            <button class="btn btn-action btn-restore" data-vendor-id="${v.id}" data-vendor-email="${escapeHtml(v.email)}">
              ↩️ Restaurar
            </button>
          </td>
        </tr>
      `;
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
  } catch (error) {
    console.error('Error cargando vendedores eliminados:', error);
    mostrarMensaje('Error al cargar vendedores eliminados', 'error');
  }
}

// ========== GENERAR HTML DE PERMISOS ==========
function generarPermisosHtml(permisos) {
  const permisosMap = {
    can_view_movements: 'Ver Movimientos',
    can_export: 'Exportar',
    can_edit_prices: 'Editar Precios',
    can_manage_users: 'Gestionar Usuarios'
  };

  let html = '';
  for (const [key, label] of Object.entries(permisosMap)) {
    const estado = permisos?.[key] === true ? '' : ' off';
    html += `<span class="permiso-badge${estado}">${label}</span>`;
  }

  return html;
}

// ========== MODAL EDITAR PERMISOS ==========
function abrirEditPermisosModal(vendedorId, vendedorEmail, permisos) {
  vendedorSeleccionado = vendedorId;
  permisoSeleccionados = { ...permisos };

  document.getElementById('modal-vendor-email').textContent = escapeHtml(vendedorEmail);

  // Cargar checkboxes de permisos
  const permisosMap = {
    can_view_movements: 'Ver Movimientos',
    can_export: 'Exportar',
    can_edit_prices: 'Editar Precios',
    can_manage_users: 'Gestionar Usuarios'
  };

  let html = '';
  for (const [key, label] of Object.entries(permisosMap)) {
    const checked = permisos?.[key] === true ? 'checked' : '';
    html += `
      <div class="permiso-item">
        <input type="checkbox" id="permiso-${key}" ${checked} onchange="togglePermiso('${key}')">
        <label for="permiso-${key}">${label}</label>
      </div>
    `;
  }

  document.getElementById('permisos-list').innerHTML = html;

  // Abrir modal
  abrirModal('edit-permisos-modal');
}

function cerrarEditPermisosModal() {
  cerrarModal('edit-permisos-modal');
}

function togglePermiso(permiso) {
  const checkbox = document.getElementById(`permiso-${permiso}`);
  permisoSeleccionados[permiso] = checkbox.checked;
}

async function guardarPermisos() {
  if (!vendedorSeleccionado) return;

  try {
    const btn = document.getElementById('btn-save-permisos');
    btn.disabled = true;

    const { error } = await window.supabaseClient
      .from('profiles')
      .update({ permisos: permisoSeleccionados })
      .eq('id', vendedorSeleccionado);

    if (error) throw error;

    mostrarMensaje('✓ Permisos actualizados', 'success');
    cerrarEditPermisosModal();
    await cargarVendedores();
  } catch (error) {
    console.error('Error:', error);
    mostrarMensaje('Error al actualizar permisos', 'error');
  }
}

let vendedorEstadoActual = null;

let vendedorEliminarId = null;
let vendedorEliminarEmail = null;

function abrirChangeEstadoModal(vendedorId, estadoActual) {
  vendedorSeleccionado = vendedorId;
  vendedorEstadoActual = estadoActual;
  abrirModal('change-estado-modal');
}

function cerrarChangeEstadoModal() {
  cerrarModal('change-estado-modal');
}

async function confirmarCambioEstado() {
  if (!vendedorSeleccionado) return;

  try {
    const btn = document.getElementById('btn-confirm-estado');
    btn.disabled = true;

    const nuevoEstado = vendedorEstadoActual === 'activo' ? 'inactivo' : 'activo';

    const { error } = await window.supabaseClient
      .from('profiles')
      .update({ estado: nuevoEstado })
      .eq('id', vendedorSeleccionado);

    if (error) throw error;

    mostrarMensaje(`✓ Estado cambiado a ${nuevoEstado}`, 'success');
    cerrarChangeEstadoModal();
    await cargarVendedores();
  } catch (error) {
    console.error('Error:', error);
    mostrarMensaje('Error al cambiar estado', 'error');
  }
}

// ========== ELIMINAR VENDEDOR ==========
function abrirConfirmarEliminarModal(vendedorId, vendedorEmail) {
  vendedorEliminarId = vendedorId;
  vendedorEliminarEmail = vendedorEmail;
  
  const modal = document.getElementById('delete-vendedor-modal');
  if (!modal) {
    console.error('Modal de eliminar no encontrado');
    return;
  }
  
  const emailEl = modal.querySelector('.modal-body p');
  if (emailEl) {
    emailEl.innerHTML = `¿Estás seguro de que deseas eliminar el vendedor <strong>${escapeHtml(vendedorEmail)}</strong>? Esta acción no se puede deshacer.`;
  }
  
  abrirModal('delete-vendedor-modal');
}

function cerrarConfirmarEliminarModal() {
  cerrarModal('delete-vendedor-modal');
}

async function confirmarEliminarVendedor() {
  if (!vendedorEliminarId) return;

  try {
    const btn = document.getElementById('btn-confirm-delete');
    if (btn) btn.disabled = true;

    // Soft delete: marcar como eliminado en lugar de borrar
    const { error } = await window.supabaseClient
      .from('profiles')
      .update({ 
        estado: 'eliminado',
        deleted_at: new Date().toISOString()
      })
      .eq('id', vendedorEliminarId);

    if (error) throw error;

    mostrarMensaje(`✓ Vendedor ${vendedorEliminarEmail} eliminado correctamente`, 'success');
    cerrarConfirmarEliminarModal();
    await Promise.all([cargarVendedores(), cargarVendedoresEliminados()]);
  } catch (error) {
    console.error('Error al eliminar:', error);
    mostrarMensaje('Error al eliminar vendedor', 'error');
  } finally {
    const btn = document.getElementById('btn-confirm-delete');
    if (btn) btn.disabled = false;
  }
}

// ========== RESTAURAR VENDEDOR ==========
function abrirConfirmarRestaurarModal(vendedorId, vendedorEmail) {
  vendedorRestaurarId = vendedorId;
  vendedorRestaurarEmail = vendedorEmail;
  
  const modal = document.getElementById('restore-vendedor-modal');
  if (!modal) {
    console.error('Modal de restaurar no encontrado');
    return;
  }
  
  const emailEl = modal.querySelector('.modal-body p');
  if (emailEl) {
    emailEl.innerHTML = `¿Deseas restaurar al vendedor <strong>${escapeHtml(vendedorEmail)}</strong>?`;
  }
  
  abrirModal('restore-vendedor-modal');
}

function cerrarConfirmarRestaurarModal() {
  cerrarModal('restore-vendedor-modal');
}

async function confirmarRestaurarVendedor() {
  if (!vendedorRestaurarId) return;

  try {
    const btn = document.getElementById('btn-confirm-restore');
    if (btn) btn.disabled = true;

    // Restaurar: cambiar estado a 'activo'
    const { error } = await window.supabaseClient
      .from('profiles')
      .update({ 
        estado: 'activo',
        deleted_at: null
      })
      .eq('id', vendedorRestaurarId);

    if (error) throw error;

    mostrarMensaje(`✓ Vendedor ${vendedorRestaurarEmail} restaurado correctamente`, 'success');
    cerrarConfirmarRestaurarModal();
    await Promise.all([cargarVendedores(), cargarVendedoresEliminados()]);
  } catch (error) {
    console.error('Error al restaurar:', error);
    mostrarMensaje('Error al restaurar vendedor', 'error');
  } finally {
    const btn = document.getElementById('btn-confirm-restore');
    if (btn) btn.disabled = false;
  }
}

// ========== UTILIDADES ==========
function mostrarMensaje(texto, tipo = 'success') {
  const messageEl = tipo === 'error' ? 
    document.getElementById('error-message') : 
    document.getElementById('success-message');

  messageEl.textContent = texto;
  messageEl.classList.add('show');

  if (tipo !== 'error') {
    setTimeout(() => {
      messageEl.classList.remove('show');
    }, 3000);
  }
}

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}
