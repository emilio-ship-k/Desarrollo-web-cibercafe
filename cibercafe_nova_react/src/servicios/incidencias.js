import { api } from '../api';

const FORMATO = /^\[([^\]·]+?)\s*·\s*([^\]]+?)\]\s*(.*)$/s;

export function armarDescripcion(tipo, prioridad, texto) {
  return `[${tipo} · ${prioridad}] ${texto.trim()}`;
}

export function separarDescripcion(descripcion) {
  const coincidencia = FORMATO.exec(descripcion);
  if (!coincidencia) return { tipo: '-', prioridad: '-', texto: descripcion };
  return { tipo: coincidencia[1], prioridad: coincidencia[2], texto: coincidencia[3] };
}

export async function obtenerIncidencias(params) {
  const datos = await api('/incidencias', { params });
  return datos.incidencias;
}

export async function reportarIncidencia({ computador, descripcion }) {
  return api('/incidencias', { metodo: 'POST', cuerpo: { computador, descripcion } });
}

export async function resolverIncidencia(id, resolucion) {
  return api(`/incidencias/${id}/resolver`, { metodo: 'PUT', cuerpo: { resolucion } });
}

export async function obtenerFichaComputador(id) {
  return api(`/computadores/${id}`);
}
