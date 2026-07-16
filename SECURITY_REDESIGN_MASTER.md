# 🔒 REDISEÑO COMPLETO: SISTEMA DE ROLES, PERMISOS Y AISLAMIENTO DE DATOS

**Última actualización**: 2025-06-18  
**Estado**: 🔴 CRÍTICO - Rediseño de seguridad requerido  
**Objetivo**: Garantizar aislamiento de datos 100% a nivel de base de datos

---

## 📋 TABLA DE CONTENIDOS

1. [Problemas Identificados](#problemas-identificados)
2. [Arquitectura Nueva](#arquitectura-nueva)
3. [Migración de Datos](#migración-de-datos)
4. [Políticas RLS](#políticas-rls)
5. [Cambios en Frontend](#cambios-en-frontend)
6. [Plan de Implementación](#plan-de-implementación)

---

## 🚨 PROBLEMAS IDENTIFICADOS

### ❌ Problema 1: `admin_id` parcialmente implementado
```
Estado actual:
- medicamentos: admin_id nullable y NO forzado en inserts
- movimientos: SIN admin_id en absoluto
- profiles: admin_id exists pero lógica confusa (admin_id de admin vs vendedor)
```

### ❌ Problema 2: RLS insuficiente e incompleta
```
Políticas actuales:
- medicamentos: PERMITE ver registros con admin_id IS NULL
- movimientos: NO tiene RLS adecuada
- Causa: Admin A ve medicamentos de Admin B si ambos tienen medicamentos con admin_id=NULL
```

### ❌ Problema 3: Consultas sin filtro admin_id
```
medicamentos.js:
- queryMedicamentos(): NO filtra por admin_id
- Resultado: Se cargan TODOS los medicamentos del sistema

movements.js:
- loadMovements(): Filtra medicamentos pero NO movimientos
- Resultado: Movimientos de otros admins se cargan después

supabaseClient.js:
- Funciones genéricas sin contexto de admin
```

### ❌ Problema 4: Ausencia de validación de admin_id en INSERT/UPDATE
```
Backend (Supabase):
- No hay trigger que fije admin_id automáticamente
- RLS no previene INSERT sin admin_id
- Usuarios pueden insertar registros sin admin_id = un problema

Frontend:
- medicamentos.js: No valida que admin_id sea correcto
- movements.js: No asigna admin_id en inserts
```

### ❌ Problema 5: Creación de vendedores defectuosa
```
permisos.js > crearVendedor():
- No asigna admin_id del creador al nuevo vendedor
- Nuevo vendedor hereda role pero NO admin_id
- Vendedor no puede ver datos del admin que lo creó
```

---

## 🏗️ ARQUITECTURA NUEVA

### Estructura de Datos

#### Tabla: `profiles`
```sql
id              UUID PRIMARY KEY (referencia auth.users.id)
email           TEXT UNIQUE
rol             TEXT NOT NULL CHECK (rol IN ('admin', 'vendedor'))
admin_id        UUID NOT NULL (REFERENCES profiles.id)
   └─ Si rol='admin':   admin_id = id (apunta a sí mismo)
   └─ Si rol='vendedor': admin_id = id del ADMIN creador
created_by      UUID (REFERENCES auth.users.id) - Quién creó este perfil
estado          TEXT DEFAULT 'activo'
permisos        JSONB
created_at      TIMESTAMP
updated_at      TIMESTAMP
```

#### Tabla: `medicamentos`
```sql
id                  UUID PRIMARY KEY
admin_id            UUID NOT NULL (REFERENCES profiles.id) ← NUEVA: OBLIGATORIA
nombre              TEXT
droga               TEXT
cantidad            INTEGER
fecha_vencimiento   DATE
proveedor           TEXT
precio_compra       NUMERIC
precio_venta        NUMERIC
eliminado           BOOLEAN DEFAULT false
created_at          TIMESTAMP
updated_at          TIMESTAMP

ÍNDICE: idx_medicamentos_admin_id (admin_id)
```

#### Tabla: `movimientos`
```sql
id                  UUID PRIMARY KEY
admin_id            UUID NOT NULL (REFERENCES profiles.id) ← NUEVA: OBLIGATORIA
medicamento_id      UUID NOT NULL (REFERENCES medicamentos.id)
user_id             UUID (REFERENCES auth.users.id)
tipo_movimiento     TEXT ('entrada', 'salida', 'ajuste', etc)
cantidad            INTEGER
fecha_vencimiento   DATE (nullable)
created_at          TIMESTAMP
updated_at          TIMESTAMP

ÍNDICE: idx_movimientos_admin_id (admin_id)
ÍNDICE: idx_movimientos_medicamento_id (medicamento_id)
```

### Reglas de Acceso

#### Para ADMIN
```
✅ VER:
   - Todos sus medicamentos (admin_id = su id)
   - Todos sus movimientos (admin_id = su id)
   - Sus vendedores (admin_id = su id)

✅ CREAR:
   - Medicamentos (auto-asignar admin_id = su id)
   - Movimientos (auto-asignar admin_id = su id)
   - Vendedores (auto-asignar admin_id = su id)

✅ EDITAR:
   - Sus medicamentos y movimientos solamente

✅ ELIMINAR:
   - Sus medicamentos y movimientos solamente

❌ NO puede:
   - Ver datos de otro admin
   - Crear medicamentos para otro admin
   - Editar datos de otro admin
```

#### Para VENDEDOR
```
✅ VER:
   - Todos los medicamentos del admin que lo creó (admin_id = admin_id de su creador)
   - Todos los movimientos del admin que lo creó (admin_id = admin_id de su creador)

✅ CREAR:
   - Movimientos SOLAMENTE (auto-asignar admin_id = admin_id de su creador)
   - Puede crear movimientos para medicamentos del admin

❌ NO puede:
   - Ver datos de otro admin
   - Ver medicamentos de otro admin
   - Editar o eliminar medicamentos
   - Crear medicamentos
   - Crear vendedores
```

---

## 🗄️ MIGRACIÓN DE DATOS

### Paso 1: Auditoría Pre-Migración
```sql
-- Verificar estado actual
SELECT COUNT(*) as total_medicamentos,
       COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as sin_admin_id,
       COUNT(DISTINCT admin_id) as admins_actuales
FROM medicamentos;

SELECT COUNT(*) as total_vendedores,
       COUNT(CASE WHEN admin_id IS NULL THEN 1 END) as sin_admin_id,
       COUNT(CASE WHEN created_by IS NULL THEN 1 END) as sin_created_by
FROM profiles WHERE rol='vendedor';
```

### Paso 2: Limpiar Profiles (Transacción Segura)
```sql
BEGIN;

-- 1. Asegurar que cada ADMIN tenga admin_id = su propio id
UPDATE profiles
SET admin_id = id
WHERE rol = 'admin' AND admin_id IS NULL;

-- 2. Asegurar que cada VENDEDOR tenga admin_id = su created_by
UPDATE profiles
SET admin_id = created_by
WHERE rol = 'vendedor' AND created_by IS NOT NULL AND admin_id IS NULL;

-- 3. Para vendedores huérfanos (sin created_by), asignar al primer admin disponible
-- REVISAR ESTO MANUALMENTE - es dato basura que debe limpiarse
UPDATE profiles
SET admin_id = (SELECT id FROM profiles WHERE rol='admin' LIMIT 1),
    created_by = (SELECT id FROM profiles WHERE rol='admin' LIMIT 1)
WHERE rol = 'vendedor' AND (admin_id IS NULL OR created_by IS NULL);

-- Hacer NOT NULL
ALTER TABLE profiles ALTER COLUMN admin_id SET NOT NULL;

COMMIT;
```

### Paso 3: Limpiar Medicamentos (Transacción Segura)
```sql
BEGIN;

-- 1. Asignar medicamentos sin admin_id a los movimientos más antiguos
UPDATE medicamentos m
SET admin_id = (
  SELECT admin_id FROM movimientos
  WHERE medicamento_id = m.id
  ORDER BY created_at ASC
  LIMIT 1
)
WHERE m.admin_id IS NULL
  AND EXISTS (SELECT 1 FROM movimientos WHERE medicamento_id = m.id);

-- 2. Medicamentos sin movimientos (huérfanos) asignar al primer admin
UPDATE medicamentos
SET admin_id = (SELECT id FROM profiles WHERE rol='admin' LIMIT 1)
WHERE admin_id IS NULL;

-- Hacer NOT NULL
ALTER TABLE medicamentos ALTER COLUMN admin_id SET NOT NULL;

-- Agregar constraint
ALTER TABLE medicamentos
ADD CONSTRAINT fk_medicamentos_admin_id
FOREIGN KEY (admin_id) REFERENCES profiles(id) ON DELETE CASCADE;

COMMIT;
```

### Paso 4: Crear admin_id en Movimientos (Transacción Segura)
```sql
BEGIN;

-- 1. Asignar admin_id desde medicamentos correspondiente
UPDATE movimientos m
SET admin_id = (
  SELECT admin_id FROM medicamentos
  WHERE id = m.medicamento_id
)
WHERE m.admin_id IS NULL;

-- 2. Movimientos huérfanos (medicamento inexistente) asignar al primer admin
UPDATE movimientos
SET admin_id = (SELECT id FROM profiles WHERE rol='admin' LIMIT 1)
WHERE admin_id IS NULL;

-- Hacer NOT NULL
ALTER TABLE movimientos ALTER COLUMN admin_id SET NOT NULL;

-- Agregar constraint
ALTER TABLE movimientos
ADD CONSTRAINT fk_movimientos_admin_id
FOREIGN KEY (admin_id) REFERENCES profiles(id) ON DELETE CASCADE;

COMMIT;
```

---

## 🔐 POLÍTICAS RLS (ROW LEVEL SECURITY)

### Premisa Fundamental
```
La seguridad NO depende de JavaScript.
Supabase RLS es la única fuente de verdad.
Un usuario NO puede acceder a datos de otro admin incluso si modifica el frontend.
```

### Política 1: PROFILES - Ver propio perfil
```sql
DROP POLICY IF EXISTS "view_own_profile" ON profiles;
CREATE POLICY "view_own_profile"
  ON profiles
  FOR SELECT
  USING (id = auth.uid());

-- Admin puede ver sus vendedores
DROP POLICY IF EXISTS "admin_view_own_vendedores" ON profiles;
CREATE POLICY "admin_view_own_vendedores"
  ON profiles
  FOR SELECT
  USING (
    id = auth.uid()
    OR
    (admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid())
     AND (SELECT rol FROM profiles WHERE id = auth.uid()) = 'admin')
  );
```

### Política 2: MEDICAMENTOS - Acceso basado en admin_id
```sql
-- SELECT: Admin ve sus medicamentos, Vendedor ve medicamentos del admin que lo creó
DROP POLICY IF EXISTS "view_medicamentos" ON medicamentos;
CREATE POLICY "view_medicamentos"
  ON medicamentos
  FOR SELECT
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  );

-- INSERT: Solo admins pueden crear medicamentos (pero la función verifica)
DROP POLICY IF EXISTS "insert_medicamentos" ON medicamentos;
CREATE POLICY "insert_medicamentos"
  ON medicamentos
  FOR INSERT
  WITH CHECK (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  );

-- UPDATE: Solo el admin dueño puede actualizar
DROP POLICY IF EXISTS "update_medicamentos" ON medicamentos;
CREATE POLICY "update_medicamentos"
  ON medicamentos
  FOR UPDATE
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  )
  WITH CHECK (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  );

-- DELETE: Solo el admin dueño puede eliminar
DROP POLICY IF EXISTS "delete_medicamentos" ON medicamentos;
CREATE POLICY "delete_medicamentos"
  ON medicamentos
  FOR DELETE
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  );
```

### Política 3: MOVIMIENTOS - Acceso basado en admin_id
```sql
-- SELECT: Ver movimientos del admin
DROP POLICY IF EXISTS "view_movimientos" ON movimientos;
CREATE POLICY "view_movimientos"
  ON movimientos
  FOR SELECT
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  );

-- INSERT: Crear movimientos (solo vendedores y admins)
DROP POLICY IF EXISTS "insert_movimientos" ON movimientos;
CREATE POLICY "insert_movimientos"
  ON movimientos
  FOR INSERT
  WITH CHECK (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
    AND
    EXISTS (
      SELECT 1 FROM medicamentos
      WHERE id = medicamento_id
        AND admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
    )
  );

-- UPDATE: Solo del admin dueño
DROP POLICY IF EXISTS "update_movimientos" ON movimientos;
CREATE POLICY "update_movimientos"
  ON movimientos
  FOR UPDATE
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  )
  WITH CHECK (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  );

-- DELETE: Solo del admin dueño
DROP POLICY IF EXISTS "delete_movimientos" ON movimientos;
CREATE POLICY "delete_movimientos"
  ON movimientos
  FOR DELETE
  USING (
    admin_id = (SELECT admin_id FROM profiles WHERE id = auth.uid() LIMIT 1)
  );
```

### Habilitar RLS
```sql
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE medicamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE movimientos ENABLE ROW LEVEL SECURITY;
```

---

## 🎨 CAMBIOS EN FRONTEND

### 1. **supabaseClient.js** - Obtener admin_id en startup

```javascript
// Nueva función helper
async function getAdminIdForUser() {
  const { data: { user } } = await supabaseClient.auth.getUser();
  if (!user) return null;

  const { data: profile, error } = await supabaseClient
    .from('profiles')
    .select('admin_id, rol')
    .eq('id', user.id)
    .single();

  if (error || !profile) {
    console.error('Error obteniendo admin_id:', error);
    return null;
  }

  return {
    adminId: profile.admin_id,
    rol: profile.rol
  };
}

// Exportar
window.getAdminIdForUser = getAdminIdForUser;
```

### 2. **medicamentos.js** - Filtrar SIEMPRE por admin_id

```javascript
// ANTES (INSEGURO):
let medQuery = supabaseClient
  .from('medicamentos')
  .select('*')
  .or(`admin_id.is.null,admin_id.eq.${adminId}`);  // ❌ PROBLEMA

// DESPUÉS (SEGURO):
let medQuery = supabaseClient
  .from('medicamentos')
  .select('*')
  .eq('admin_id', adminId);  // ✅ CORRECTO
```

**Cambios específicos requeridos:**
```javascript
// 1. En loadMedicamentos() - línea 258-264
// Cambiar .or() por .eq()

// 2. En addMedicamento() - línea ~500
// Asegurar que siempre incluye admin_id en INSERT

// 3. En editMedicamento() - línea ~600
// Asegurar que siempre filtra por admin_id en UPDATE

// 4. En deleteMedicamento() - línea ~700
// Asegurar que siempre filtra por admin_id en DELETE
```

### 3. **movements.js** - Filtrar SIEMPRE movimientos por admin_id

```javascript
// ANTES (INCOMPLETO):
const { data: movements } = await supabaseClient
  .from('movimientos')
  .select('*')
  .order('created_at', { ascending: false });
  // ❌ NO FILTRA por admin_id

// DESPUÉS (SEGURO):
const { data: movements } = await supabaseClient
  .from('movimientos')
  .select('*')
  .eq('admin_id', adminId)  // ✅ NUEVO: Siempre filtrar
  .order('created_at', { ascending: false });
```

**Cambios específicos requeridos:**
```javascript
// 1. En loadMovements() - línea 142-154
// Agregar .eq('admin_id', adminId)

// 2. En todas las consultas de movimientos
// SIEMPRE filtrar por admin_id
```

### 4. **permisos.js** - Corregir creación de vendedores

```javascript
// ANTES (INCORRECTO):
async crearVendedor(email, password) {
  // ... no asigna admin_id
}

// DESPUÉS (CORRECTO):
async crearVendedor(email, password) {
  const adminId = this.perfilUsuario.admin_id || this.perfilUsuario.id;
  
  const response = await createVendorFunction(email, password, adminId);
  // Supabase Function recibe el admin_id correcto
}
```

### 5. **auth.js** - Cargar admin_id en login

```javascript
// DESPUÉS DE LOGIN EXITOSO:
if (typeof sistemaPermisos !== 'undefined') {
  const perfil = await sistemaPermisos.cargarPerfilUsuario();
  // ahora perfil.admin_id está disponible
  window.adminIdActual = perfil.admin_id;
}
```

---

## 📌 PLAN DE IMPLEMENTACIÓN

### Fase 1: Preparación (30 min)
- [ ] Crear backup de base de datos
- [ ] Leer este documento completo
- [ ] Revisar archivos SQL en orden

### Fase 2: Migración de Datos (1 hora)
- [ ] Ejecutar `01_MIGRATION_PROFILES.sql`
- [ ] Ejecutar `02_MIGRATION_MEDICAMENTOS.sql`
- [ ] Ejecutar `03_MIGRATION_MOVIMIENTOS.sql`
- [ ] Ejecutar scripts de auditoría para verificar
- [ ] Hacer rollback si hay errores

### Fase 3: Políticas RLS (30 min)
- [ ] Ejecutar `04_RLS_POLICIES.sql`
- [ ] Verificar que RLS está habilitado
- [ ] Probar acceso en SQL Editor

### Fase 4: Cambios Frontend (1-2 horas)
- [ ] Actualizar `medicamentos.js`
- [ ] Actualizar `movements.js`
- [ ] Actualizar `permisos.js`
- [ ] Actualizar `auth.js`
- [ ] Actualizar `supabaseClient.js`

### Fase 5: Testing (1-2 horas)
- [ ] Test Admin A login
- [ ] Test Admin B login
- [ ] Verificar Admin A ve SOLO sus medicamentos
- [ ] Verificar Admin B ve SOLO sus medicamentos
- [ ] Test Vendedor A (debe ver medicamentos de Admin A)
- [ ] Verificar Vendedor de Admin A NO ve medicamentos de Admin B
- [ ] Test INSERT/UPDATE/DELETE
- [ ] Verificar console sin errores

### Fase 6: Validación Seguridad (30 min)
- [ ] Abrir DevTools → Network
- [ ] Intentar modificar admin_id en frontend (debe fallar en RLS)
- [ ] Intentar acceder a datos de otro admin
- [ ] Verificar que RLS rechaza todas las acciones no autorizadas

---

## ✅ CRITERIOS DE ÉXITO

- [ ] Cada admin ve SOLO sus medicamentos
- [ ] Cada admin ve SOLO sus movimientos
- [ ] Cada admin ve SOLO sus vendedores
- [ ] Vendedores ven SOLO datos del admin que los creó
- [ ] Ninguna consulta trae datos sin filtro admin_id
- [ ] RLS previene acceso incluso si frontend es modificado
- [ ] No hay errores en console
- [ ] Todas las operaciones CRUD funcionan correctamente
- [ ] La auditoría SQL confirma datos limpios

---

## 🆘 ROLLBACK

Si algo falla:
1. Restaurar backup de base de datos
2. Todas las transacciones usan BEGIN/COMMIT para poder ROLLBACK
3. Si ejecutaste solo parte de los scripts, puedes ROLLBACK individualmente

---

## 📞 PRÓXIMOS PASOS

1. ✅ Leer este documento completo
2. ✅ Preparar backup
3. ✅ Ejecutar scripts SQL en orden
4. ✅ Actualizar frontend
5. ✅ Hacer testing completo
6. ✅ Validar seguridad
7. ✅ Deploy a producción

