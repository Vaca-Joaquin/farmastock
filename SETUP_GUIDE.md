# 🔧 FarmaStock - Guía de Setup Supabase

## Problemas Identificados

1. **403 Forbidden** - El rol `authenticated` no tiene permisos en la tabla `profiles`
2. **Columna 'estado' no encontrada** - La tabla no estaba correctamente configurada
3. **Falta de RLS Policies** - Sin políticas de seguridad a nivel de fila

## Pasos para Resolver

### 1. Acceder a Supabase SQL Editor
- Ve a tu proyecto en [supabase.com](https://supabase.com)
- En el menú lateral, selecciona **SQL Editor**
- Haz click en **New Query**

### 2. Ejecutar el Setup SQL
- Copia el contenido completo de `SUPABASE_SETUP.sql`
- Pégalo en el SQL Editor de Supabase
- Haz click en **Run** (botón azul en la esquina inferior derecha)

### 3. Verificar que todo funcionó
- Deberías ver mensajes de éxito sin errores
- Si hay errores, verifica que:
  - La tabla `profiles` no exista previamente (o elimínala primero)
  - Tengas permisos de administrador en el proyecto

### 4. Limpiar el navegador
- Limpia el cache/localStorage de tu navegador
- Cierra completamente el navegador
- Vuelve a ingresar a FarmaStock

## Qué hace el Setup

✅ Crea la tabla `profiles` con todas las columnas necesarias  
✅ Agrega la columna `estado` (activo, inactivo, suspendido)  
✅ Configura Row-Level Security (RLS) para proteger los datos  
✅ Otorga permisos al rol `authenticated`  
✅ Crea índices para mejorar el rendimiento  
✅ Configura funciones para actualizar timestamps  
✅ Crea tablas adicionales: `medicamentos` y `movimientos`  

## Columnas de la tabla profiles

| Columna | Tipo | Descripción |
|---------|------|-------------|
| id | UUID | ID del usuario (desde auth.users) |
| email | TEXT | Email del usuario |
| rol | TEXT | admin, supervisor, o vendedor |
| permisos | JSONB | Permisos específicos en formato JSON |
| estado | TEXT | activo, inactivo, o suspendido |
| created_at | TIMESTAMP | Fecha de creación |
| updated_at | TIMESTAMP | Última actualización |

## Políticas de Seguridad (RLS)

- **Usuarios**: Solo pueden ver y actualizar su propio perfil
- **Admins**: Pueden ver y modificar todos los perfiles
- **Inserciones**: Solo admins pueden crear perfiles (excepto el propio al registrarse)

## Si sigue sin funcionar

1. Verifica en Supabase > Table Editor que la tabla `profiles` exista
2. Comprueba que RLS esté habilitado (debe aparecer un candado en la tabla)
3. En Supabase > SQL Editor, ejecuta:
   ```sql
   SELECT * FROM public.profiles;
   ```
   Deberías ver tus perfil (si ya existen registros)

4. Para ver el estado de los permisos:
   ```sql
   SELECT grantee, privilege_type FROM role_table_grants 
   WHERE table_name = 'profiles';
   ```

## Después del Setup

Tu aplicación debería funcionar correctamente. Si siguen habiendo errores:

- Revisa la consola del navegador (F12 > Console)
- Verifica que el usuario esté autenticado
- Confirma que el `supabaseClient.js` tenga las credenciales correctas
