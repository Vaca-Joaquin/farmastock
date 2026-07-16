# 🏗️ ARQUITECTURA VISUAL - SISTEMA DE SEGURIDAD

---

## 1. FLUJO DE ACCESO DE DATOS

```
┌─────────────────────────────────────────────────────────────────┐
│                        USUARIO LOGUEADO                         │
│                      (Session Token JWT)                        │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  ▼
        ┌─────────────────────┐
        │ ¿Quién soy? ¿Cuál   │
        │ es mi admin_id?     │
        └────────┬────────────┘
                 │
        ┌────────▼──────────┐
        │ SELECT FROM       │
        │ profiles          │
        │ WHERE id = uid    │
        └────────┬──────────┘
                 │
        ┌────────▼──────────────────────────────────┐
        │ { adminId: uuid, rol: "admin" }           │
        │ GUARDADO en window.adminIdActual          │
        └────────┬──────────────────────────────────┘
                 │
                 ▼
    ┌────────────────────────────────┐
    │ TODAS las consultas FILTRAN:   │
    │ .eq('admin_id', adminId)       │
    └────────────────────────────────┘
                 │
     ┌───────────┴────────────┬────────────────┐
     │                        │                │
     ▼                        ▼                ▼
┌──────────────┐      ┌──────────────┐  ┌──────────────┐
│ MEDICAMENTOS │      │ MOVIMIENTOS  │  │   PROFILES   │
│              │      │              │  │              │
│ Filter:      │      │ Filter:      │  │ Filter:      │
│ admin_id=A   │      │ admin_id=A   │  │ admin_id=A   │
│              │      │              │  │              │
│ ✓ Ver datos  │      │ ✓ Ver datos  │  │ ✓ Ver dados  │
│ ✓ RLS ok     │      │ ✓ RLS ok     │  │ ✓ RLS ok     │
└──────────────┘      └──────────────┘  └──────────────┘
```

---

## 2. ARQUITECTURA DE BASE DE DATOS

```
┌─────────────────────────────────────────────────────────┐
│                   SUPABASE (PostgreSQL)                 │
│                                                         │
│  ┌──────────────────────────────────────────────────┐  │
│  │             AUTH.USERS (Supabase)                │  │
│  │ ┌────────────────────────────────────────────┐  │  │
│  │ │ id (uuid)                                  │  │  │
│  │ │ email                                      │  │  │
│  │ │ encrypted_password                         │  │  │
│  │ └────────────────────────────────────────────┘  │  │
│  └──────────────────┬───────────────────────────────┘  │
│                     │                                  │
│                     │ FOREIGN KEY                      │
│                     ▼                                  │
│  ┌──────────────────────────────────────────────────┐  │
│  │         PUBLIC.PROFILES (Nuestra tabla)          │  │
│  │ ┌────────────────────────────────────────────┐  │  │
│  │ │ id (uuid) ──► referencia a auth.users.id   │  │  │
│  │ │ email (de auth.users)                      │  │  │
│  │ │ rol ('admin' o 'vendedor')                 │  │  │
│  │ │ admin_id (uuid) ◄── NUEVA COLUMNA (KEY!)  │  │  │
│  │ │ created_by (uuid, quien me creó)           │  │  │
│  │ │ estado ('activo', 'inactivo', etc)         │  │  │
│  │ │ permisos (JSONB)                           │  │  │
│  │ │ created_at, updated_at                     │  │  │
│  │ └────────────────────────────────────────────┘  │  │
│  └──────────────────┬───────────────────────────────┘  │
│                     │                                  │
│         ┌───────────┴──────────────┐                  │
│         │                          │                  │
│         ▼                          ▼                  │
│  ┌─────────────────────────┐ ┌──────────────────────┐│
│  │  MEDICAMENTOS (admin_id)│ │ MOVIMIENTOS(admin_id)││
│  │ ┌─────────────────────┐ │ │ ┌──────────────────┐││
│  │ │ id                  │ │ │ │ id               │││
│  │ │ admin_id ◄── FK     │ │ │ │ admin_id ◄──FK   │││
│  │ │ nombre              │ │ │ │ medicamento_id   │││
│  │ │ droga               │ │ │ │ user_id          │││
│  │ │ cantidad            │ │ │ │ tipo_movimiento  │││
│  │ │ fecha_vencimiento   │ │ │ │ cantidad         │││
│  │ │ proveedor           │ │ │ │ created_at       │││
│  │ │ precio_compra       │ │ │ │ updated_at       │││
│  │ │ precio_venta        │ │ │ │                  │││
│  │ │ eliminado           │ │ │ └──────────────────┘││
│  │ └─────────────────────┘ │ └──────────────────────┘│
│  └─────────────────────────┘                         │
│                                                      │
│  ┌────────────────────────────────────────────────┐  │
│  │        ROW LEVEL SECURITY (RLS)                │  │
│  │  Habilitada en: profiles, medicamentos,        │  │
│  │  movimientos                                   │  │
│  │                                                │  │
│  │  16 POLÍTICAS:                                 │  │
│  │  • 4 en profiles                               │  │
│  │  • 4 en medicamentos                           │  │
│  │  • 4 en movimientos                            │  │
│  │  • 4 en permisos (custom)                      │  │
│  │                                                │  │
│  │  Verifican: admin_id = auth.uid()              │  │
│  └────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

---

## 3. FLUJO DE AISLAMIENTO POR ADMIN

```
ESCENARIO: Admin A vs Admin B

┌─────────────────────────────────────────────────────────┐
│                    USUARIO: Admin A                     │
│                    admin_id = uuid-A                    │
│                                                         │
│  INTENTO: Ver medicamentos                             │
│  ┌─────────────────────────────────────────────┐       │
│  │ SELECT * FROM medicamentos                 │       │
│  │ WHERE admin_id = auth.uid()  (= admin_id_A)│       │
│  └──────────────────┬──────────────────────────┘       │
│                     │                                  │
│                     ▼                                  │
│  ┌─────────────────────────────────────────────┐       │
│  │ RLS Policy:                                 │       │
│  │ ✓ admin_id = admin_id_A                     │       │
│  │ ✓ Usuario tiene permisos                    │       │
│  │ ✓ Token válido                              │       │
│  │ ✓ ACCESO PERMITIDO                          │       │
│  └─────────────────────────────────────────────┘       │
│                     │                                  │
│                     ▼                                  │
│  ┌─────────────────────────────────────────────┐       │
│  │ RESULTADO: Medicamentos de Admin A          │       │
│  │ ┌─────────────────────────────────────────┐ │       │
│  │ │ ID | nombre | admin_id                 │ │       │
│  │ │ 1  | Med-A  | admin_id_A               │ │       │
│  │ │ 2  | Med-A2 | admin_id_A               │ │       │
│  │ │ 3  | Med-A3 | admin_id_A               │ │       │
│  │ └─────────────────────────────────────────┘ │       │
│  └─────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                    USUARIO: Admin B                     │
│                    admin_id = uuid-B                    │
│                                                         │
│  INTENTO: Ver medicamentos                             │
│  ┌─────────────────────────────────────────────┐       │
│  │ SELECT * FROM medicamentos                 │       │
│  │ WHERE admin_id = auth.uid()  (= admin_id_B)│       │
│  └──────────────────┬──────────────────────────┘       │
│                     │                                  │
│                     ▼                                  │
│  ┌─────────────────────────────────────────────┐       │
│  │ RLS Policy:                                 │       │
│  │ ✗ admin_id = admin_id_B, NO admin_id_A     │       │
│  │ ✓ Usuario tiene permisos para su admin_id  │       │
│  │ ✓ Token válido                              │       │
│  │ ✓ ACCESO PERMITIDO (para su datos)          │       │
│  └─────────────────────────────────────────────┘       │
│                     │                                  │
│                     ▼                                  │
│  ┌─────────────────────────────────────────────┐       │
│  │ RESULTADO: Medicamentos de Admin B          │       │
│  │ ┌─────────────────────────────────────────┐ │       │
│  │ │ ID | nombre | admin_id                 │ │       │
│  │ │ 10 | Med-B  | admin_id_B               │ │       │
│  │ │ 11 | Med-B2 | admin_id_B               │ │       │
│  │ │ 12 | Med-B3 | admin_id_B               │ │       │
│  │ └─────────────────────────────────────────┘ │       │
│  └─────────────────────────────────────────────┘       │
│                                                         │
│  ¿VER medicamentos del Admin A?                        │
│  ┌─────────────────────────────────────────────┐       │
│  │ SELECT * FROM medicamentos                 │       │
│  │ WHERE admin_id = admin_id_A  (INTENTO)    │       │
│  └──────────────────┬──────────────────────────┘       │
│                     │                                  │
│                     ▼                                  │
│  ┌─────────────────────────────────────────────┐       │
│  │ RLS Policy:                                 │       │
│  │ ✗ admin_id_A ≠ auth.uid() (= admin_id_B)  │       │
│  │ ✗ NO PERMITIDO                              │       │
│  │ ✗ ACCESO DENEGADO                           │       │
│  └─────────────────────────────────────────────┘       │
│                     │                                  │
│                     ▼                                  │
│  ┌─────────────────────────────────────────────┐       │
│  │ RESULTADO: [] (Array vacío - SIN DATOS)     │       │
│  │ RLS protegió los datos de Admin A            │       │
│  └─────────────────────────────────────────────┘       │
└─────────────────────────────────────────────────────────┘
```

---

## 4. JERARQUÍA DE ROLES Y PERMISOS

```
┌─────────────────────────────────────────────────────────┐
│                     FARMACIA A                          │
│                  (Admin A: uuid-a)                      │
│                                                         │
│  ┌──────────────────────────────────────────────────┐  │
│  │ ADMIN A (rol='admin', admin_id=uuid-a)           │  │
│  │ ✓ Ver todo de la Farmacia A                      │  │
│  │ ✓ Crear medicamentos (admin_id=uuid-a)           │  │
│  │ ✓ Editar medicamentos de la Farmacia A           │  │
│  │ ✓ Eliminar medicamentos de la Farmacia A         │  │
│  │ ✓ Crear vendedores (herdan admin_id=uuid-a)      │  │
│  │ ✓ Ver todos los movimientos de la Farmacia A     │  │
│  │ ✗ Ver datos de Farmacia B                        │  │
│  │ ✗ Editar datos de Farmacia B                     │  │
│  └──────────────────┬───────────────────────────────┘  │
│                     │                                  │
│     ┌───────────────┴────────────────┐                │
│     │                                │                │
│     ▼                                ▼                │
│  ┌────────────────────────┐  ┌────────────────────────┐│
│  │ VENDEDOR A1            │  │ VENDEDOR A2            ││
│  │ (admin_id=uuid-a)      │  │ (admin_id=uuid-a)      ││
│  │ created_by=Admin A     │  │ created_by=Admin A     ││
│  │                        │  │                        ││
│  │ ✓ Ver medicamentos     │  │ ✓ Ver medicamentos     ││
│  │   de Farmacia A        │  │   de Farmacia A        ││
│  │ ✓ Crear movimientos    │  │ ✓ Crear movimientos    ││
│  │ ✗ Crear medicamentos   │  │ ✗ Crear medicamentos   ││
│  │ ✗ Editar medicamentos  │  │ ✗ Editar medicamentos  ││
│  │ ✗ Ver Farmacia B       │  │ ✗ Ver Farmacia B       ││
│  └────────────────────────┘  └────────────────────────┘│
│                                                         │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│                     FARMACIA B                          │
│                  (Admin B: uuid-b)                      │
│                                                         │
│  ┌──────────────────────────────────────────────────┐  │
│  │ ADMIN B (rol='admin', admin_id=uuid-b)           │  │
│  │ ✓ Ver todo de la Farmacia B                      │  │
│  │ ✓ Crear medicamentos (admin_id=uuid-b)           │  │
│  │ ✓ Editar medicamentos de la Farmacia B           │  │
│  │ ✓ Eliminar medicamentos de la Farmacia B         │  │
│  │ ✓ Crear vendedores (herdan admin_id=uuid-b)      │  │
│  │ ✓ Ver todos los movimientos de la Farmacia B     │  │
│  │ ✗ Ver datos de Farmacia A                        │  │
│  │ ✗ Editar datos de Farmacia A                     │  │
│  └──────────────────┬───────────────────────────────┘  │
│                     │                                  │
│     ┌───────────────┴────────────────┐                │
│     │                                │                │
│     ▼                                ▼                │
│  ┌────────────────────────┐  ┌────────────────────────┐│
│  │ VENDEDOR B1            │  │ VENDEDOR B2            ││
│  │ (admin_id=uuid-b)      │  │ (admin_id=uuid-b)      ││
│  │ created_by=Admin B     │  │ created_by=Admin B     ││
│  │                        │  │                        ││
│  │ ✓ Ver medicamentos     │  │ ✓ Ver medicamentos     ││
│  │   de Farmacia B        │  │   de Farmacia B        ││
│  │ ✓ Crear movimientos    │  │ ✓ Crear movimientos    ││
│  │ ✗ Crear medicamentos   │  │ ✗ Crear medicamentos   ││
│  │ ✗ Editar medicamentos  │  │ ✗ Editar medicamentos  ││
│  │ ✗ Ver Farmacia A       │  │ ✗ Ver Farmacia A       ││
│  └────────────────────────┘  └────────────────────────┘│
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## 5. FLUJO DE DATOS - INSERCIÓN DE MEDICAMENTO

```
┌──────────────────────────────┐
│ Admin A hace login            │
│ window.adminIdActual = uuid-a │
└──────────────────┬───────────┘
                   │
                   ▼
┌──────────────────────────────────────────┐
│ Admin A va a medicamentos.html            │
│ Click en "Agregar medicamento"            │
└──────────────────┬───────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────┐
│ Llena formulario:                         │
│ - Nombre: "Paracetamol"                   │
│ - Cantidad: 100                           │
│ - Precio: 5.00                            │
└──────────────────┬───────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────┐
│ Frontend: addMedicamento()                │
│ - Obtener admin_id (getAdminIdForUser())  │
│ - adminId = uuid-a                        │
└──────────────────┬───────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────┐
│ Frontend: Validar rol                     │
│ - rol = 'admin'? SÍ ✓                     │
└──────────────────┬───────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────┐
│ Objeto a insertar:                        │
│ {                                         │
│   nombre: "Paracetamol",                  │
│   cantidad: 100,                          │
│   precio: 5.00,                           │
│   admin_id: "uuid-a" ◄── CRÍTICO         │
│ }                                         │
└──────────────────┬───────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────┐
│ supabaseClient                            │
│   .from('medicamentos')                   │
│   .insert([objeto])                       │
└──────────────────┬───────────────────────┘
                   │
                   ▼
        ┌──────────────────────┐
        │ SUPABASE Backend     │
        │ (PostgreSQL + RLS)   │
        └──────────┬───────────┘
                   │
                   ▼
        ┌──────────────────────────────┐
        │ RLS Policy Validation:       │
        │ medicamentos_insert          │
        │                              │
        │ Verifica:                    │
        │ 1. auth.uid() = token?       │
        │    ✓ SÍ (token válido)       │
        │ 2. admin_id = auth.uid()?    │
        │    ✓ SÍ (uuid-a = uuid-a)    │
        │ 3. rol = 'admin'?            │
        │    ✓ SÍ (es admin)           │
        │                              │
        │ ✓ INSERTAR PERMITIDO         │
        └──────────┬───────────────────┘
                   │
                   ▼
        ┌──────────────────────────────┐
        │ INSERT EN medicamentos:       │
        │                              │
        │ id: (generado)               │
        │ admin_id: uuid-a             │
        │ nombre: "Paracetamol"        │
        │ cantidad: 100                │
        │ precio: 5.00                 │
        │ created_at: ahora            │
        │                              │
        │ ✓ INSERCIÓN EXITOSA          │
        └──────────┬───────────────────┘
                   │
                   ▼
        ┌──────────────────────────────┐
        │ Retorna al Frontend:         │
        │ { id: med-uuid, ... }        │
        └──────────┬───────────────────┘
                   │
                   ▼
        ┌──────────────────────────────┐
        │ Frontend:                    │
        │ - Mostrar notificación       │
        │ - Recargar lista             │
        │ ✓ Medicamento visible        │
        └──────────────────────────────┘
```

---

## 6. RLS - CAPAS DE PROTECCIÓN

```
┌────────────────────────────────────────────────────────────┐
│                     SOLICITUD USUARIO                      │
│                  (HTTP Request + JWT Token)                │
└────────────────────┬───────────────────────────────────────┘
                     │
                     ▼
        ┌────────────────────────────────┐
        │ CAPA 1: Autenticación           │
        │ ✓ ¿Token válido?                │
        │ ✓ ¿Usuario autenticado?         │
        │ ✓ ¿Token no expirado?           │
        └────────────┬───────────────────┘
                     │ (Si no pasa: 401 Unauthorized)
                     │
                     ▼
        ┌────────────────────────────────┐
        │ CAPA 2: Autorización            │
        │ ✓ ¿Qué rol tiene el usuario?    │
        │ ✓ ¿Quién es auth.uid()?         │
        │ ✓ ¿Cuál es su admin_id?         │
        └────────────┬───────────────────┘
                     │ (Si no pasa: 401 Forbidden)
                     │
                     ▼
        ┌────────────────────────────────┐
        │ CAPA 3: RLS Policy Check        │
        │ ✓ ¿La tabla tiene RLS?          │
        │ ✓ ¿Existen políticas?           │
        │ ✓ ¿admin_id = auth.uid()?       │
        │ ✓ ¿admin_id = admin_id usuario?│
        └────────────┬───────────────────┘
                     │ (Si no pasa: 403 Policy Violation)
                     │
                     ▼
        ┌────────────────────────────────┐
        │ CAPA 4: Integridad de Datos    │
        │ ✓ ¿Foreign keys válidas?        │
        │ ✓ ¿admin_id no null?            │
        │ ✓ ¿admin_id existe en profiles?│
        └────────────┬───────────────────┘
                     │ (Si no pasa: Error de constraint)
                     │
                     ▼
        ┌────────────────────────────────┐
        │ ✓ ACCESO PERMITIDO              │
        │ Ejecutar query                  │
        └────────────────────────────────┘
```

---

## 7. INTENTO DE INTRUSION - RLS LO BLOQUEA

```
┌──────────────────────────────────────────────────┐
│ Admin A intenta "hackear" accediendo a Admin B   │
│                                                  │
│ Abre DevTools > Console y ejecuta:               │
│                                                  │
│ supabaseClient                                   │
│   .from('medicamentos')                          │
│   .select('*')                                   │
│   .eq('admin_id', 'admin_id_B')  ◄── Intento   │
└──────────────────┬───────────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────────┐
│ Request enviada a Supabase:                      │
│ - auth.uid() = admin_a_uuid                      │
│ - admin_id en query = admin_b_uuid               │
│ - SQL: SELECT * FROM medicamentos                │
│         WHERE admin_id = admin_b_uuid            │
└──────────────────┬───────────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────────┐
│ RLS Policy Evaluation:                           │
│                                                  │
│ SELECT policy for medicamentos:                  │
│ "admin_id = auth.uid()"                          │
│                                                  │
│ Verificar:                                       │
│ ✗ admin_b_uuid = admin_a_uuid?  NO              │
│ ✗ Intento de acceso denegado                    │
└──────────────────┬───────────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────────┐
│ RESULTADO: [] (Array vacío)                      │
│                                                  │
│ En Console:                                      │
│ data = []                                        │
│ error = null  (no error, solo no hay datos)      │
│                                                  │
│ ✓ RLS Protegió los datos                         │
│ ✓ Admin A no puede ver datos de Admin B          │
│ ✓ Seguridad garantizada                          │
└──────────────────────────────────────────────────┘
```

---

## 8. TIMELINE DE IMPLEMENTACIÓN

```
DÍA 1 - PLANIFICACIÓN (1 hora)
├─ Leer documentación (30 min)
├─ Crear backup (10 min)
└─ Preparar ambiente (20 min)

DÍA 2 - IMPLEMENTACIÓN BD (90 min)
├─ Script 1: Profiles (10 min)
├─ Script 2: Medicamentos (15 min)
├─ Script 3: Movimientos (15 min)
├─ Auditoría (20 min)
├─ Script 4: RLS Policies (15 min)
└─ Verificación RLS (15 min)

DÍA 2 - IMPLEMENTACIÓN FRONTEND (90 min)
├─ supabaseClient.js (10 min)
├─ medicamentos.js (30 min)
├─ movements.js (20 min)
├─ permisos.js (15 min)
├─ auth.js (10 min)
└─ Testing básico (5 min)

DÍA 3 - TESTING (60 min)
├─ Test aislamiento admins (15 min)
├─ Test aislamiento vendedores (15 min)
├─ Test seguridad RLS (20 min)
└─ Validación final (10 min)

DÍA 3 - DEPLOY (30 min)
├─ Deploy a staging (15 min)
├─ Verificación producción (10 min)
└─ Monitoreo (5 min)
```

---

## 9. MATRIZ DE PERMISOS (RLS)

```
┌────────────────────┬──────────────┬──────────────┬──────────────┐
│ Operación          │ ADMIN        │ VENDEDOR     │ OTRO_ADMIN   │
├────────────────────┼──────────────┼──────────────┼──────────────┤
│ Ver sus datos      │ ✓ SÍ         │ ✓ SÍ         │ ✓ SÍ (suyo)  │
│ Ver otro admin     │ ✗ NO         │ ✗ NO         │ ✗ NO         │
│ Crear medicamento  │ ✓ SÍ         │ ✗ NO         │ ✓ SÍ (suyo)  │
│ Editar medicamento │ ✓ SÍ (suyo)  │ ✗ NO         │ ✗ NO         │
│ Eliminar med.      │ ✓ SÍ (suyo)  │ ✗ NO         │ ✗ NO         │
│ Crear movimiento   │ ✓ SÍ         │ ✓ SÍ         │ ✗ NO         │
│ Editar movimiento  │ ✓ SÍ (suyo)  │ ✗ NO         │ ✗ NO         │
│ Eliminar mov.      │ ✓ SÍ (suyo)  │ ✗ NO         │ ✗ NO         │
│ Crear vendedor     │ ✓ SÍ         │ ✗ NO         │ ✓ SÍ (suyo)  │
│ Ver vendedores     │ ✓ SÍ (suyos) │ ✗ NO         │ ✓ SÍ (suyos) │
└────────────────────┴──────────────┴──────────────┴──────────────┘

LEYENDA:
✓ SÍ = Permitido
✗ NO = Denegado por RLS
(suyo) = Solo si admin_id coincide
```

---

## 10. FLUJO DE DEBUGGING

```
┌─ Problem: "¿Por qué no veo mis medicamentos?"
│
├─ Check 1: ¿Estoy logueado?
│  └─ console.log(window.adminIdActual)
│     • Si undefined: problema en login
│     • Si uuid: ok, continuar
│
├─ Check 2: ¿admin_id está en medicamentos?
│  └─ En Supabase SQL Editor:
│     SELECT COUNT(*) FROM medicamentos 
│     WHERE admin_id IS NULL;
│     • Si > 0: hay medicamentos sin owner
│     • Si = 0: ok, continuar
│
├─ Check 3: ¿RLS está habilitado?
│  └─ SELECT rowsecurity FROM pg_tables
│     WHERE tablename = 'medicamentos';
│     • Si false: habilitar RLS
│     • Si true: ok, continuar
│
├─ Check 4: ¿Las políticas existen?
│  └─ SELECT * FROM pg_policies 
│     WHERE tablename = 'medicamentos';
│     • Si 0 filas: crear políticas
│     • Si >= 4: ok, continuar
│
└─ Check 5: ¿El filtro es correcto?
   └─ En DevTools Network tab:
      Ver query de SELECT
      • Incluye .eq('admin_id', myId)? SÍ
      • No tiene .or()? SÍ
      • ok: problema resuelto
```

---

**Esta arquitectura garantiza: Aislamiento 100% a nivel de BD, protección contra intentos de intrusión, y cumplimiento de requisitos de seguridad. ✅**

