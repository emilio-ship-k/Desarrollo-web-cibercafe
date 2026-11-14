import { useEffect, useState } from 'react';
import { api, guardarToken, borrarToken, obtenerToken, EVENTO_SESION_EXPIRADA } from '../api';
import { AuthContext } from './authContexto';

// Guarda quién tiene la sesión iniciada y ofrece iniciarSesion, registrar y cerrarSesion a toda la app
export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  // true mientras se revisa si el token guardado sigue siendo válido (evita redirigir antes de tiempo)
  const [cargando, setCargando] = useState(true);

  // Al abrir o recargar la página: si hay token, se le pregunta a la API quién es (rol y nombre reales de la BD)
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
        // Token vencido, cuenta desactivada o inexistente: se descarta.
        // Si fue un corte de red (estado 0) se conserva el token para reintentar al recargar.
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

  // Si cualquier llamada recibe 401 con la página abierta, se cierra la sesión sola
  useEffect(() => {
    const alExpirar = () => setUsuario(null);
    window.addEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, alExpirar);
  }, []);

  // Lanza ErrorApi si falla (401 credenciales, 403 desactivada, 423 bloqueada): quien llama muestra el mensaje
  async function iniciarSesion(email, password) {
    const datos = await api('/auth/login', { metodo: 'POST', cuerpo: { email, password } });
    guardarToken(datos.token);
    setUsuario(datos.usuario);
    return datos.usuario;
  }

  // El registro público siempre crea un cliente; la API devuelve token, así que queda con sesión iniciada
  async function registrar(nombre, email, password) {
    const datos = await api('/auth/registro', { metodo: 'POST', cuerpo: { nombre, email, password } });
    guardarToken(datos.token);
    setUsuario(datos.usuario);
    return datos.usuario;
  }

  function cerrarSesion() {
    borrarToken();
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, iniciarSesion, registrar, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  );
}
