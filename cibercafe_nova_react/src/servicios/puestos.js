import { api } from '../api';

// Funciones para pedir a la API las salas, los computadores y las tarifas.
// Aquí se traduce la forma de la API a la que usan las páginas (id = código del PC, sala = nombre de la sala).

export async function obtenerSalas() {
  const datos = await api('/salas');
  return datos.salas; // [{ _id, nombre, descripcion }]
}

export async function obtenerComputadores() {
  const datos = await api('/computadores');
  return datos.computadores.map((pc) => ({
    _id: pc._id,
    id: pc.codigo, // ej: PC-01
    nombre: pc.nombre,
    sala: pc.sala?.nombre ?? 'Sin sala',
    tipoPuesto: pc.tipoPuesto, // general | gaming | grupos
    estado: pc.estado, // el backend ya calcula "Reservado" al leer
    motivo: pc.motivo,
    hardware: pc.hardware || 'Sin información detallada',
    // Estos dos datos vienen de la ficha del PC y se conectarán con sesiones y reservas
    sesionActual: 'Sin sesión activa',
    reservaProxima: 'Sin reservas programadas',
  }));
}

// Devuelve { general: 2500, gaming: 3500, grupos: 3500 } con las tarifas vigentes
export async function obtenerTarifas() {
  const datos = await api('/tarifas');
  return Object.fromEntries(datos.tarifas.map((t) => [t.tipoPuesto, t.precioPorHora]));
}
