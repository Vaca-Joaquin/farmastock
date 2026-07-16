// ========== SISTEMA DE PERMISOS Y ROLES ==========

class SistemaPermisos {
  constructor() {
    this.usuarioActual = null;
    this.perfilUsuario = null;
  }

  // Cargar perfil del usuario desde Supabase
  async cargarPerfilUsuario() {
    try {
      const { data: { user } } = await supabaseClient.auth.getUser();
      
      if (!user) {
        console.log('No hay usuario autenticado');
        return null;
      }

      // Obtener perfil de la tabla profiles
      const { data: perfil, error } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error) {
        console.error('Error cargando perfil:', error);
        // Si no existe el perfil, crearlo como vendedor por defecto
        await this.crearPerfilDefecto(user.id, user.email);
        return await this.cargarPerfilUsuario();
      }

      this.usuarioActual = user;
      this.perfilUsuario = perfil;
      console.log('✓ Perfil cargado:', perfil.rol);
      return perfil;
    } catch (error) {
      console.error('Error en cargarPerfilUsuario:', error);
      return null;
    }
  }

  // Crear perfil por defecto para nuevos usuarios
  async crearPerfilDefecto(userId, email) {
    try {
      const { error } = await supabaseClient
        .from('profiles')
        .insert([{
          id: userId,
          email: email,
          rol: 'vendedor',
          permisos: {
            can_view_movements: true,
            can_export: false,
            can_edit_prices: false,
            can_manage_users: false
          },
          estado: 'activo'
        }]);

      if (error) throw error;
      console.log('✓ Perfil creado por defecto');
    } catch (error) {
      console.error('Error creando perfil por defecto:', error);
    }
  }

  // Verificar si el usuario tiene un permiso específico
  tienePermiso(permiso) {
    if (!this.perfilUsuario) return false;
    
    // Los admins tienen todos los permisos
    if (this.perfilUsuario.rol === 'admin') return true;
    
    // Verificar el permiso en la tabla permisos
    return this.perfilUsuario.permisos?.[permiso] === true;
  }

  // Verificar si el usuario es admin
  esAdmin() {
    return this.perfilUsuario?.rol === 'admin';
  }

  // Verificar si el usuario es vendedor
  esVendedor() {
    return this.perfilUsuario?.rol === 'vendedor';
  }

  // Obtener rol del usuario
  obtenerRol() {
    return this.perfilUsuario?.rol;
  }

  // Obtener permisos del usuario
  obtenerPermisos() {
    return this.perfilUsuario?.permisos || {};
  }

  // Proteger acceso a una página
  async protegerAcceso(permiso) {
    if (!this.perfilUsuario) {
      await this.cargarPerfilUsuario();
    }

    if (!this.tienePermiso(permiso)) {
      alert('No tienes permiso para acceder a esta sección');
      window.location.href = '../index.html';
      return false;
    }
    return true;
  }

  // ========== FUNCIONES DE ADMIN ==========

  // Obtener todos los vendedores
  async obtenerVendedores() {
    if (!this.esAdmin()) {
      console.error('Solo los admins pueden obtener vendedores');
      return [];
    }

    try {
      const { data: vendedores, error } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('rol', 'vendedor')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return vendedores || [];
    } catch (error) {
      console.error('Error obteniendo vendedores:', error);
      return [];
    }
  }

  // Crear un nuevo vendedor
  async crearVendedor(email, password) {
    if (!this.esAdmin()) {
      throw new Error('Solo los admins pueden crear vendedores');
    }

    try {
      // IMPORTANTE: Este método requiere que configures una Supabase Function
      // o que tengas habilitada la API Admin en Supabase.
      // 
      // OPCIÓN 1: Si tienes Supabase Function configurada
      // (Ver SUPABASE_SETUP.md para instrucciones)
      
      // OPCIÓN 2: Usar signUp y luego actualizar el rol
      // Esto es más seguro para el frontend
      
      const { data: { user }, error: signUpError } = await supabaseClient.auth.signUp({
        email: email,
        password: password,
        options: {
          emailRedirectTo: `${window.location.origin}/../index.html`
        }
      });

      if (signUpError) throw signUpError;

      if (!user) {
        throw new Error('No se pudo crear el usuario');
      }

      // Crear perfil de vendedor - asociado al admin actual
      const { data: { user: currentUser } } = await supabaseClient.auth.getUser();
      const adminId = this.perfilUsuario.admin_id || this.perfilUsuario.id;
      
      const { error: profileError } = await supabaseClient
        .from('profiles')
        .insert([{
          id: user.id,
          email: email,
          rol: 'vendedor',
          admin_id: adminId,
          permisos: {
            can_view_movements: true,
            can_export: false,
            can_edit_prices: false,
            can_manage_users: false
          },
          estado: 'activo',
          created_by: currentUser?.id
        }]);

      if (profileError) throw profileError;

      console.log('✓ Vendedor creado:', email);
      return user;
    } catch (error) {
      console.error('Error creando vendedor:', error);
      throw error;
    }
  }

  // Actualizar permisos de un vendedor
  async actualizarPermisos(vendedorId, nuevosPermisos) {
    if (!this.esAdmin()) {
      throw new Error('Solo los admins pueden actualizar permisos');
    }

    try {
      // Obtener permisos actuales
      const { data: perfilActual } = await supabaseClient
        .from('profiles')
        .select('permisos')
        .eq('id', vendedorId)
        .single();

      // Actualizar permisos
      const { error } = await supabaseClient
        .from('profiles')
        .update({ 
          permisos: nuevosPermisos,
          updated_at: new Date()
        })
        .eq('id', vendedorId);

      if (error) throw error;

      // Registrar en auditoría
      await this.registrarAuditoria(vendedorId, perfilActual.permisos, nuevosPermisos);

      console.log('✓ Permisos actualizados para:', vendedorId);
      return true;
    } catch (error) {
      console.error('Error actualizando permisos:', error);
      throw error;
    }
  }

  // Cambiar estado de un vendedor
  async cambiarEstadoVendedor(vendedorId, nuevoEstado) {
    if (!this.esAdmin()) {
      throw new Error('Solo los admins pueden cambiar estado');
    }

    try {
      const { error } = await supabaseClient
        .from('profiles')
        .update({ 
          estado: nuevoEstado,
          updated_at: new Date()
        })
        .eq('id', vendedorId);

      if (error) throw error;
      console.log(`✓ Estado cambiado a ${nuevoEstado}`);
      return true;
    } catch (error) {
      console.error('Error cambiando estado:', error);
      throw error;
    }
  }

  // Registrar cambios de permisos en auditoría
  async registrarAuditoria(vendedorId, permisoAntes, permisoDespues) {
    try {
      const { data: { user } } = await supabaseClient.auth.getUser();
      
      await supabaseClient
        .from('permisos_audit')
        .insert([{
          admin_id: user.id,
          vendedor_id: vendedorId,
          permisos_antes: permisoAntes,
          permisos_despues: permisoDespues
        }]);

      console.log('✓ Auditoría registrada');
    } catch (error) {
      console.error('Error registrando auditoría:', error);
    }
  }

  // Eliminar un vendedor (soft delete)
  async eliminarVendedor(vendedorId) {
    if (!this.esAdmin()) {
      throw new Error('Solo los admins pueden eliminar vendedores');
    }

    try {
      await this.cambiarEstadoVendedor(vendedorId, 'inactivo');
      console.log('✓ Vendedor desactivado');
      return true;
    } catch (error) {
      console.error('Error eliminando vendedor:', error);
      throw error;
    }
  }
}

// Crear instancia global
const sistemaPermisos = new SistemaPermisos();
