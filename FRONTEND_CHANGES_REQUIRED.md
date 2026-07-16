# 📝 CAMBIOS REQUERIDOS EN FRONTEND

**Última actualización**: 2025-06-18  
**Prioridad**: 🔴 CRÍTICA - Sin estos cambios, el aislamiento de datos NO funciona

---

## 📋 RESUMEN DE CAMBIOS

| Archivo | Líneas | Cambio | Prioridad |
|---------|--------|--------|-----------|
| `supabaseClient.js` | Nueva función | Agregar `getAdminIdForUser()` | 🔴 CRÍTICA |
| `medicamentos.js` | 258-264 | Cambiar `.or()` → `.eq()` | 🔴 CRÍTICA |
| `medicamentos.js` | ~500 | Validar admin_id en INSERT | 🔴 CRÍTICA |
| `medicamentos.js` | ~600 | Validar admin_id en UPDATE | 🔴 CRÍTICA |
| `medicamentos.js` | ~700 | Validar admin_id en DELETE | 🔴 CRÍTICA |
| `movements.js` | 142-154 | Agregar `.eq('admin_id', adminId)` | 🔴 CRÍTICA |
| `movements.js` | Todos los queries | Validar admin_id | 🔴 CRÍTICA |
| `permisos.js` | ~150 | Corregir creación de vendedores | 🔴 CRÍTICA |
| `auth.js` | POST-LOGIN | Cargar admin_id en startup | 🟠 IMPORTANTE |

---

## 1️⃣ supabaseClient.js

### Agregar al final del archivo

```javascript
// ============================================================================
// FUNCIÓN HELPER: Obtener admin_id del usuario actual
// ============================================================================
// Esta función es CRÍTICA - se usa en medicamentos.js y movements.js
// para asegurar que TODAS las consultas filtren por admin_id

async function getAdminIdForUser() {
  try {
    // Obtener usuario autenticado
    const { data: { user } } = await supabaseClient.auth.getUser();
    
    if (!user) {
      console.error('❌ No hay usuario autenticado en getAdminIdForUser()');
      return null;
    }

    // Obtener perfil del usuario
    const { data: profile, error } = await supabaseClient
      .from('profiles')
      .select('admin_id, rol')
      .eq('id', user.id)
      .single();

    if (error || !profile) {
      console.error('❌ Error obteniendo admin_id:', error);
      return null;
    }

    if (!profile.admin_id) {
      console.error('❌ El usuario no tiene admin_id asignado');
      return null;
    }

    console.log('✓ Admin ID obtenido:', profile.admin_id);
    return {
      adminId: profile.admin_id,
      rol: profile.rol,
      userId: user.id
    };
  } catch (error) {
    console.error('❌ Error en getAdminIdForUser():', error);
    return null;
  }
}

// ============================================================================
// Exportar función global
// ============================================================================
window.getAdminIdForUser = getAdminIdForUser;
```

---

## 2️⃣ medicamentos.js

### Cambio 1: ANTES de loadMedicamentos(), agregar validación

```javascript
// ============================================================================
// EN: loadMedicamentos()
// LÍNEA: ~250 (antes del SELECT query)
// ============================================================================

// ANTES (INSEGURO):
async function loadMedicamentos() {
  // ... código ...
  
  // Obtener medicamentos compartidos
  let medQuery = supabaseClient
    .from('medicamentos')
    .select('*')
    .or(`admin_id.is.null,admin_id.eq.${adminId}`)  // ❌ PROBLEMA: o() permite NULL
    .is('eliminado', false)
    .order('nombre');

// DESPUÉS (SEGURO):
async function loadMedicamentos() {
  // ... código ...
  
  // PRIMERO: Obtener admin_id del usuario
  const userContext = await getAdminIdForUser();
  if (!userContext) {
    console.error('❌ No se pudo obtener admin_id. Deteniendo carga de medicamentos.');
    showNotification('Error de seguridad: No se pudo verificar tu acceso', 'error');
    return;
  }

  const { adminId } = userContext;
  console.log('✓ Cargando medicamentos para admin:', adminId);

  // Obtener medicamentos compartidos
  let medQuery = supabaseClient
    .from('medicamentos')
    .select('*')
    .eq('admin_id', adminId)  // ✅ CORRECTO: Solo admin_id = adminId
    .is('eliminado', false)
    .order('nombre');
```

### Cambio 2: EN addMedicamento(), validar admin_id en INSERT

```javascript
// ============================================================================
// EN: addMedicamento() o función que hace INSERT
// LÍNEA: ~500
// ============================================================================

// ANTES (SIN VALIDACIÓN):
const newMedicine = {
  nombre: name,
  droga: drug,
  cantidad: qty,
  fecha_vencimiento: date,
  proveedor: provider,
  precio_compra: buyPrice,
  precio_venta: sellPrice,
  // ❌ NO ASIGNA admin_id
};

const { data, error } = await supabaseClient
  .from('medicamentos')
  .insert([newMedicine]);

// DESPUÉS (CON VALIDACIÓN):
const userContext = await getAdminIdForUser();
if (!userContext) {
  showError('Error de seguridad: No se pudo verificar tu acceso');
  return;
}

const newMedicine = {
  nombre: name,
  droga: drug,
  cantidad: qty,
  fecha_vencimiento: date,
  proveedor: provider,
  precio_compra: buyPrice,
  precio_venta: sellPrice,
  admin_id: userContext.adminId,  // ✅ CRÍTICO: Asignar admin_id
};

// Validar que solo ADMINS pueden crear medicamentos
if (userContext.rol !== 'admin') {
  showError('Solo los administradores pueden crear medicamentos');
  return;
}

const { data, error } = await supabaseClient
  .from('medicamentos')
  .insert([newMedicine]);

if (error) {
  console.error('❌ Error:', error.message);
  // Si el error es de RLS, significa que no tiene permisos
  if (error.message.includes('policy')) {
    showError('No tienes permisos para crear medicamentos. Error de seguridad.');
  }
  return;
}
```

### Cambio 3: EN editMedicamento(), validar admin_id en UPDATE

```javascript
// ============================================================================
// EN: editMedicamento() o función que hace UPDATE
// LÍNEA: ~600
// ============================================================================

// ANTES (SIN VALIDACIÓN):
const { data, error } = await supabaseClient
  .from('medicamentos')
  .update({
    nombre: editName.value,
    cantidad: editQty.value,
    // ... otros campos ...
  })
  .eq('id', editingId);

// DESPUÉS (CON VALIDACIÓN):
const userContext = await getAdminIdForUser();
if (!userContext) {
  showError('Error de seguridad: No se pudo verificar tu acceso');
  return;
}

// Validar que el medicamento pertenece al admin actual
const { data: existingMed } = await supabaseClient
  .from('medicamentos')
  .select('admin_id')
  .eq('id', editingId)
  .single();

if (existingMed?.admin_id !== userContext.adminId) {
  showError('No tienes permisos para editar este medicamento');
  return;
}

const { data, error } = await supabaseClient
  .from('medicamentos')
  .update({
    nombre: editName.value,
    cantidad: editQty.value,
    // ... otros campos ...
    // ❌ NO cambiar admin_id
  })
  .eq('id', editingId)
  .eq('admin_id', userContext.adminId);  // ✅ Validar admin_id
```

### Cambio 4: EN deleteMedicamento(), validar admin_id en DELETE

```javascript
// ============================================================================
// EN: deleteMedicamento() o función que hace DELETE
// LÍNEA: ~700
// ============================================================================

// ANTES (SIN VALIDACIÓN):
const { error } = await supabaseClient
  .from('medicamentos')
  .delete()
  .eq('id', id);

// DESPUÉS (CON VALIDACIÓN):
const userContext = await getAdminIdForUser();
if (!userContext) {
  showError('Error de seguridad: No se pudo verificar tu acceso');
  return;
}

// En lugar de DELETE verdadero, marcar como eliminado (soft delete)
const { error } = await supabaseClient
  .from('medicamentos')
  .update({ eliminado: true })
  .eq('id', id)
  .eq('admin_id', userContext.adminId);  // ✅ Validar admin_id

if (error) {
  if (error.message.includes('policy')) {
    showError('No tienes permisos para eliminar este medicamento');
  } else {
    showError('Error al eliminar');
  }
}
```

---

## 3️⃣ movements.js

### Cambio 1: EN loadMovements(), agregar filtro admin_id

```javascript
// ============================================================================
// EN: loadMovements()
// LÍNEA: ~142-154 (en la consulta de movimientos)
// ============================================================================

// ANTES (SIN FILTRO admin_id):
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
  .order('created_at', { ascending: false });  // ❌ Carga TODOS los movimientos

// DESPUÉS (CON FILTRO admin_id):
const userContext = await getAdminIdForUser();
if (!userContext) {
  console.error('❌ No se pudo obtener admin_id');
  showNotification('Error de seguridad: No se pudo verificar tu acceso', 'error');
  return;
}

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
  .eq('admin_id', userContext.adminId)  // ✅ CRÍTICO: Filtrar por admin_id
  .order('created_at', { ascending: false });
```

### Cambio 2: En toda consulta de movimientos, SIEMPRE filtrar admin_id

```javascript
// ============================================================================
// REGLA: Toda consulta a movimientos debe incluir .eq('admin_id', adminId)
// ============================================================================

// Buscar en todo movements.js por patrones como:
// supabaseClient.from('movimientos').select()
// Agregar .eq('admin_id', adminId) en TODAS las consultas

// EJEMPLO - Si hay un query de filtro:
// ANTES:
const filtered = await supabaseClient
  .from('movimientos')
  .select('*')
  .like('tipo_movimiento', searchTerm);

// DESPUÉS:
const userContext = await getAdminIdForUser();
const filtered = await supabaseClient
  .from('movimientos')
  .select('*')
  .eq('admin_id', userContext.adminId)  // ✅ AGREGAR SIEMPRE
  .like('tipo_movimiento', searchTerm);
```

---

## 4️⃣ permisos.js

### Cambio: EN crearVendedor(), asignar admin_id correcto

```javascript
// ============================================================================
// EN: SistemaPermisos.crearVendedor()
// LÍNEA: ~150
// ============================================================================

// ANTES (NO ASIGNA admin_id):
async crearVendedor(email, password) {
  if (!this.esAdmin()) {
    throw new Error('Solo los admins pueden crear vendedores');
  }

  try {
    // ... código que crea el usuario ...
    // ❌ No asigna admin_id correctamente
  }
}

// DESPUÉS (ASIGNA admin_id):
async crearVendedor(email, password) {
  if (!this.esAdmin()) {
    throw new Error('Solo los admins pueden crear vendedores');
  }

  try {
    // PASO 1: Obtener admin_id del admin actual
    const adminId = this.perfilUsuario.admin_id || this.perfilUsuario.id;
    
    if (!adminId) {
      throw new Error('No se pudo determinar admin_id');
    }

    console.log('✓ Creando vendedor para admin:', adminId);

    // PASO 2: Crear función en Supabase que reciba el admin_id
    // Esta función debe:
    // 1. Crear usuario en auth.users
    // 2. Crear perfil en profiles con admin_id = adminId del admin
    // 3. Retornar datos del nuevo vendedor

    const response = await supabaseClient.functions.invoke(
      'create-vendor',
      {
        body: {
          email: email,
          password: password,
          admin_id: adminId,  // ✅ CRÍTICO: Pasar admin_id
          created_by: this.usuarioActual.id
        }
      }
    );

    if (response.error) {
      throw new Error(response.error.message);
    }

    console.log('✓ Vendedor creado:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ Error creando vendedor:', error);
    throw error;
  }
}
```

---

## 5️⃣ auth.js

### Cambio: DESPUÉS del LOGIN exitoso, cargar admin_id

```javascript
// ============================================================================
// EN: handleLogin()
// LÍNEA: DESPUÉS del login exitoso (después del redirect)
// ============================================================================

// ANTES:
if (typeof sistemaPermisos !== 'undefined') {
  await sistemaPermisos.cargarPerfilUsuario();
}
window.location.href = "../index.html";

// DESPUÉS:
if (typeof sistemaPermisos !== 'undefined') {
  const perfil = await sistemaPermisos.cargarPerfilUsuario();
  
  // ✅ Guardar admin_id en window para acceso global
  if (perfil && perfil.admin_id) {
    window.adminIdActual = perfil.admin_id;
    window.rolActual = perfil.rol;
    console.log('✓ Admin ID cargado:', window.adminIdActual);
  } else {
    console.error('❌ Error: admin_id no encontrado');
  }
}

window.location.href = "../index.html";
```

---

## 🔍 CHECKLIST DE IMPLEMENTACIÓN

### Fase 1: Cambios en supabaseClient.js
- [ ] Agregar función `getAdminIdForUser()`
- [ ] Exportar como `window.getAdminIdForUser`
- [ ] Verificar que funciona en console

### Fase 2: Cambios en medicamentos.js
- [ ] Cambiar `.or()` por `.eq()` en SELECT
- [ ] Agregar validación admin_id en INSERT
- [ ] Agregar validación admin_id en UPDATE
- [ ] Agregar validación admin_id en DELETE
- [ ] Probar: Admin A crea medicamento
- [ ] Probar: Admin B NO ve medicamento de Admin A

### Fase 3: Cambios en movements.js
- [ ] Agregar `.eq('admin_id', adminId)` en SELECT
- [ ] Verificar TODAS las consultas de movimientos
- [ ] Probar: Admin A ve sus movimientos solamente

### Fase 4: Cambios en permisos.js
- [ ] Corregir creación de vendedor
- [ ] Pasar admin_id a Supabase Function
- [ ] Probar: Vendedor hereda admin_id del creador

### Fase 5: Cambios en auth.js
- [ ] Cargar admin_id después de login
- [ ] Guardar en window.adminIdActual
- [ ] Verificar en DevTools > Console

---

## 🧪 TESTING DESPUÉS DE CAMBIOS

### Test 1: Verificar aislamiento
```
1. Login como Admin A
2. Crear medicamento "Medicina A"
3. Logout
4. Login como Admin B
5. Verificar que NO ve "Medicina A"
6. Crear medicamento "Medicina B"
7. Login como Admin A
8. Verificar que NO ve "Medicina B"
```

### Test 2: Verificar seguridad RLS
```
1. Login como Admin A
2. Abrir DevTools > Console
3. Copiar id de medicamento de Admin B (si existe)
4. Ejecutar:
   supabaseClient
     .from('medicamentos')
     .select('*')
     .eq('id', 'id_de_admin_b')
5. Debe retornar array vacío (RLS lo protege)
```

### Test 3: Verificar vendedores
```
1. Login como Admin A
2. Crear vendedor "Vendedor A"
3. Login como Vendedor A
4. Verificar que ve medicamentos de Admin A
5. Logout
6. Login como Admin B
7. Crear vendedor "Vendedor B"
8. Login como Vendedor B
9. Verificar que NO ve medicamentos de Admin A
```

---

## ⚠️ ERRORES COMUNES

### Error: "admin_id" undefined
```
Causa: No llamaste getAdminIdForUser() antes de usar admin_id
Solución: Agregar await getAdminIdForUser() al inicio de la función
```

### Error: RLS policy violation
```
Causa: La consulta no incluye el filtro admin_id
Solución: Agregar .eq('admin_id', adminId) en el query
```

### Error: Vendedor no ve medicamentos
```
Causa: El vendedor no tiene admin_id asignado correctamente
Solución: Verificar que criarVendedor() asigna admin_id del creador
```

---

## 📞 VALIDACIÓN FINAL

Después de hacer TODOS los cambios:

1. ✅ Admin A ve solo sus medicamentos
2. ✅ Admin B ve solo sus medicamentos
3. ✅ Vendedor de Admin A ve solo medicamentos de Admin A
4. ✅ Vendedor de Admin A NO ve medicamentos de Admin B
5. ✅ RLS previene acceso incluso si se modifica frontend
6. ✅ Console sin errores
7. ✅ Network tab muestra consultas con filtro admin_id

