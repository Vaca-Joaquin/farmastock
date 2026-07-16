# Despliegue de Edge Function en Supabase

## Pasos para Desplegar la Edge Function "create-vendor"

### 1. Instalar Supabase CLI

```bash
npm install -g supabase
```

O si usas PowerShell en Windows:
```powershell
npm install -g supabase
```

### 2. Iniciar sesión en Supabase

```bash
supabase login
```

Se abrirá una ventana del navegador. Inicia sesión con tu cuenta de Supabase.

### 3. Vincular tu proyecto

En la carpeta `c:\farmastock`, ejecuta:

```bash
supabase projects list
```

Copia el Project ID de tu proyecto FarmaStock.

Luego vincula el proyecto:
```bash
supabase link --project-id YOUR_PROJECT_ID
```

Sustituye `YOUR_PROJECT_ID` con el ID real.

### 4. Desplegar la Edge Function

```bash
supabase functions deploy create-vendor
```

**Resultado esperado:**
```
Deploying function create-vendor...
✓ Function created successfully
Function URL: https://YOUR_PROJECT_ID.supabase.co/functions/v1/create-vendor
```

### 5. Verificar Logs (Opcional)

Para ver los logs de la función en tiempo real:

```bash
supabase functions logs create-vendor
```

---

## ¿Qué hace la Edge Function?

1. **Recibe** un POST con `email` y `password`
2. **Valida** que el usuario esté autenticado (token Bearer)
3. **Crea** el usuario en Supabase Auth (con Service Role Key protegida)
4. **Inserta** un perfil de vendedor en la tabla `profiles`
5. **Retorna** los datos del usuario creado

### Ejemplo de llamada (lo hace automáticamente admin-panel.js):

```javascript
const response = await fetch(
  `${supabaseUrl}/functions/v1/create-vendor`,
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      email: 'vendedor@example.com',
      password: 'micontraseña123',
    }),
  }
);
```

---

## Ventajas de esta solución

✅ **Segura** - La Service Role Key nunca se expone en el navegador  
✅ **Rápida** - Las Edge Functions se ejecutan en servidores cercanos a tus usuarios  
✅ **Escalable** - Supabase maneja todo automáticamente  
✅ **Simple** - Un archivo TypeScript, sin servidor externo que mantener  

---

## Solucionar problemas

### Error: "Missing required environment variables"
Las variables de entorno se cargan automáticamente desde Supabase. Si ves este error, el despliegue funcionó pero hay un problema de configuración.

### Error: "User not allowed" en admin-panel.js
✓ Ya no debería ocurrir porque la Edge Function usa Service Role Key internamente.

### Error: "Function not found" (404)
Asegúrate de que ejecutaste `supabase functions deploy create-vendor` correctamente.

---

## Próximos pasos

1. Abre terminal en `c:\farmastock`
2. Ejecuta `supabase login`
3. Ejecuta `supabase link --project-id YOUR_PROJECT_ID`
4. Ejecuta `supabase functions deploy create-vendor`
5. Prueba crear un vendedor en la interfaz
