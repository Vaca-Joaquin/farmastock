// ========== CONFIGURACIÓN ==========
let medicamentos = [];
let filteredMedicamentos = [];
let currentSort = { column: null, order: 'asc' };
let editingId = null;
let cantidadAnteriorEdit = null;
let adminIdActual = null; // Admin ID del usuario actual (para filtrar inventario por farmacia)

const DIAS_VENCE_PRONTO = 90; // 3 meses
const DIAS_VENCIENDO = 30; // 1 mes

// ========== ELEMENTOS DEL DOM ==========
const medTable = document.getElementById('med-tbody');
const medCount = document.getElementById('med-count');
const tableTitle = document.getElementById('table-title');
const emptyState = document.getElementById('empty-state');
const statusBar = document.getElementById('status-bar');
const notification = document.getElementById('notification');

// Formulario agregar
const inputName = document.getElementById('med-name');
const inputDrug = document.getElementById('med-drug');
const inputQty = document.getElementById('med-qty');
const inputDate = document.getElementById('med-date');
const inputProvider = document.getElementById('med-provider');
const inputPriceBuy = document.getElementById('med-price-buy');
const inputPriceSell = document.getElementById('med-price-sell');
const btnAdd = document.getElementById('btn-add');
const formMessage = document.getElementById('form-message');

// Autocompletado
const autocompleteNameList = document.getElementById('autocomplete-name');
const autocompleteDrugList = document.getElementById('autocomplete-drug');
const autocompleteProviderList = document.getElementById('autocomplete-provider');

// Filtros
const filterName = document.getElementById('filter-name');
const filterDrug = document.getElementById('filter-drug');
const filterStatus = document.getElementById('filter-status');
const filterMonth = document.getElementById('filter-month');
const filterProvider = document.getElementById('filter-provider');
const btnClear = document.getElementById('btn-clear');

// Modales
const deleteModal = document.getElementById('delete-modal');
const editModal = document.getElementById('edit-modal');
const modalOverlay = document.getElementById('modal-overlay');
const editName = document.getElementById('edit-name');
const editDrug = document.getElementById('edit-drug');
const editQty = document.getElementById('edit-qty');
const editQtySlider = document.getElementById('edit-qty-slider');
const editQtyDisplay = document.getElementById('edit-qty-display');
const editDate = document.getElementById('edit-date');
const editProvider = document.getElementById('edit-provider');
const editPriceBuy = document.getElementById('edit-price-buy');
const editPriceSell = document.getElementById('edit-price-sell');
const deleteMedName = document.getElementById('delete-med-name');
const btnCancelDelete = document.getElementById('btn-cancel-delete');
const btnConfirmDelete = document.getElementById('btn-confirm-delete');
const btnCancelEdit = document.getElementById('btn-cancel-edit');
const btnSaveEdit = document.getElementById('btn-save-edit');
const editMessage = document.getElementById('edit-message');

// Botones ordenamiento
const sortBtns = {
  name: document.getElementById('sort-name'),
  qty: document.getElementById('sort-qty'),
  date: document.getElementById('sort-date'),
  status: document.getElementById('sort-status'),
  price: document.getElementById('sort-price')
};

// ========== FUNCIONES AUXILIARES ==========
function parsearFecha(fechaString) {
  if (!fechaString) return null;
  // Extraer YYYY-MM (Supabase devuelve YYYY-MM-DD, pero solo usamos mes/año)
  const [year, month] = fechaString.substring(0, 7).split('-').map(Number);
  return new Date(year, month - 1, 1); // Crear Date con día 1
}

function formatearFecha(fecha) {
  if (!fecha) return '---';
  const date = parsearFecha(fecha);
  return date.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
}

function calcularEstado(fechaVencimiento) {
  if (!fechaVencimiento) return 'sin-fecha';

  const fecha = parsearFecha(fechaVencimiento);
  if (!fecha) return 'sin-fecha';
  
  const ultimoDia = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0);
  fecha.setHours(0, 0, 0, 0);
  ultimoDia.setHours(23, 59, 59, 999);

  const ahora = new Date();
  ahora.setHours(0, 0, 0, 0);

  if (ahora > ultimoDia) {
    return 'vencido';
  }

  const diasRestantes = Math.floor((ultimoDia - ahora) / (1000 * 60 * 60 * 24));

  if (diasRestantes <= DIAS_VENCIENDO) {
    return 'venciendo';
  } else if (diasRestantes <= DIAS_VENCE_PRONTO) {
    return 'vence-pronto';
  }

  return 'vigente';
}

function getEtiquetaEstado(estado) {
  const etiquetas = {
    'vigente': { texto: 'Vigente', color: '#00D9A3' },
    'vence-pronto': { texto: 'Vence Pronto', color: '#FFB800' },
    'venciendo': { texto: 'Venciendo', color: '#FF6B35' },
    'vencido': { texto: 'Vencido', color: '#FF3838' },
    'sin-fecha': { texto: 'Sin fecha', color: '#888' }
  };
  return etiquetas[estado] || etiquetas['sin-fecha'];
}

function mostrarMensaje(elemento, texto, tipo = 'success', duracion = 3000) {
  elemento.textContent = texto;
  elemento.className = `form-message ${tipo}`;
  elemento.classList.remove('hidden');

  if (duracion > 0) {
    setTimeout(() => {
      elemento.classList.add('hidden');
    }, duracion);
  }
}

function ocultarMensaje(elemento) {
  elemento.classList.add('hidden');
}

function mostrarNotificacion(texto, tipo = 'success', duracion = 3000) {
  notification.textContent = texto;
  notification.className = `notification notification-${tipo} show`;

  if (duracion > 0) {
    setTimeout(() => {
      notification.classList.remove('show');
    }, duracion);
  }
}

// ========== FUNCIONES DE MODAL ==========
function abrirModal(modal) {
  modal.classList.add('open');
  modalOverlay.classList.add('open');
}

function cerrarModal(modal) {
  modal.classList.remove('open');
  modalOverlay.classList.remove('open');
}

// ========== FUNCIONES DE BASE DE DATOS ==========
async function obtenerUsuario() {
  try {
    const { data } = await supabaseClient.auth.getSession();
    return data.session?.user?.id;
  } catch (error) {
    console.error('Error obteniendo usuario:', error);
    return null;
  }
}

// Get the admin_id for current user
async function obtenerAdminId() {
  try {
    const { data } = await supabaseClient.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) return null;

    // Get user's profile
    const { data: profile, error } = await supabaseClient
      .from('profiles')
      .select('id, rol, created_by, admin_id')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      console.error('Error getting user profile:', error);
      return null;
    }

    if (profile.rol === 'admin') {
      return profile.admin_id || userId;
    }

    if (profile.rol === 'vendedor') {
      return profile.admin_id || profile.created_by || null;
    }

    return profile.admin_id || profile.created_by || null;
  } catch (error) {
    console.error('Error in obtenerAdminId:', error);
    return null;
  }
}

// Registrar movimiento en la tabla movimientos
// tipo puede ser: 'nuevo', 'ingreso', 'salida', 'editado', 'eliminado'
async function registrarMovimiento(medicamentoId, cantidad, fechaVencimiento = null, tipo = 'ingreso') {
  try {
    const userId = await obtenerUsuario();
    if (!userId) {
      console.error('No se puede registrar movimiento sin usuario');
      return false;
    }

    const { error } = await supabaseClient
      .from('movimientos')
      .insert({
        user_id: userId,
        medicamento_id: medicamentoId,
        cantidad: cantidad,
        fecha_vencimiento: fechaVencimiento,
        tipo_movimiento: tipo
      });

    if (error) {
      console.error('Error registrando movimiento:', error);
      return false;
    }

    console.log(`✓ Movimiento registrado: medicamento ${medicamentoId}, cantidad ${cantidad}, tipo ${tipo}`);
    return true;
  } catch (error) {
    console.error('Error en registrarMovimiento:', error);
    return false;
  }
}

async function cargarMedicamentos() {
  try {
    // Get current user's admin_id
    const adminId = await obtenerAdminId();
    adminIdActual = adminId;
    if (!adminId) {
      console.error('No admin_id found for user. Verifica el perfil o la asignación de admin_id.');
      mostrarMensaje(formMessage, 'No se pudo determinar tu admin, contacta soporte', 'error', 0);
      medicamentos = [];
      filteredMedicamentos = [];
      actualizarFiltros();
      renderizarTabla();
      return;
    }

    // Build query: load medicamentos for this user's admin
    // Strict admin scoping: only load records that belong to this admin
    const { data, error } = await supabaseClient
      .from('medicamentos')
      .select('*')
      .is('eliminado', false)
      .eq('admin_id', adminId);

    if (error) throw error;

    medicamentos = data || [];
    filteredMedicamentos = [...medicamentos];
    actualizarFiltros();
    renderizarTabla();
  } catch (error) {
    console.error('Error cargando medicamentos:', error);
    mostrarMensaje(formMessage, 'Error al cargar medicamentos', 'error');
  }
}

async function agregarMedicamento() {
  const nombre = inputName.value.trim();
  const droga = inputDrug.value.trim();
  const cantidad = parseInt(inputQty.value);
  const fechaInput = inputDate.value;
  const proveedor = inputProvider.value.trim();
  const precioCom = parseFloat(inputPriceBuy.value) || null;
  const precioVta = parseFloat(inputPriceSell.value) || null;

  if (!nombre) {
    mostrarMensaje(formMessage, 'El nombre es requerido', 'error');
    return;
  }

  if (!cantidad || cantidad < 0) {
    mostrarMensaje(formMessage, 'La cantidad debe ser mayor a 0', 'error');
    return;
  }

  if (!fechaInput) {
    mostrarMensaje(formMessage, 'La fecha de vencimiento es requerida', 'error');
    return;
  }

  try {
    btnAdd.disabled = true;
    const adminId = await obtenerAdminId();
    if (!adminId) {
      mostrarMensaje(formMessage, 'No se pudo determinar tu admin, contacta soporte', 'error');
      btnAdd.disabled = false;
      return;
    }

    const fecha = fechaInput + '-01';

    // Search for existing medicamento with SAME admin scope
    const { data: existentes, error: searchError } = await supabaseClient
      .from('medicamentos')
      .select('id, cantidad')
      .eq('nombre', nombre)
      .eq('droga', droga || null)
      .eq('fecha_vencimiento', fecha)
      .eq('admin_id', adminId)  // ONLY SAME ADMIN
      .is('eliminado', false);

    if (searchError) throw searchError;

    let medicamentoId;

    if (existentes && existentes.length > 0) {
      const medicamentoExistente = existentes[0];
      medicamentoId = medicamentoExistente.id;
      const nuevaCantidad = medicamentoExistente.cantidad + cantidad;

      const { error: updateError } = await supabaseClient
        .from('medicamentos')
        .update({ cantidad: nuevaCantidad })
        .eq('id', medicamentoId);

      if (updateError) throw updateError;

      mostrarMensaje(formMessage, '✓ Cantidad agregada al medicamento existente', 'success');

      if (medicamentoId) {
        await registrarMovimiento(medicamentoId, cantidad, fecha, 'ingreso');
      }
    } else {
      const userContext = await getAdminIdForUser();
      if (!userContext) {
        mostrarMensaje(formMessage, 'Error de seguridad: No se pudo verificar tu acceso', 'error');
        btnAdd.disabled = false;
        return;
      }

      const { data, error } = await supabaseClient
        .from('medicamentos')
        .insert({
          nombre,
          droga: droga || null,
          cantidad,
          fecha_vencimiento: fecha,
          proveedor: proveedor || null,
          precio_compra: precioCom,
          precio_venta: precioVta,
          admin_id: userContext.adminId
        })
        .select();

      if (error) throw error;
      medicamentoId = data[0]?.id;
      mostrarMensaje(formMessage, '✓ Medicamento agregado correctamente', 'success');

      if (medicamentoId) {
        await registrarMovimiento(medicamentoId, cantidad, fecha, 'nuevo');
      }
    }

    inputName.value = '';
    inputDrug.value = '';
    inputQty.value = '';
    inputDate.value = '';
    inputProvider.value = '';
    inputPriceBuy.value = '';
    inputPriceSell.value = '';

    await cargarMedicamentos();
  } catch (error) {
    console.error('Error agregando medicamento:', error);
    mostrarMensaje(formMessage, 'Error al agregar medicamento', 'error', 0);
  } finally {
    btnAdd.disabled = false;
  }
}

async function guardarEdicion() {
  const nombre = editName.value.trim();
  const droga = editDrug.value.trim();
  const cantidad = parseInt(editQty.value);
  const fechaInput = editDate.value; // Formato: YYYY-MM
  const proveedor = editProvider.value.trim();
  const precioCom = parseFloat(editPriceBuy.value) || null;
  const precioVta = parseFloat(editPriceSell.value) || null;

  if (!nombre) {
    mostrarMensaje(editMessage, 'El nombre es requerido', 'error');
    return;
  }

  if (cantidad === null || cantidad === undefined || cantidad < 0) {
    mostrarMensaje(editMessage, 'La cantidad debe ser mayor o igual a 0', 'error');
    return;
  }

  // Mostrar alerta si la cantidad es 0
  if (cantidad === 0) {
    mostrarNotificacion(`⚠️ ${nombre} tiene cantidad 0`, 'error', 4000);
  }

  if (!fechaInput) {
    mostrarMensaje(editMessage, 'La fecha de vencimiento es requerida', 'error');
    return;
  }

  try {
    btnSaveEdit.disabled = true;
    
    // Convertir YYYY-MM a YYYY-MM-01 para tipo date
    const fecha = fechaInput + '-01';

    const userContext = await getAdminIdForUser();
    if (!userContext) {
      mostrarMensaje(editMessage, 'Error de seguridad', 'error');
      btnSaveEdit.disabled = false;
      return;
    }

    const { error } = await supabaseClient
      .from('medicamentos')
      .update({
        nombre,
        droga: droga || null,
        cantidad,
        fecha_vencimiento: fecha,
        proveedor: proveedor || null,
        precio_compra: precioCom,
        precio_venta: precioVta
      })
      .eq('id', editingId)
      .eq('admin_id', userContext.adminId);

    if (error) throw error;

    // Registrar movimiento si la cantidad cambió
    if (cantidadAnteriorEdit !== null && cantidad !== cantidadAnteriorEdit) {
      const diferencia = cantidad - cantidadAnteriorEdit;
      const tipo = diferencia > 0 ? 'ingreso' : 'salida';
      await registrarMovimiento(editingId, Math.abs(diferencia), fecha, tipo);
    }

    mostrarMensaje(editMessage, '✓ Medicamento actualizado', 'success');
    cerrarModal(editModal);
    await cargarMedicamentos();
  } catch (error) {
    console.error('Error actualizando medicamento:', error);
    mostrarMensaje(editMessage, 'Error al actualizar medicamento', 'error', 0);
  } finally {
    btnSaveEdit.disabled = false;
  }
}

async function eliminarMedicamento(id) {
  try {
    btnConfirmDelete.disabled = true;

    // Obtener cantidad actual del medicamento antes de eliminarlo
    const med = medicamentos.find(m => m.id === id);
    const cantidadActual = med?.cantidad || 0;
    const fechaVencimiento = med?.fecha_vencimiento || null;

    // IMPORTANTE: Registrar movimiento ANTES de marcar como eliminado
    // (de lo contrario falla la Foreign Key constraint)
    if (cantidadActual > 0) {
      const movimientoRegistrado = await registrarMovimiento(id, -cantidadActual, fechaVencimiento, 'eliminado');
      if (!movimientoRegistrado) {
        throw new Error('No se pudo registrar el movimiento de eliminación');
      }
    }

    // Soft delete: marcar como eliminado en lugar de borrar
    // Esto preserva todos los movimientos históricos del medicamento
    const userContext = await getAdminIdForUser();
    if (!userContext) {
      throw new Error('Error de seguridad');
    }

    const { error } = await supabaseClient
      .from('medicamentos')
      .update({ eliminado: true, fecha_eliminacion: new Date().toISOString() })
      .eq('id', id)
      .eq('admin_id', userContext.adminId);

    if (error) throw error;

    cerrarModal(deleteModal);
    await cargarMedicamentos();
    mostrarMensaje(formMessage, '✓ Medicamento eliminado', 'success');
  } catch (error) {
    console.error('Error eliminando medicamento:', error);
    mostrarMensaje(formMessage, 'Error al eliminar medicamento', 'error', 0);
  } finally {
    btnConfirmDelete.disabled = false;
  }
}

async function actualizarCantidad(id, nuevaCantidad, cantidadAnterior = null) {
  try {
    // Si no se proporciona cantidad anterior, obtenerla de la BD
    let cantidadAnt = cantidadAnterior;
    if (cantidadAnt === null) {
      const med = medicamentos.find(m => m.id === id);
      cantidadAnt = med?.cantidad || 0;
    }

    // Calcular diferencia
    const diferencia = nuevaCantidad - cantidadAnt;

    const { error } = await supabaseClient
      .from('medicamentos')
      .update({ cantidad: nuevaCantidad })
      .eq('id', id);

    if (error) throw error;

    // Registrar movimiento si hay diferencia
    if (diferencia !== 0) {
      const med = medicamentos.find(m => m.id === id);
      const fechaVencimiento = med?.fecha_vencimiento || null;
      const tipoMov = diferencia > 0 ? 'ingreso' : 'salida';
      await registrarMovimiento(id, diferencia, fechaVencimiento, tipoMov);
    }
  } catch (error) {
    console.error('Error actualizando cantidad:', error);
    mostrarMensaje(formMessage, 'Error al actualizar cantidad', 'error', 2000);
  }
}

// ========== FUNCIONES DE FILTRADO Y ORDENAMIENTO ==========
function obtenerNombresSugerencias() {
  const nombres = new Set(medicamentos.map(m => m.nombre).filter(Boolean));
  return Array.from(nombres).sort();
}

function obtenerDrogasSugerencias() {
  const drogas = new Set(medicamentos.map(m => m.droga).filter(Boolean));
  return Array.from(drogas).sort();
}

function obtenerProveedoresSugerencias() {
  const proveedores = new Set(medicamentos.map(m => m.proveedor).filter(Boolean));
  return Array.from(proveedores).sort();
}

function actualizarItemActivo(listElement, index) {
  const items = Array.from(listElement.querySelectorAll('.autocomplete-item'));
  items.forEach(item => item.classList.remove('active'));
  
  if (index >= 0 && index < items.length) {
    items[index].classList.add('active');
    items[index].scrollIntoView({ block: 'nearest' });
  }
}

function filtrarSugerencias(texto, sugerencias) {
  if (!texto.trim()) return [];
  const textoLower = texto.toLowerCase();
  return sugerencias.filter(sug => sug.toLowerCase().includes(textoLower));
}

function renderizarAutocompletado(listElement, sugerencias, texto) {
  listElement.innerHTML = '';
  
  const sugerenciasFiltrales = filtrarSugerencias(texto, sugerencias);
  
  if (sugerenciasFiltrales.length === 0) {
    return;
  }

  sugerenciasFiltrales.slice(0, 8).forEach(sug => {
    const item = document.createElement('div');
    item.className = 'autocomplete-item';
    item.dataset.value = sug;
    
    // Resaltar el texto que coincide
    const textoLower = texto.toLowerCase();
    const sugLower = sug.toLowerCase();
    const index = sugLower.indexOf(textoLower);
    
    if (index !== -1) {
      const antes = sug.substring(0, index);
      const coincidencia = sug.substring(index, index + texto.length);
      const despues = sug.substring(index + texto.length);
      item.innerHTML = `${antes}<mark>${coincidencia}</mark>${despues}`;
    } else {
      item.textContent = sug;
    }
    
    item.addEventListener('click', () => {
      if (listElement === autocompleteNameList) {
        inputName.value = sug;
        autocompleteNameList.innerHTML = '';
      } else if (listElement === autocompleteDrugList) {
        inputDrug.value = sug;
        autocompleteDrugList.innerHTML = '';
      }
    });
    
    listElement.appendChild(item);
  });
}

function actualizarFiltros() {
  const drugas = new Set(medicamentos.map(m => m.droga).filter(Boolean));
  filterDrug.innerHTML = '<option value="">Todas</option>';
  drugas.forEach(droga => {
    const option = document.createElement('option');
    option.value = droga;
    option.textContent = droga;
    filterDrug.appendChild(option);
  });

  const proveedores = new Set(medicamentos.map(m => m.proveedor).filter(Boolean));
  filterProvider.innerHTML = '<option value="">Todos</option>';
  proveedores.forEach(proveedor => {
    const option = document.createElement('option');
    option.value = proveedor;
    option.textContent = proveedor;
    filterProvider.appendChild(option);
  });
}

function aplicarFiltros() {
  const nombre = filterName.value.toLowerCase();
  const droga = filterDrug.value;
  const estado = filterStatus.value;
  const mes = filterMonth.value;
  const proveedor = filterProvider.value;

  filteredMedicamentos = medicamentos.filter(med => {
    const cumpleName = med.nombre.toLowerCase().includes(nombre);
    const cumpleDrug = !droga || med.droga === droga;
    const cumeStatus = !estado || calcularEstado(med.fecha_vencimiento) === estado;
    const cumeMonth = !mes || med.fecha_vencimiento?.startsWith(mes);
    const cumeProvider = !proveedor || (med.proveedor === proveedor);

    return cumpleName && cumpleDrug && cumeStatus && cumeMonth && cumeProvider;
  });

  renderizarTabla();
}

function limpiarFiltros() {
  filterName.value = '';
  filterDrug.value = '';
  filterStatus.value = '';
  filterMonth.value = '';
  filterProvider.value = '';
  filteredMedicamentos = [...medicamentos];
  currentSort = { column: null, order: 'asc' };
  renderizarTabla();
}

function ordenarTabla(columna) {
  if (currentSort.column === columna) {
    currentSort.order = currentSort.order === 'asc' ? 'desc' : 'asc';
  } else {
    currentSort.column = columna;
    currentSort.order = 'asc';
  }

  const orden = currentSort.order === 'asc' ? 1 : -1;

  filteredMedicamentos.sort((a, b) => {
    let valueA, valueB;

    switch (columna) {
      case 'nombre':
        valueA = a.nombre.toLowerCase();
        valueB = b.nombre.toLowerCase();
        return valueA.localeCompare(valueB) * orden;
      case 'cantidad':
        return (a.cantidad - b.cantidad) * orden;
      case 'fecha':
        valueA = a.fecha_vencimiento || '9999-12';
        valueB = b.fecha_vencimiento || '9999-12';
        return valueA.localeCompare(valueB) * orden;
      case 'estado':
        const estadoA = calcularEstado(a.fecha_vencimiento);
        const estadoB = calcularEstado(b.fecha_vencimiento);
        return estadoA.localeCompare(estadoB) * orden;
      case 'precio':
        valueA = a.precio_compra || 0;
        valueB = b.precio_compra || 0;
        return (valueA - valueB) * orden;
      default:
        return 0;
    }
  });

  renderizarTabla();
}

// ========== RENDERIZACIÓN ==========
function renderizarTabla() {
  medTable.innerHTML = '';

  if (filteredMedicamentos.length === 0) {
    emptyState.classList.remove('hidden');
    medCount.textContent = '0 elementos';
    return;
  }

  emptyState.classList.add('hidden');

  filteredMedicamentos.forEach((med, index) => {
    const estado = calcularEstado(med.fecha_vencimiento);
    const etiqueta = getEtiquetaEstado(estado);
    const fecha = formatearFecha(med.fecha_vencimiento);
    
    // Calcular margen de ganancia si ambos precios están disponibles
    let margen = '---';
    let margenPorcentaje = '---';
    if (med.precio_compra && med.precio_venta && med.precio_compra > 0) {
      margen = (med.precio_venta - med.precio_compra).toFixed(2);
      margenPorcentaje = (((med.precio_venta - med.precio_compra) / med.precio_compra) * 100).toFixed(1) + '%';
    }

    const row = document.createElement('tr');
    row.innerHTML = `
      <td class="col-index">${index + 1}</td>
      <td class="col-nombre"><strong>${med.nombre}</strong></td>
      <td class="col-droga">${med.droga || '---'}</td>
      <td class="col-proveedor" title="Proveedor">${med.proveedor || '---'}</td>
      <td class="col-prices" title="Compra / Venta">
        <div class="prices-info">
          <span class="price-buy" title="Precio de compra">${med.precio_compra ? '$' + med.precio_compra.toFixed(2) : '---'}</span>
          <span class="price-sep">/</span>
          <span class="price-sell" title="Precio de venta">${med.precio_venta ? '$' + med.precio_venta.toFixed(2) : '---'}</span>
        </div>
        <div class="margin-info" title="Margen de ganancia">
          ${margenPorcentaje !== '---' ? `<span class="margin">${margen} (${margenPorcentaje})</span>` : '<span class="margin">---</span>'}
        </div>
      </td>
      <td class="col-cantidad">
        <div class="qty-control">
          <button class="btn-qty btn-qty-minus" data-id="${med.id}" title="Disminuir">−</button>
          <span class="qty-value">${med.cantidad}</span>
          <button class="btn-qty btn-qty-plus" data-id="${med.id}" title="Aumentar">+</button>
        </div>
      </td>
      <td class="col-fecha">${fecha}</td>
      <td class="col-estado">
        <span class="pill pill-${estado === 'vigente' ? 'ok' : estado === 'vence-pronto' ? 'warn' : estado === 'venciendo' ? 'danger' : 'expired'}">
          ${etiqueta.texto}
        </span>
      </td>
      <td class="col-acciones">
        <button class="btn-icon btn-edit" data-action="edit" data-id="${med.id}" title="Editar">✏️</button>
        <button class="btn-icon btn-danger" data-action="delete" data-id="${med.id}" data-name="${med.nombre}" title="Eliminar">🗑️</button>
      </td>
    `;
    medTable.appendChild(row);
  });

  medCount.textContent = `${filteredMedicamentos.length} elementos`;
}

// ========== MODALES - FUNCIONES DE APERTURA ==========
function abrirDeleteModal(id, nombre) {
  deleteMedName.textContent = nombre;
  abrirModal(deleteModal);
  btnConfirmDelete.onclick = () => eliminarMedicamento(id);
}

function abrirEditModal(id) {
  const med = medicamentos.find(m => m.id === id);
  if (!med) return;

  editingId = id;
  cantidadAnteriorEdit = med.cantidad; // Guardar cantidad anterior
  editName.value = med.nombre;
  editDrug.value = med.droga || '';
  editQty.value = med.cantidad;
  editQtySlider.value = med.cantidad;
  editQtyDisplay.textContent = `${med.cantidad} unidades`;
  const porcentaje = (med.cantidad / 1000) * 100;
  editQtySlider.style.setProperty('--value', `${porcentaje}%`);
  editProvider.value = med.proveedor || '';
  editPriceBuy.value = med.precio_compra || '';
  editPriceSell.value = med.precio_venta || '';
  
  // Extraer YYYY-MM de la fecha (formato date es YYYY-MM-DD)
  if (med.fecha_vencimiento) {
    editDate.value = med.fecha_vencimiento.substring(0, 7); // YYYY-MM
  } else {
    editDate.value = '';
  }
  
  // Verificar permiso para editar precios
  const puedeEditarPrecios = typeof sistemaPermisos !== 'undefined' && 
    (sistemaPermisos.esAdmin() || sistemaPermisos.tienePermiso('can_edit_prices'));
  
  editPriceBuy.disabled = !puedeEditarPrecios;
  editPriceSell.disabled = !puedeEditarPrecios;
  
  ocultarMensaje(editMessage);

  abrirModal(editModal);
}

// ========== EVENT LISTENERS ==========
btnAdd.addEventListener('click', agregarMedicamento);
btnClear.addEventListener('click', limpiarFiltros);

// Autocompletado para nombre
inputName.addEventListener('input', () => {
  const sugerencias = obtenerNombresSugerencias();
  renderizarAutocompletado(autocompleteNameList, sugerencias, inputName.value);
});

inputName.addEventListener('keydown', (e) => {
  const items = Array.from(autocompleteNameList.querySelectorAll('.autocomplete-item'));
  const activeItem = autocompleteNameList.querySelector('.autocomplete-item.active');
  let activeIndex = items.indexOf(activeItem);

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeIndex = (activeIndex + 1) % items.length;
    actualizarItemActivo(autocompleteNameList, activeIndex);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeIndex = (activeIndex - 1 + items.length) % items.length;
    actualizarItemActivo(autocompleteNameList, activeIndex);
  } else if (e.key === 'Enter' && activeItem) {
    e.preventDefault();
    inputName.value = activeItem.dataset.value;
    autocompleteNameList.innerHTML = '';
  }
});

// Autocompletado para droga
inputDrug.addEventListener('input', () => {
  const sugerencias = obtenerDrogasSugerencias();
  renderizarAutocompletado(autocompleteDrugList, sugerencias, inputDrug.value);
});

inputDrug.addEventListener('keydown', (e) => {
  const items = Array.from(autocompleteDrugList.querySelectorAll('.autocomplete-item'));
  const activeItem = autocompleteDrugList.querySelector('.autocomplete-item.active');
  let activeIndex = items.indexOf(activeItem);

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeIndex = (activeIndex + 1) % items.length;
    actualizarItemActivo(autocompleteDrugList, activeIndex);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeIndex = (activeIndex - 1 + items.length) % items.length;
    actualizarItemActivo(autocompleteDrugList, activeIndex);
  } else if (e.key === 'Enter' && activeItem) {
    e.preventDefault();
    inputDrug.value = activeItem.dataset.value;
    autocompleteDrugList.innerHTML = '';
  }
});

// Autocompletado para proveedor
inputProvider.addEventListener('input', () => {
  const sugerencias = obtenerProveedoresSugerencias();
  renderizarAutocompletado(autocompleteProviderList, sugerencias, inputProvider.value);
});

inputProvider.addEventListener('keydown', (e) => {
  const items = Array.from(autocompleteProviderList.querySelectorAll('.autocomplete-item'));
  const activeItem = autocompleteProviderList.querySelector('.autocomplete-item.active');
  let activeIndex = items.indexOf(activeItem);

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    activeIndex = (activeIndex + 1) % items.length;
    actualizarItemActivo(autocompleteProviderList, activeIndex);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    activeIndex = (activeIndex - 1 + items.length) % items.length;
    actualizarItemActivo(autocompleteProviderList, activeIndex);
  } else if (e.key === 'Enter' && activeItem) {
    e.preventDefault();
    inputProvider.value = activeItem.dataset.value;
    autocompleteProviderList.innerHTML = '';
  }
});

// Cerrar autocompletados al hacer click afuera
document.addEventListener('click', (e) => {
  if (e.target !== inputName && !autocompleteNameList.contains(e.target)) {
    autocompleteNameList.innerHTML = '';
  }
  if (e.target !== inputDrug && !autocompleteDrugList.contains(e.target)) {
    autocompleteDrugList.innerHTML = '';
  }
  if (e.target !== inputProvider && !autocompleteProviderList.contains(e.target)) {
    autocompleteProviderList.innerHTML = '';
  }
});

filterName.addEventListener('input', aplicarFiltros);
filterDrug.addEventListener('change', aplicarFiltros);
filterStatus.addEventListener('change', aplicarFiltros);
filterMonth.addEventListener('change', aplicarFiltros);
filterProvider.addEventListener('change', aplicarFiltros);

sortBtns.name.addEventListener('click', () => ordenarTabla('nombre'));
sortBtns.qty.addEventListener('click', () => ordenarTabla('cantidad'));
sortBtns.date.addEventListener('click', () => ordenarTabla('fecha'));
sortBtns.status.addEventListener('click', () => ordenarTabla('estado'));
sortBtns.price.addEventListener('click', () => ordenarTabla('precio'));

btnCancelDelete.addEventListener('click', () => cerrarModal(deleteModal));
btnCancelEdit.addEventListener('click', () => cerrarModal(editModal));
btnSaveEdit.addEventListener('click', guardarEdicion);

// Sincronizar slider y input de cantidad en modal de edición
editQtySlider.addEventListener('input', () => {
  const valor = parseInt(editQtySlider.value);
  const max = parseInt(editQtySlider.max);
  const porcentaje = (valor / max) * 100;
  
  editQty.value = valor;
  editQtyDisplay.textContent = `${valor} unidades`;
  editQtySlider.style.setProperty('--value', `${porcentaje}%`);
});

editQty.addEventListener('input', () => {
  const valor = parseInt(editQty.value) || 0;
  if (valor >= 0) {
    editQtySlider.value = valor;
    const max = parseInt(editQtySlider.max);
    const porcentaje = (valor / max) * 100;
    editQtyDisplay.textContent = `${valor} unidades`;
    editQtySlider.style.setProperty('--value', `${porcentaje}%`);
  }
});

modalOverlay.addEventListener('click', () => {
  cerrarModal(deleteModal);
  cerrarModal(editModal);
});

// Event delegation para botones de acción en la tabla
medTable.addEventListener('click', (e) => {
  // Botones de cantidad (+ y -)
  const btnQty = e.target.closest('.btn-qty');
  if (btnQty) {
    const id = btnQty.dataset.id;
    const med = medicamentos.find(m => m.id === id);
    if (!med) return;

    const cantidadAnterior = med.cantidad;
    
    if (btnQty.classList.contains('btn-qty-minus')) {
      if (med.cantidad > 0) {
        med.cantidad -= 1;
      }
    } else if (btnQty.classList.contains('btn-qty-plus')) {
      med.cantidad += 1;
    }
    
    // Mostrar alerta si la cantidad llega a 0
    if (med.cantidad === 0) {
      mostrarNotificacion(`⚠️ ${med.nombre} tiene cantidad 0`, 'error', 4000);
    }
    
    // Actualizar en Supabase (pasar cantidad anterior para registrar correctamente el movimiento)
    actualizarCantidad(id, med.cantidad, cantidadAnterior);
    renderizarTabla();
    return;
  }

  // Botones de editar y eliminar
  const btn = e.target.closest('.btn-icon');
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;

  if (action === 'edit') {
    abrirEditModal(id);
  } else if (action === 'delete') {
    const nombre = btn.dataset.name;
    abrirDeleteModal(id, nombre);
  }
});

// Enter en inputs
inputName.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') agregarMedicamento();
});

editName.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') guardarEdicion();
});

// ========== INICIALIZACIÓN ==========
async function inicializarMedicamentos() {
  // Cargar permisos del usuario
  if (typeof sistemaPermisos !== 'undefined') {
    await sistemaPermisos.cargarPerfilUsuario();
  }

  // Get and cache admin_id for this user
  adminIdActual = await obtenerAdminId();
  console.log('Admin ID actual:', adminIdActual);

  // Cargar medicamentos
  await cargarMedicamentos();
}

document.addEventListener('DOMContentLoaded', inicializarMedicamentos);
