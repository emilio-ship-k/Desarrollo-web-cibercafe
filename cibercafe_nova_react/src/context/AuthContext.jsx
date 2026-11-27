import { useEffect, useState } from 'react';
import { api, guardarToken, borrarToken, obtenerToken, EVENTO_SESION_EXPIRADA } from '../api';
import { AuthContext } from './authContexto';

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;

    async function restaurarSesion() {
      if (!obtenerToken()) {
        setCargando(false);
        return;
      }
      try {
        const datos = await api('/auth/perfil');
        if (activo) setUsuario(datos.usuario);
      } catch (error) {
        if (error.estado === 401 || error.estado === 403 || error.estado === 404) borrarToken();
      } finally {
        if (activo) setCargando(false);
      }
    }

    restaurarSesion();
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    const alExpirar = () => setUsuario(null);
    window.addEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
  }, []);

  async function iniciarSesion(email, password) {
    const datos = await api('/auth/login', { metodo: 'POST', cuerpo: { email, password } });
    guardarToken(datos.token);
    setUsuario(datos.usuario);
    return datos.usuario;
  }

  async function registrar(nombre, email, password) {
    const datos = await api('/auth/registro', { metodo: 'POST', cuerpo: { nombre, email, password } });
    guardarToken(datos.token);
    setUsuario(datos.usuario);
    return datos.usuario;
  }

  async function cerrarSesion() {
    try {
      await api('/auth/logout', { metodo: 'POST' });
    } catch (error) {
      console.error('No se pudo cerrar la sesión en el servidor:', error.message);
    } finally {
      borrarToken();
      setUsuario(null);
    }
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, iniciarSesion, registrar, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  );
}