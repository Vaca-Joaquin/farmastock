# 📌 GUÍA RÁPIDA - REDISEÑO DE SEGURIDAD

**Para empezar AHORA mismo - Léme esto primero (5 minutos)**

---

## 🎯 EL PROBLEMA (En una oración)

Actualmente, Admin A y Admin B pueden ver medicamentos del otro porque falta aislamiento por `admin_id` en base de datos y RLS.

---

## ✅ LA SOLUCIÓN (En una oración)

Agregar `admin_id` a todas las tablas + RLS en Supabase = Aislamiento 100% garantizado a nivel de BD.

---

## 📚 DOCUMENTOS EN ORDEN

### 1️⃣ **SECURITY_REDESIGN_MASTER.md** (Léme PRIMERO)
- Explicación del problema
- Arquitectura nueva
- Reglas de acceso
- Scripts SQL ordenados

**Tiempo**: 20 minutos

---

### 2️⃣ **IMPLEMENTATION_STEP_BY_STEP.md** (Guía práctica)
- Pasos específicos para implementar
- Qué hacer en cada fase
- Cómo verificar cada paso

**Tiempo**: Seguir paso a paso (3-4 horas total)

---

### 3️⃣ **FRONTEND_CHANGES_REQUIRED.md** (Cambios en código)
- Exactamente qué cambiar
- Dónde cambiar
- Antes/Después comparación

**Tiempo**: Referencia durante desarrollo

---

### 4️⃣ **AUDIT_AND_VALIDATION_FINAL.md** (Verificación)
- Checklist de auditoría
- Tests a ejecutar
- Validación final

**Tiempo**: Al final para verificar todo funciona

---

## ⚡ QUICK START (30 segundos)

```
1. Backup de BD (Supabase Dashboard)
2. Ejecutar 4 scripts SQL en orden
3. Actualizar 5 archivos JS
4. Testing
5. Deploy
```

---

## 🔄 FASES (¿Cuánto tiempo cada una?)

| Fase | Tarea | Tiempo |
|------|-------|--------|
| 1 | Backup + preparación | 15 min |
| 2 | Scripts SQL | 45 min |
| 3 | RLS policies | 15 min |
| 4 | Frontend | 60 min |
| 5 | Testing | 60 min |
| 6 | Validación seguridad | 30 min |
| **TOTAL** | | **225 min** |

---

## 🗂️ ARCHIVOS NECESARIOS

### SQL Scripts (en `/sql/`)
```
01_MIGRATION_PROFILES.sql      ← Ejecutar 1º
02_MIGRATION_MEDICAMENTOS.sql  ← Ejecutar 2º
03_MIGRATION_MOVIMIENTOS.sql   ← Ejecutar 3º
04_RLS_POLICIES.sql            ← Ejecutar 4º
```

### Frontend Files (en `/js/`)
```
supabaseClient.js  ← Agregar función getAdminIdForUser()
medicamentos.js    ← Cambiar .or() → .eq()
movements.js       ← Agregar filtro admin_id
permisos.js        ← Corregir creación de vendedores
auth.js            ← Cargar admin_id en login
```

---

## 🔐 CAMBIOS CLAVE

### Base de Datos
```sql
-- ANTES: medicamentos sin admin_id
CREATE TABLE medicamentos (
  id uuid,
  nombre text,
  cantidad int
);

-- DESPUÉS: medicamentos con admin_id obligatorio
CREATE TABLE medicamentos (
  id uuid,
  admin_id uuid NOT NULL,  ← NUEVO
  nombre text,
  cantidad int,
  CONSTRAINT fk_admin_id FOREIGN KEY (admin_id) REFERENCES profiles(id)
);
```

### Frontend
```javascript
// ANTES: Sin filtro admin_id
let data = await supabaseClient
  .from('medicamentos')
  .select('*')
  .or(`admin_id.is.null,admin_id.eq.${adminId}`);  // ❌ INSEGURO

// DESPUÉS: Con filtro admin_id
let data = await supabaseClient
  .from('medicamentos')
  .select('*')
  .eq('admin_id', adminId);  // ✅ SEGURO
```

### Row Level Security (RLS)
```sql
-- ANTES: Sin RLS
-- Cualquier usuario autenticado puede ver todo

-- DESPUÉS: Con RLS
CREATE POLICY "medicamentos_view"
  ON medicamentos FOR SELECT
  USING (admin_id = auth.uid());  -- Solo su admin_id
```

---

## ✨ RESULTADO

### Antes (Inseguro ❌)
```
Admin A login → ve medicamentos A + todos sin admin_id
Admin B login → ve medicamentos B + todos sin admin_id
                ↓
         MEZCLA DE DATOS ❌
```

### Después (Seguro ✅)
```
Admin A login → ve SOLO medicamentos A
Admin B login → ve SOLO medicamentos B
                ↓
       AISLAMIENTO 100% ✅
```

---

## 📊 CHECKLIST SIMPLIFICADO

### Base de Datos
- [ ] Script 1 ejecutado (profiles)
- [ ] Script 2 ejecutado (medicamentos)
- [ ] Script 3 ejecutado (movimientos)
- [ ] Script 4 ejecutado (RLS)
- [ ] Verificar: 0 registros sin admin_id

### Frontend
- [ ] supabaseClient.js actualizado
- [ ] medicamentos.js actualizado
- [ ] movements.js actualizado
- [ ] permisos.js actualizado
- [ ] auth.js actualizado
- [ ] Verificar: Sin errores en DevTools

### Testing
- [ ] Admin A ve SOLO sus medicamentos
- [ ] Admin B ve SOLO sus medicamentos
- [ ] Vendedor ve SOLO medicamentos de su admin
- [ ] RLS bloquea acceso no autorizado
- [ ] Console sin errores

---

## 🆘 PROBLEMAS COMUNES

### "Sigo viendo medicamentos de otro admin"
```
Causa: No actualizaste medicamentos.js
Solución: Buscar .or() en medicamentos.js línea ~264
          Cambiar por .eq('admin_id', adminId)
```

### "Vendedor no ve medicamentos"
```
Causa: admin_id no asignado en permisos.js
Solución: Agregar admin_id en crearVendedor()
          Pasar al Supabase Function
```

### "RLS policy violation error"
```
Causa: Consulta no incluye filtro admin_id
Solución: Agregar .eq('admin_id', adminId)
          A TODAS las consultas
```

---

## 📞 NEXT STEPS

### Ahora (Siguientes 30 minutos)
1. [ ] Leer SECURITY_REDESIGN_MASTER.md
2. [ ] Crear backup en Supabase
3. [ ] Preparar ambiente

### Próximas horas
4. [ ] Ejecutar Scripts SQL (Fase 2-3)
5. [ ] Actualizar Frontend (Fase 4)
6. [ ] Testing (Fase 5-6)

### Cuando termines
7. [ ] Deploy a staging
8. [ ] Deploy a producción
9. [ ] Monitorear logs

---

## 💡 PUNTOS CLAVE A RECORDAR

### 🔒 La seguridad es a nivel de BD, no JS
```
RLS rechaza queries no autorizadas
Aunque modifiques JavaScript, Supabase protege
```

### 📍 Cada registro debe tener admin_id
```
medicamentos → admin_id = dueño del medicamento
movimientos → admin_id = dueño del movimiento  
profiles → admin_id = referencia al admin
```

### 🔐 Filtrar SIEMPRE por admin_id
```
En EVERY consulta:
SELECT ... FROM medicamentos 
WHERE admin_id = current_user_admin_id
```

### ✅ Testing es crítico
```
No hacer deploy sin verificar:
- Admin A solo ve sus datos
- Admin B solo ve sus datos
- RLS bloquea acceso no autorizado
```

---

## 📖 REFERENCIA RÁPIDA DE ARCHIVOS

| Archivo | Qué tiene | Acción |
|---------|-----------|--------|
| SECURITY_REDESIGN_MASTER.md | Concepto + SQL | Leer primero |
| IMPLEMENTATION_STEP_BY_STEP.md | Pasos exactos | Seguir |
| FRONTEND_CHANGES_REQUIRED.md | Cambios código | Copiar |
| AUDIT_AND_VALIDATION_FINAL.md | Tests | Verificar |
| 01_MIGRATION_PROFILES.sql | Script profiles | Ejecutar 1 |
| 02_MIGRATION_MEDICAMENTOS.sql | Script meds | Ejecutar 2 |
| 03_MIGRATION_MOVIMIENTOS.sql | Script movs | Ejecutar 3 |
| 04_RLS_POLICIES.sql | Script RLS | Ejecutar 4 |

---

## 🎉 AL TERMINAR TODO

Verás:
- ✅ Admin A solo ve sus medicamentos
- ✅ Admin B solo ve sus medicamentos
- ✅ Vendedores solo ven datos de su admin
- ✅ Console sin errores
- ✅ RLS protege contra intentos de hack

**Sistema de inventario seguro y aislado. Listo para producción.**

---

## 📞 ¿QUESTIONS?

Todos los detalles están en los 4 documentos principales.
Si algo no está claro, revisar la sección correspondiente.

