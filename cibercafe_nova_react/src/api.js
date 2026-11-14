// Cliente de la API: agrega la URL base y el token guardado al iniciar sesión.
// Uso: api('/salas'), api('/auth/login', { metodo: 'POST', cuerpo: { email, password } }),
//      api('/historial', { params: { entidad: 'Sala', pagina: 2 } })
export const API_URL = import.meta.env.VITE_API_URL || '/api';

const CLAVE_TOKEN = 'token';

// Evento que avisa a la app que la sesión ya no es válida (token vencido o cuenta desactivada)
export const EVENTO_SESION_EXPIRADA = 'sesion-expirada';

export const guardarToken = (token) => localStorage.setItem(CLAVE_TOKEN, token);
export const obtenerToken = () => localStorage.getItem(CLAVE_TOKEN);
export const borrarToken = () => localStorage.removeItem(CLAVE_TOKEN);

// Error con el mensaje que manda el backend y el código HTTP (401, 403, 409, 423...)
export class ErrorApi extends Error {
  constructor(mensaje, estado, datos = null) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.estado = estado;
    this.datos = datos;
  }
}

function armarQuery(params) {
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== '') query.append(clave, valor);
  });
  const texto = query.toString();
  return texto ? `?${texto}` : '';
}

export async function api(ruta, { metodo = 'GET', cuerpo, params } = {}) {
  const token = obtenerToken();
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}${armarQuery(params)}`, {
      method: metodo,
      headers: {
        ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi('No se pudo conectar con el servidor', 0);
  }

  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    // 401 con token guardado = sesión vencida. El login fallido (credenciales malas) no cuenta.
    if (respuesta.status === 401 && token && !ruta.startsWith('/auth/login')) {
      borrarToken();
      window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
    }
    throw new ErrorApi(datos?.mensaje || 'Error en la API', respuesta.status, datos);
  }
  return datos;
}
