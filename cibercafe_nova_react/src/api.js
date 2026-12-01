// Única puerta del frontend hacia el backend: todas las peticiones pasan por la función api().
// El navegador nunca habla con MongoDB, solo con esta API.
export const API_URL = import.meta.env.VITE_API_URL || '/api';

const CLAVE_TOKEN = 'token';

// Nombre del aviso que se lanza cuando el servidor dice que la sesión ya no sirve (401)
export const EVENTO_SESION_EXPIRADA = 'sesion-expirada';

// El token de sesión se guarda en el navegador
export function guardarToken(token) {
  localStorage.setItem(CLAVE_TOKEN, token);
}
export function obtenerToken() {
  return localStorage.getItem(CLAVE_TOKEN);
}
export function borrarToken() {
  localStorage.removeItem(CLAVE_TOKEN);
}

// Error con el código HTTP y el mensaje que envía el backend (ej: 409 "Ya existe una sala con ese nombre")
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
  for (const clave in params) {
    const valor = params[clave];
    if (valor !== undefined && valor !== null && valor !== '') {
      query.append(clave, valor);
    }
  }
  const texto = query.toString();
  if (texto) return `?${texto}`;
  return '';
}

export async function api(ruta, { metodo = 'GET', cuerpo, params } = {}) {
  const token = obtenerToken();

  // Cabeceras: tipo de contenido si se envía un cuerpo, y el token si hay sesión
  const cabeceras = {};
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  if (token) cabeceras.Authorization = `Bearer ${token}`;

  let cuerpoTexto;
  if (cuerpo !== undefined) cuerpoTexto = JSON.stringify(cuerpo);

  // Enviar la petición
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}${armarQuery(params)}`, {
      method: metodo,
      headers: cabeceras,
      body: cuerpoTexto,
    });
  } catch {
    throw new ErrorApi('No se pudo conectar con el servidor', 0);
  }

  // Leer la respuesta (algunas, como el 204 del logout, no traen cuerpo)
  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
  }

  // Si hubo error, lanzarlo con el mensaje del backend
  if (!respuesta.ok) {
    // 401 con sesión iniciada = el token venció o se cerró: se borra y se avisa a la app
    if (respuesta.status === 401 && token && !ruta.startsWith('/auth/login')) {
      borrarToken();
      window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
    }

    let mensaje = 'Error en la API';
    if (datos && datos.mensaje) mensaje = datos.mensaje;
    throw new ErrorApi(mensaje, respuesta.status, datos);
  }

  return datos;
}