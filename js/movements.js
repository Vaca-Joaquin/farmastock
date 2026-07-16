/*
/* ──────────────────────────────────────────────────────────
   Movements Page — Interactividad
────────────────────────────────────────────────────────── */

// ── Elements ──
const backBtn = document.getElementById('btn-back');
const filterProductNameInput = document.getElementById('filter-product-name');
const filterTypeSelect = document.getElementById('filter-type');
const filterPeriodTypeSelect = document.getElementById('filter-period-type');
const filterDateInput = document.getElementById('filter-date');
const filterMonthInput = document.getElementById('filter-month');
const filterYearInput = document.getElementById('filter-year');
const dateInputField = document.getElementById('date-input-field');
const monthInputField = document.getElementById('month-input-field');
const yearInputField = document.getElementById('year-input-field');
const filterDrugInput = document.getElementById('filter-drug');
const searchMovementsInput = document.getElementById('search-movements');
const sortBySelect = document.getElementById('sort-by');
const exportBtn = document.getElementById('export-btn');
const exportDateFrom = document.getElementById('export-date-from');
const exportDateTo = document.getElementById('export-date-to');
const loadMoreBtn = document.getElementById('load-more-btn');
const timelineContainer = document.getElementById('movements-timeline');

// ── State ──
let allMovements = [];
let filteredMovements = [];
let drugs = [];
let isLoadingMovements = false;
let medicamentosBase = {}; // Mapeo de medicamento_id -> cantidad base para medicamentos sin movimiento inicial
let medicamentosEliminados = {}; // Mapeo de medicamento_id -> true si fue eliminado

async function obtenerAdminId() {
  try {
    const { data } = await supabaseClient.auth.getSession();
    const userId = data.session?.user?.id;
    if (!userId) return null;

    const { data: profile, error } = await supabaseClient
      .from('profiles')
      .select('id, rol, created_by, admin_id')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      console.error('Error getting user profile in movements:', error);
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
    console.error('Error in obtenerAdminId in movements:', error);
    return null;
  }
}

// ── Initialize ──
document.addEventListener('DOMContentLoaded', async () => {
  // Verificar permisos de acceso
  if (typeof sistemaPermisos !== 'undefined') {
    await sistemaPermisos.cargarPerfilUsuario();
    if (!sistemaPermisos.tienePermiso('can_view_movements')) {
      alert('No tienes permiso para acceder a esta página');
      window.location.href = '../index.html';
      return;
    }
  }

  // Setear rango de fechas por defecto para exportación (día actual)
  // Usar fecha local para evitar problemas de zonas horarias
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const todayString = `${year}-${month}-${day}`;
  
  exportDateTo.value = todayString;
  exportDateFrom.value = todayString;
  
  loadMovements();
  setupEventListeners();
});

// ── Load Movements from Supabase ──
async function loadMovements() {
  // Evitar múltiples llamadas concurrentes
  if (isLoadingMovements) return;
  isLoadingMovements = true;

  try {
    if (!window.supabaseClient) {
      showNotification('Error: Cliente de Supabase no configurado', 'error');
      return;
    }

    // Obtener usuario autenticado
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    
    if (authError || !user) {
      console.error('No hay usuario autenticado:', authError);
      showNotification('Debes estar autenticado para ver los movimientos', 'error');
      timelineContainer.innerHTML = `
        <div class="empty-timeline">
          <div class="empty-timeline-icon">🔐</div>
          <p>Por favor inicia sesión para ver tus movimientos.</p>
        </div>
      `;
      return;
    }

    const userId = user.id;
    console.log('Usuario autenticado:', userId);

    // Get admin_id for filtering
    const adminId = await obtenerAdminId();
    if (!adminId) {
      console.warn('No admin_id found for user');
    }

    // Cargar medicamentos ACTIVOS del admin actual
    // (medicamentos eliminados serán reconstruidos desde sus movimientos)
    let medQuery = supabaseClient
      .from('medicamentos')
      .select('id, cantidad')
      .is('eliminado', false);  // Solo medicamentos NO eliminados

    // Filter by admin_id to isolate inventories (strict: only this admin)
    if (adminId) {
      medQuery = medQuery.eq('admin_id', adminId);
    }

    const { data: allMedicamentos, error: medError } = await medQuery;

    if (!medError && allMedicamentos) {
      medicamentosBase = {};
      allMedicamentos.forEach(med => {
        medicamentosBase[med.id] = med.cantidad;
      });
    }

    // Obtener movimientos del admin actual
    const { data: movements, error } = await supabaseClient
      .from('movimientos')
      .select(`
        id,
        created_at,
        user_id,
        medicamento_id,
        cantidad,
        fecha_vencimiento,
        tipo_movimiento
      `)
      .eq('admin_id', adminId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error cargando movimientos:', error);
      showNotification('Error al cargar movimientos de la base de datos', 'error');
      timelineContainer.innerHTML = `
        <div class="empty-timeline">
          <div class="empty-timeline-icon">❌</div>
          <p>Error al cargar los movimientos. Intenta más tarde.</p>
        </div>
      `;
      return;
    }

    // Filtrar movimientos solo para medicamentos de este admin
    const adminMedIds = new Set(Object.keys(medicamentosBase));
    const filteredMovementsByAdmin = movements?.filter(m => adminMedIds.has(m.medicamento_id)) || [];

    // Obtener nombres, estado y datos adicionales de medicamentos del admin actual
    let medNombreQuery = supabaseClient
      .from('medicamentos')
      .select('id, nombre, droga, eliminado, proveedor, precio_compra, precio_venta');

    // Filter by admin_id to isolate inventories (strict: only this admin)
    if (adminId) {
      medNombreQuery = medNombreQuery.eq('admin_id', adminId);
    }

    const { data: medicamentosConNombre, error: medNombreError } = await medNombreQuery;

    const medicamentosNombres = {};
    const medicamentosDrogas = {};
    const medicamentosProveedores = {};
    const medicamentosPrecios = {};
    medicamentosEliminados = {}; // Reiniciar el mapa
    if (medicamentosConNombre) {
      medicamentosConNombre.forEach(med => {
        medicamentosNombres[med.id] = med.nombre;
        medicamentosDrogas[med.id] = med.droga || '';
        medicamentosProveedores[med.id] = med.proveedor || '';
        medicamentosPrecios[med.id] = {
          compra: med.precio_compra,
          venta: med.precio_venta
        };
        if (med.eliminado) {
          medicamentosEliminados[med.id] = true;
        }
      });
    }

    // Agregar nombres, drogas y datos adicionales a los movimientos
    if (filteredMovementsByAdmin) {
      filteredMovementsByAdmin.forEach(m => {
        m.medicamento_nombre = medicamentosNombres[m.medicamento_id] || 'Medicamento Eliminado';
        m.medicamento_droga = medicamentosDrogas[m.medicamento_id] || '';
        m.medicamento_proveedor = medicamentosProveedores[m.medicamento_id] || '';
        m.medicamento_precios = medicamentosPrecios[m.medicamento_id] || { compra: null, venta: null };
      });
    }

    if (!filteredMovementsByAdmin || filteredMovementsByAdmin.length === 0) {
      timelineContainer.innerHTML = `
        <div class="empty-timeline">
          <div class="empty-timeline-icon">📭</div>
          <p>No hay movimientos registrados aún.</p>
        </div>
      `;
      return;
    }

    // Eliminar duplicados por ID antes de asignar
    const uniqueMovements = Array.from(
      new Map(filteredMovementsByAdmin.map(m => [m.id, m])).values()
    );

    // IMPORTANTE: Reemplazar completamente, no agregar
    allMovements = uniqueMovements;
    filteredMovements = [...uniqueMovements];
    
    // Reconstruir medicamentosBase para medicamentos eliminados
    // Para cada medicamento que tiene movimientos pero NO existe en medicamentos
    const medicamentosUnicos = new Set(uniqueMovements.map(m => m.medicamento_id));
    
    medicamentosUnicos.forEach(medId => {
      if (!medicamentosBase[medId]) {
        // Encontrar todos los movimientos de este medicamento
        const movimientosDelMedicamento = uniqueMovements.filter(m => 
          m.medicamento_id === medId
        );
        
        // Ordenar por fecha ascendente
        movimientosDelMedicamento.sort((a, b) => 
          new Date(a.created_at) - new Date(b.created_at)
        );
        
        // El primer movimiento es la cantidad base (si es positivo)
        if (movimientosDelMedicamento.length > 0) {
          const primerMovimiento = movimientosDelMedicamento[0];
          if (primerMovimiento.cantidad > 0) {
            medicamentosBase[medId] = primerMovimiento.cantidad;
          } else {
            // Si el primer movimiento es negativo, usar el valor absoluto
            medicamentosBase[medId] = Math.abs(primerMovimiento.cantidad);
            console.log(`[INFO] Medicamento eliminado detectado: ${medId}, cantidad base: ${Math.abs(primerMovimiento.cantidad)}`);
          }
        }
      }
    });
    
    // Extraer drogas únicas para autocomplete
    drugs = [...new Set(uniqueMovements
      .map(m => m.medicamento_droga)
      .filter(Boolean)
    )].sort();
    
    // Actualizar estadísticas
    updateStatistics();
    
    // Reaplicar filtros para mantenerlos activos después de cargar más movimientos
    applyFilters();
    
    console.log(`✓ ${uniqueMovements.length} movimientos cargados correctamente`);
  } catch (error) {
    console.error('Error:', error);
    showNotification('Error al conectar con la base de datos', 'error');
  } finally {
    isLoadingMovements = false;
  }
}

// ── Update Statistics ──
function updateStatistics() {
  const today = new Date().toDateString();
  
  const todayProductosNuevos = allMovements.filter(m => {
    const mDate = new Date(m.created_at).toDateString();
    return mDate === today && m.tipo_movimiento === 'nuevo';
  }).length;
  
  const todayIngresos = allMovements.filter(m => {
    const mDate = new Date(m.created_at).toDateString();
    return mDate === today && m.cantidad > 0 && m.tipo_movimiento !== 'nuevo';
  }).length;

  const todayEliminaciones = allMovements.filter(m => {
    const mDate = new Date(m.created_at).toDateString();
    return mDate === today && m.cantidad < 0;
  }).length;

  const todayProductosEliminados = allMovements.filter(m => {
    const mDate = new Date(m.created_at).toDateString();
    return mDate === today && m.tipo_movimiento === 'eliminado';
  }).length;

  const totalMovimientos = allMovements.length;

  // Actualizar HTML
  const statItems = document.querySelectorAll('.stat-value');
  if (statItems[0]) statItems[0].textContent = todayProductosNuevos;
  if (statItems[1]) statItems[1].textContent = todayIngresos;
  if (statItems[2]) statItems[2].textContent = todayEliminaciones;
  if (statItems[3]) statItems[3].textContent = todayProductosEliminados;
  if (statItems[4]) statItems[4].textContent = totalMovimientos;
}

// ── Render Movements Grouped by Date ──
function renderMovements(movementsToRender = filteredMovements) {
  if (!movementsToRender || movementsToRender.length === 0) {
    timelineContainer.innerHTML = `
      <div class="empty-timeline">
        <div class="empty-timeline-icon">🔍</div>
        <p>No se encontraron movimientos con los filtros aplicados.</p>
      </div>
    `;
    return;
  }

  // Agrupar por fecha
  const groupedByDate = {};
  movementsToRender.forEach(movement => {
    const date = new Date(movement.created_at).toLocaleDateString('es-AR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    if (!groupedByDate[date]) {
      groupedByDate[date] = [];
    }
    groupedByDate[date].push(movement);
  });

  // Renderizar timeline
  let html = '';
  
  Object.keys(groupedByDate).forEach(date => {
    const movementsForDate = groupedByDate[date];
    html += createDaySection(date, movementsForDate);
  });

  timelineContainer.innerHTML = html;
}

// ── Create Day Section HTML ──
function createDaySection(date, movements) {
  const movementsHTML = movements
    .map(movement => createMovementItem(movement))
    .join('');

  return `
    <div class="day-section">
      <div class="day-header">
        <div class="day-date">${date}</div>
        <div class="day-count">${movements.length} movimiento${movements.length > 1 ? 's' : ''}</div>
      </div>
      <div class="movements-list">
        ${movementsHTML}
      </div>
    </div>
  `;
}

// ── Create Movement Item HTML ──
function createMovementItem(movement) {
  // Determinar tipo: ingreso, salida o eliminacion
  const tipo = determineMovementType(movement);
  const icon = getMovementIcon(tipo);
  const badgeClass = `badge-${tipo}`;
  const badgeText = getBadgeText(tipo);
  
  const time = new Date(movement.created_at).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const medicamentoNombre = movement.medicamento_nombre || 'Medicamento desconocido';
  const cantidadAbsoluta = Math.abs(movement.cantidad);
  const detalles = getMovementDetails(movement);
  
  // Calcular cantidad restante después de este movimiento
  const cantidadRestante = getRemainingQuantity(movement);

  return `
    <div class="movement-item ${tipo}" data-movement-id="${movement.id}">
      <div class="movement-icon">${icon}</div>
      <div class="movement-content">
        <div class="product-name-header">${medicamentoNombre}</div>
        <div class="movement-title">
          <span class="badge ${badgeClass}">${badgeText}</span>
        </div>
        <div class="movement-details">
          <span class="detail-item"><strong>Cantidad:</strong> ${cantidadAbsoluta} unidades</span>
          <span class="detail-item"><strong>Stock Actual:</strong> ${cantidadRestante} unidades</span>
          ${detalles}
        </div>
        <div class="movement-meta">
          <span class="time">${time}</span>
        </div>
      </div>
      <button class="btn-delete-movement" title="Eliminar movimiento" aria-label="Eliminar movimiento">✕</button>
    </div>
  `;
}

// ── Get Remaining Quantity After Movement ──
function getRemainingQuantity(movement) {
  // Filtrar todos los movimientos del mismo medicamento hasta este momento (inclusive)
  const movimientosDelMedicamento = allMovements.filter(m => 
    m.medicamento_id === movement.medicamento_id &&
    new Date(m.created_at) <= new Date(movement.created_at)
  );
  
  // Ordenar por fecha ascendente
  movimientosDelMedicamento.sort((a, b) => 
    new Date(a.created_at) - new Date(b.created_at)
  );
  
  // Si no hay movimientos para este medicamento, usar la cantidad base (de medicamentos sin movimiento inicial)
  let cantidadRestante = 0;
  
  if (movimientosDelMedicamento.length === 0) {
    // Medicamento sin movimiento inicial - usar cantidad de la tabla medicamentos
    cantidadRestante = medicamentosBase[movement.medicamento_id] || 0;
  } else {
    // Sumar todas las cantidades hasta este movimiento
    cantidadRestante = movimientosDelMedicamento.reduce((suma, m) => suma + m.cantidad, 0);
  }
  
  return Math.max(0, cantidadRestante); // No puede ser negativo
}

// ── Determine Movement Type ──
function determineMovementType(movement) {
  // Si existe tipo_movimiento, usarlo directamente
  if (movement.tipo_movimiento) {
    return movement.tipo_movimiento;
  }
  
  // Fallback para movimientos antiguos sin tipo_movimiento
  if (movement.cantidad > 0) {
    return 'ingreso';
  }
  
  // Si es negativo, verificar si es eliminación
  // Es eliminación si: el medicamento fue marcado como eliminado en la BD
  if (medicamentosEliminados[movement.medicamento_id]) {
    // Verificar que es el último movimiento del medicamento
    const movimientosDelMedicamento = allMovements.filter(m => m.medicamento_id === movement.medicamento_id);
    const ultimoMovimiento = movimientosDelMedicamento.sort((a, b) => 
      new Date(b.created_at) - new Date(a.created_at)
    )[0];
    
    if (ultimoMovimiento && ultimoMovimiento.id === movement.id) {
      return 'eliminado';
    }
  }
  
  return 'salida';
}

// ── Get Movement Icon ──
function getMovementIcon(tipo) {
  const icons = {
    'nuevo': '⭐',
    'ingreso': '📦',
    'salida': '🗑️',
    'eliminado': '🧹'
  };
  return icons[tipo] || '📋';
}

// ── Get Badge Text ──
function getBadgeText(tipo) {
  const texts = {
    'nuevo': 'PRODUCTO NUEVO',
    'ingreso': 'INGRESO',
    'salida': 'SALIDA',
    'eliminado': 'PRODUCTO ELIMINADO'
  };
  return texts[tipo] || tipo.toUpperCase();
}

// ── Get Movement Details HTML ──
function getMovementDetails(movement) {
  let details = '';
  
  // Mostrar la droga si existe
  if (movement.medicamento_droga) {
    details += `<span class="detail-item"><strong>Droga:</strong> ${movement.medicamento_droga}</span>`;
  }

  // Mostrar proveedor si existe
  if (movement.medicamento_proveedor) {
    details += `<span class="detail-item"><strong>Proveedor:</strong> ${movement.medicamento_proveedor}</span>`;
  }

  // Mostrar precios si existen
  if (movement.medicamento_precios) {
    const { compra, venta } = movement.medicamento_precios;
    if (compra !== null && compra !== undefined) {
      details += `<span class="detail-item"><strong>Precio Compra:</strong> $${parseFloat(compra).toFixed(2)}</span>`;
    }
    if (venta !== null && venta !== undefined) {
      details += `<span class="detail-item"><strong>Precio Venta:</strong> $${parseFloat(venta).toFixed(2)}</span>`;
    }
  }
  
  if (movement.fecha_vencimiento) {
    // Parsear seguramente YYYY-MM-DD y extraer YYYY-MM para evitar problemas de zona horaria
    const fechaStr = movement.fecha_vencimiento.substring(0, 7); // Obtener YYYY-MM
    const [year, month] = fechaStr.split('-');
    const date = new Date(year, parseInt(month) - 1, 1); // Crear con día 1 para evitar problemas
    const fechaFormato = date.toLocaleDateString('es-AR', { month: 'short', year: 'numeric' });
    details += `<span class="detail-item"><strong>Vencimiento:</strong> ${fechaFormato}</span>`;
  }
  
  return details;
}

// ── Helper function to highlight matched text ──
function highlightMatch(text, query) {
  const regex = new RegExp(`(${query})`, 'gi');
  return text.replace(regex, '<mark>$1</mark>');
}

// ── Export to CSV ──
function exportToExcel() {
  // Validar que hay dates seleccionadas
  if (!exportDateFrom.value || !exportDateTo.value) {
    showNotification('Por favor selecciona rango de fechas (desde y hasta)', 'error');
    return;
  }

  const dateFrom = new Date(exportDateFrom.value);
  const dateTo = new Date(exportDateTo.value);
  
  // Hacer que dateTo sea el final del día (23:59:59.999)
  dateTo.setHours(23, 59, 59, 999);

  if (dateFrom > dateTo) {
    showNotification('La fecha "desde" debe ser anterior a la fecha "hasta"', 'error');
    return;
  }

  // Filtrar movimientos por rango de fechas
  const movementsInRange = allMovements.filter(movement => {
    const movementDate = new Date(movement.created_at);
    return movementDate >= dateFrom && movementDate <= dateTo;
  });

  if (movementsInRange.length === 0) {
    showNotification('No hay movimientos en el rango de fechas seleccionado', 'info');
    return;
  }

  // Preparar todos los movimientos con sus tipos
  const allMovementsData = movementsInRange.map(m => {
    let tipo = '';
    
    if (m.tipo_movimiento === 'nuevo') {
      tipo = 'Producto Nuevo';
    } else if (m.tipo_movimiento === 'eliminado') {
      tipo = 'Producto Eliminado';
    } else if (m.cantidad > 0) {
      tipo = 'Ingreso';
    } else {
      tipo = 'Salida';
    }
    
    const stockActual = getRemainingQuantity(m);
    
    return {
      Fecha: formatearFechaExcel(m.created_at),
      Producto: m.medicamento_nombre,
      Droga: m.medicamento_droga || '',
      Cantidad: Math.abs(m.cantidad),
      'Stock Actual': stockActual,
      Proveedor: m.medicamento_proveedor || '',
      'Precio Compra': m.medicamento_precios?.compra ? m.medicamento_precios.compra.toFixed(2) : '',
      'Precio Venta': m.medicamento_precios?.venta ? m.medicamento_precios.venta.toFixed(2) : '',
      Tipo: tipo
    };
  });

  // Generar CSV
  const headers = ['Fecha', 'Producto', 'Droga', 'Cantidad', 'Stock Actual', 'Proveedor', 'Precio Compra', 'Precio Venta', 'Tipo'];
  const csvContent = [
    headers.join(','),
    ...allMovementsData.map(row => {
      return [
        `"${row.Fecha}"`,
        `"${row.Producto}"`,
        `"${row.Droga}"`,
        row.Cantidad,
        row['Stock Actual'],
        `"${row.Proveedor}"`,
        row['Precio Compra'],
        row['Precio Venta'],
        `"${row.Tipo}"`
      ].join(',');
    })
  ].join('\n');

  // Crear blob y descargar
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  const dateFromStr = exportDateFrom.value;
  const dateToStr = exportDateTo.value;
  const fileName = `movimientos_${dateFromStr}_a_${dateToStr}.csv`;
  
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Mostrar instrucciones para Google Sheets
  mostrarInstruccionesGoogleSheets(fileName);
}

// ── Mostrar Instrucciones para Google Sheets ──
function mostrarInstruccionesGoogleSheets(fileName) {
  const modalHTML = `
    <div id="instructions-modal" style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; background-color: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 10000;">
      <div style="background: white; border-radius: 12px; padding: 40px; max-width: 700px; max-height: 90vh; overflow-y: auto; box-shadow: 0 20px 60px rgba(0,0,0,0.4);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px;">
          <h1 style="color: #1a73e8; margin: 0; font-size: 28px; font-weight: bold;">📊 Importar a Google Sheets</h1>
          <button id="close-instructions" style="background: none; border: none; font-size: 32px; cursor: pointer; color: #999; padding: 0; width: 40px; height: 40px;">&times;</button>
        </div>
        
        <div style="margin-bottom: 25px; padding: 20px; background-color: #e8f0fe; border-left: 5px solid #1a73e8; border-radius: 6px;">
          <h3 style="color: #1a73e8; margin: 0 0 12px 0; font-size: 16px; font-weight: bold;">✓ Paso 1: Crear nueva hoja</h3>
          <ol style="margin: 0; padding-left: 24px; font-size: 15px; line-height: 1.8; color: #202124;">
            <li style="margin-bottom: 8px;">Ve a <a href="https://sheets.google.com" target="_blank" style="color: #1a73e8; text-decoration: none; font-weight: bold;">Google Sheets →</a></li>
            <li>Haz clic en <strong>"Crear"</strong> o abre una hoja existente</li>
          </ol>
        </div>
        
        <div style="margin-bottom: 25px; padding: 20px; background-color: #fff3e0; border-left: 5px solid #f57c00; border-radius: 6px;">
          <h3 style="color: #f57c00; margin: 0 0 12px 0; font-size: 16px; font-weight: bold;">✓ Paso 2: Importar CSV</h3>
          <ol style="margin: 0; padding-left: 24px; font-size: 15px; line-height: 1.8; color: #202124;">
            <li style="margin-bottom: 8px;">Haz clic en <strong>"Archivo"</strong> → <strong>"Importar"</strong></li>
            <li style="margin-bottom: 8px;">Selecciona <strong>"Subir"</strong></li>
            <li style="margin-bottom: 8px;">Elige el archivo: <code style="background: #f5f5f5; padding: 6px 10px; border-radius: 4px; font-size: 13px; color: #d32f2f; font-weight: bold;">${fileName}</code></li>
            <li>Selecciona <strong>"Insertar nuevas hojas"</strong> → <strong>"Importar"</strong></li>
          </ol>
        </div>
        
        <div style="padding: 20px; background-color: #e8f5e9; border-left: 5px solid #2e7d32; border-radius: 6px; text-align: center;">
          <div style="font-size: 18px; font-weight: bold; color: #1b5e20;">✓ ¡Listo!</div>
          <div style="font-size: 15px; color: #2e7d32; margin-top: 8px;">Tu CSV está listo para importar a Google Sheets</div>
        </div>
      </div>
    </div>
  `;
  
  // Insertar modal al DOM
  document.body.insertAdjacentHTML('beforeend', modalHTML);
  
  // Cerrar modal al hacer clic en X
  document.getElementById('close-instructions').addEventListener('click', () => {
    document.getElementById('instructions-modal').remove();
  });
  
  // Cerrar modal al hacer clic fuera
  document.getElementById('instructions-modal').addEventListener('click', (e) => {
    if (e.target.id === 'instructions-modal') {
      document.getElementById('instructions-modal').remove();
    }
  });
  
  // Mostrar notificación corta
  showNotification(`✓ Archivo "${fileName}" descargado correctamente`, 'success');
}

// ── Formato Fecha para Excel ──
function formatearFechaExcel(fechaString) {
  const date = new Date(fechaString);
  return date.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

// ── Apply Filters ──
function applyFilters() {
  const type = filterTypeSelect.value;
  const periodType = filterPeriodTypeSelect.value;
  const drug = filterDrugInput.value.toLowerCase();
  const productName = filterProductNameInput.value.toLowerCase();

  filteredMovements = allMovements.filter(movement => {
    // Determinar tipo: ingreso, salida o eliminacion
    const movementType = determineMovementType(movement);
    
    // Filtro por tipo
    if (type && movementType !== type) return false;
    
    // Filtro por nombre del producto
    if (productName) {
      const medicamentoNombre = movement.medicamento_nombre?.toLowerCase() || '';
      if (!medicamentoNombre.includes(productName)) return false;
    }
    
    // Filtro por período
    const movementDate = new Date(movement.created_at);
    const now = new Date();
    
    switch (periodType) {
      case 'day':
        // Día específico - comparar usando zona horaria local
        const selectedDateValue = filterDateInput.value; // YYYY-MM-DD
        if (selectedDateValue) {
          const localMovementDate = new Date(movement.created_at);
          const movementYear = localMovementDate.getFullYear();
          const movementMonth = String(localMovementDate.getMonth() + 1).padStart(2, '0');
          const movementDay = String(localMovementDate.getDate()).padStart(2, '0');
          const movementDateString = `${movementYear}-${movementMonth}-${movementDay}`;
          if (movementDateString !== selectedDateValue) return false;
        }
        break;
      case 'month':
        // Mes específico
        if (filterMonthInput.value) {
          const [year, month] = filterMonthInput.value.split('-').map(Number);
          if (movementDate.getFullYear() !== year || movementDate.getMonth() + 1 !== month) {
            return false;
          }
        }
        break;
      case 'year':
        // Año específico
        if (filterYearInput.value) {
          const selectedYear = parseInt(filterYearInput.value);
          if (movementDate.getFullYear() !== selectedYear) {
            return false;
          }
        }
        break;
      case 'week':
        // Última semana
        const daysDiff = Math.floor((now - movementDate) / (1000 * 60 * 60 * 24));
        if (daysDiff > 7) return false;
        break;
      case 'thismonth':
        // Este mes
        if (movementDate.getFullYear() !== now.getFullYear() || 
            movementDate.getMonth() !== now.getMonth()) {
          return false;
        }
        break;
      // case 'all': no aplicar filtro
    }
    
    // Filtro por droga
    if (drug) {
      const medicamentoDroga = movement.medicamento_droga?.toLowerCase() || '';
      if (!medicamentoDroga.includes(drug)) return false;
    }
    
    return true;
  });

  // Reaplicar filtro de búsqueda si existe
  const searchQuery = searchMovementsInput.value.toLowerCase();
  if (searchQuery) {
    filteredMovements = filteredMovements.filter(movement => {
      const medicamentoNombre = movement.medicamento_nombre?.toLowerCase() || '';
      return medicamentoNombre.includes(searchQuery);
    });
  }

  renderMovements(filteredMovements);
}

// ── Setup Event Listeners (call once on page load) ──
function setupEventListeners() {
  // Back Button
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      window.history.back();
    });
  }

  // Product Name Filter
  filterProductNameInput.addEventListener('input', applyFilters);

  // Autocomplete for Drug Filter
  filterDrugInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    const autocompleteList = document.getElementById('autocomplete-drugs');
    
    if (query.length === 0) {
      autocompleteList.innerHTML = '';
      return;
    }

    const filtered = drugs.filter(drug => 
      drug.toLowerCase().includes(query)
    );

    autocompleteList.innerHTML = filtered
      .slice(0, 10)
      .map(drug => `
        <div class="autocomplete-item" data-drug="${drug}">
          ${highlightMatch(drug, query)}
        </div>
      `)
      .join('');

    // Click handler for autocomplete items
    document.querySelectorAll('.autocomplete-item').forEach(item => {
      item.addEventListener('click', () => {
        filterDrugInput.value = item.dataset.drug;
        autocompleteList.innerHTML = '';
        applyFilters();
      });
    });
  });

  // Close autocomplete when clicking outside
  document.addEventListener('click', (e) => {
    if (e.target !== filterDrugInput) {
      const list = document.getElementById('autocomplete-drugs');
      if (list) list.innerHTML = '';
    }
  });

  // Apply filters button
  document.querySelectorAll('.movements-sidebar .btn-primary').forEach(btn => {
    btn.addEventListener('click', applyFilters);
  });

  // Clear Filters button
  document.querySelectorAll('.movements-sidebar .btn-ghost').forEach(btn => {
    btn.addEventListener('click', () => {
      filterProductNameInput.value = '';
      filterTypeSelect.value = '';
      filterPeriodTypeSelect.value = 'all';
      filterDateInput.value = '';
      filterMonthInput.value = '';
      filterYearInput.value = '';
      filterDrugInput.value = '';
      exportDateFrom.value = '';
      exportDateTo.value = '';
      dateInputField.style.display = 'none';
      monthInputField.style.display = 'none';
      yearInputField.style.display = 'none';
      document.getElementById('autocomplete-drugs').innerHTML = '';
      filteredMovements = [...allMovements];
      renderMovements(filteredMovements);
    });
  });

  // Period Type Change Handler
  filterPeriodTypeSelect.addEventListener('change', (e) => {
    const periodType = e.target.value;
    
    // Mostrar/ocultar inputs según el tipo
    if (periodType === 'day') {
      dateInputField.style.display = 'flex';
      monthInputField.style.display = 'none';
      yearInputField.style.display = 'none';
      // Establecer fecha actual como default
      const today = new Date().toISOString().split('T')[0];
      filterDateInput.value = today;
    } else if (periodType === 'month') {
      dateInputField.style.display = 'none';
      monthInputField.style.display = 'flex';
      yearInputField.style.display = 'none';
      // Establecer mes actual como default
      const today = new Date();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      filterMonthInput.value = `${today.getFullYear()}-${month}`;
    } else if (periodType === 'year') {
      dateInputField.style.display = 'none';
      monthInputField.style.display = 'none';
      yearInputField.style.display = 'flex';
      // Establecer año actual como default
      const today = new Date();
      filterYearInput.value = today.getFullYear();
    } else {
      dateInputField.style.display = 'none';
      monthInputField.style.display = 'none';
      yearInputField.style.display = 'none';
    }
    
    applyFilters();
  });

  // Date/Month/Year Input Change Handlers
  filterDateInput.addEventListener('change', applyFilters);
  filterMonthInput.addEventListener('change', applyFilters);
  filterYearInput.addEventListener('change', applyFilters);

  // Search in Movements
  searchMovementsInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    
    const searched = filteredMovements.filter(movement => {
      const medicamentoNombre = movement.medicamento_nombre?.toLowerCase() || '';
      return medicamentoNombre.includes(query);
    });

    renderMovements(searched);
  });

  // Sort By
  sortBySelect.addEventListener('change', (e) => {
    const sortType = e.target.value;
    let sorted = [...filteredMovements];

    switch (sortType) {
      case 'newest':
        sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        break;
      case 'oldest':
        sorted.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        break;
      case 'quantity-high':
        sorted.sort((a, b) => Math.abs(b.cantidad || 0) - Math.abs(a.cantidad || 0));
        break;
      case 'quantity-low':
        sorted.sort((a, b) => Math.abs(a.cantidad || 0) - Math.abs(b.cantidad || 0));
        break;
    }

    renderMovements(sorted);
  });

  // Export Button con verificación de permisos
  exportBtn.addEventListener('click', async () => {
    // Verificar permiso para exportar
    if (typeof sistemaPermisos !== 'undefined') {
      await sistemaPermisos.cargarPerfilUsuario();
      
      if (!sistemaPermisos.tienePermiso('can_export') && !sistemaPermisos.esAdmin()) {
        alert('No tienes permiso para exportar datos. Contacta al administrador.');
        return;
      }
    }
    
    exportToExcel();
  });

  // Apply Filters Button
  const applyFiltersBtn = document.getElementById('apply-filters-btn');
  if (applyFiltersBtn) {
    applyFiltersBtn.addEventListener('click', applyFilters);
  }

  // Clear Filters Button
  const clearFiltersBtn = document.getElementById('clear-filters-btn');
  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener('click', () => {
      filterProductNameInput.value = '';
      filterTypeSelect.value = '';
      filterPeriodTypeSelect.value = 'date';
      filterDateInput.value = '';
      filterMonthInput.value = '';
      filterYearInput.value = '';
      filterDrugInput.value = '';
      searchMovementsInput.value = '';
      sortBySelect.value = 'newest';
      dateInputField.style.display = 'flex';
      monthInputField.style.display = 'none';
      yearInputField.style.display = 'none';
      document.getElementById('autocomplete-drugs').innerHTML = '';
      filteredMovements = [...allMovements];
      renderMovements(filteredMovements);
    });
  }

  // Load More Button - Implementar paginación
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      const visibleCount = document.querySelectorAll('.movement-item').length;
      const hasMore = allMovements.length > visibleCount;
      
      if (hasMore) {
        showNotification(`Mostrando ${allMovements.length} de ${allMovements.length} movimientos`, 'info');
        // Todos los movimientos ya están cargados en allMovements
        // Aquí se podría implementar lazy loading o infinite scroll si es necesario
      } else {
        showNotification('Ya se están mostrando todos los movimientos', 'info');
      }
    });
  }

  // Delete Movement Button (DEBE SER PRIMERO para prevenir propagación)
  document.addEventListener('click', (e) => {
    // Usar closest en e.target para encontrar el botón
    const deleteBtn = e.target.closest('.btn-delete-movement');
    if (!deleteBtn) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const movementItem = deleteBtn.closest('.movement-item');
    if (!movementItem) return;
    
    const movementId = movementItem.dataset.movementId;
    const medicamentoNombreElement = movementItem.querySelector('.product-name-header');
    const medicamentoNombre = medicamentoNombreElement ? medicamentoNombreElement.textContent : 'Medicamento desconocido';
    
    console.log('Eliminando movimiento:', movementId);
    
    // Mostrar modal de confirmación personalizado
    showConfirmationModal(
      `¿Eliminar movimiento?`,
      `¿Estás seguro de que deseas eliminar el movimiento de "${medicamentoNombre}"?`,
      () => deleteMovement(movementId)
    );
  });

  // Click on Movement Item - Mostrar detalles en modal
  document.addEventListener('click', (e) => {
    const item = e.target.closest('.movement-item');
    const deleteBtn = e.target.closest('.btn-delete-movement');
    if (item && !deleteBtn) {
      const movementId = item.dataset.movementId;
      const movement = allMovements.find(m => m.id === movementId);
      
      if (movement) {
        showMovementDetails(movement);
      }
    }
  });
}

// ── Confirmation Modal ──
function showConfirmationModal(title, message, onConfirm) {
  // Crear HTML simple del modal
  const html = `
    <div style="position: fixed; inset: 0; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; z-index: 10000;">
      <div style="background: #13161b; border: 1px solid #23272f; border-radius: 8px; padding: 2rem; max-width: 400px; box-shadow: 0 20px 60px rgba(0,0,0,0.8);">
        <h2 style="margin: 0 0 1rem 0; color: #e8eaed; font-size: 1.3rem; font-weight: 700;">⚠️ ${title}</h2>
        <p style="margin: 0 0 2rem 0; color: #9ca3af; font-size: 0.95rem;">${message}</p>
        <div style="display: flex; gap: 1rem;">
          <button class="modal-cancel-btn" style="flex: 1; padding: 0.75rem 1.5rem; background: transparent; border: 1px solid #23272f; color: #e8eaed; border-radius: 6px; cursor: pointer; font-weight: 600;">Cancelar</button>
          <button class="modal-confirm-btn" style="flex: 1; padding: 0.75rem 1.5rem; background: #ef4444; border: 1px solid #ef4444; color: white; border-radius: 6px; cursor: pointer; font-weight: 600;">Eliminar</button>
        </div>
      </div>
    </div>
  `;
  
  // Limpiar modales anteriores
  const old = document.querySelector('[data-is-confirmation-modal]');
  if (old) old.remove();
  
  // Crear el modal
  const container = document.createElement('div');
  container.setAttribute('data-is-confirmation-modal', 'true');
  container.innerHTML = html;
  document.body.appendChild(container);
  
  console.log('Modal simple creado');
  
  // Event listeners
  const cancelBtn = container.querySelector('.modal-cancel-btn');
  const confirmBtn = container.querySelector('.modal-confirm-btn');
  
  const closeModal = () => {
    container.remove();
  };
  
  cancelBtn.addEventListener('click', () => {
    console.log('Cancelar');
    closeModal();
  });
  
  confirmBtn.addEventListener('click', () => {
    console.log('Confirmar eliminación');
    closeModal();
    onConfirm();
  });
  
  // Cerrar al hacer click en el overlay
  container.addEventListener('click', (e) => {
    if (e.target === container) {
      closeModal();
    }
  });
  
  // ESC para cerrar
  const handleEsc = (e) => {
    if (e.key === 'Escape') {
      closeModal();
      document.removeEventListener('keydown', handleEsc);
    }
  };
  document.addEventListener('keydown', handleEsc);
}

// ── Show Movement Details Modal ──
function showMovementDetails(movement) {
  const tipo = determineMovementType(movement);
  const badgeText = getBadgeText(tipo);
  const fechaFormato = new Date(movement.created_at).toLocaleDateString('es-AR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  
  const cantidadRestante = getRemainingQuantity(movement);
  
  let detallesHTML = '';
  if (movement.medicamento_droga) {
    detallesHTML += `<div class="detail-row"><strong>Droga:</strong> ${movement.medicamento_droga}</div>`;
  }
  if (movement.fecha_vencimiento) {
    const fechaStr = movement.fecha_vencimiento.substring(0, 7);
    const [year, month] = fechaStr.split('-');
    const date = new Date(year, parseInt(month) - 1, 1);
    const fechaVencFormato = date.toLocaleDateString('es-AR', { month: 'short', year: 'numeric' });
    detallesHTML += `<div class="detail-row"><strong>Vencimiento:</strong> ${fechaVencFormato}</div>`;
  }
  
  // Crear overlay
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  
  // Crear modal
  const modal = document.createElement('div');
  modal.className = 'details-modal';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="modal-header">
        <div class="modal-title-container">
          <h2 class="modal-title">Detalles del Movimiento</h2>
        </div>
        <button class="modal-close-btn" aria-label="Cerrar">&times;</button>
      </div>
      <div class="modal-body">
        <div class="details-section">
          <div class="detail-row">
            <strong>Producto:</strong> ${movement.medicamento_nombre}
          </div>
          <div class="detail-row">
            <span class="badge badge-${tipo}">${badgeText}</span>
          </div>
          <div class="detail-row">
            <strong>Cantidad:</strong> ${Math.abs(movement.cantidad)} unidades
          </div>
          <div class="detail-row">
            <strong>Stock Actual:</strong> ${cantidadRestante} unidades
          </div>
          ${detallesHTML}
          <div class="detail-row">
            <strong>Fecha:</strong> ${fechaFormato}
          </div>
          <div class="detail-row">
            <strong>ID Movimiento:</strong> <code style="background: #f5f5f5; padding: 4px 8px; border-radius: 4px; font-size: 12px;">${movement.id}</code>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-primary" data-action="close">Cerrar</button>
      </div>
    </div>
  `;
  
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  
  // Agregar clase para activar animación
  setTimeout(() => {
    overlay.classList.add('open');
    modal.classList.add('active');
  }, 10);
  
  // Handlers
  const closeModal = () => {
    overlay.classList.remove('open');
    modal.classList.remove('active');
    setTimeout(() => {
      overlay.remove();
    }, 300);
  };
  
  // Event listeners
  modal.querySelector('[data-action="close"]').addEventListener('click', closeModal);
  modal.querySelector('.modal-close-btn').addEventListener('click', closeModal);
  
  // Cerrar al hacer click fuera del modal
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      closeModal();
    }
  });
  
  // ESC key to close
  const handleEsc = (e) => {
    if (e.key === 'Escape') {
      closeModal();
      document.removeEventListener('keydown', handleEsc);
    }
  };
  document.addEventListener('keydown', handleEsc);
}

// ── Delete Movement ──
async function deleteMovement(movementId) {
  try {
    const { error } = await supabaseClient
      .from('movimientos')
      .delete()
      .eq('id', movementId);

    if (error) {
      console.error('Error eliminando movimiento:', error);
      showNotification('Error al eliminar el movimiento', 'error');
      return;
    }

    showNotification('Movimiento eliminado correctamente', 'success');
    
    // Eliminar del array local
    allMovements = allMovements.filter(m => m.id !== movementId);
    filteredMovements = filteredMovements.filter(m => m.id !== movementId);
    
    // Re-renderizar
    renderMovements(filteredMovements);
    updateStatistics();
    
    console.log('✓ Movimiento eliminado:', movementId);
  } catch (error) {
    console.error('Error:', error);
    showNotification('Error al conectar con la base de datos', 'error');
  }
}

// ── Notification ──
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => notification.classList.add('show'), 10);
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// ── Page Load Animation ──
window.addEventListener('load', () => {
  document.body.classList.add('loaded');
});

console.log('✓ Movements page initialized');
