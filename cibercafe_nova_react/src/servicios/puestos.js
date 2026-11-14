import { api } from '../api';

export async function obtenerSalas() {
  const datos = await api('/salas');
  return datos.salas;
}

export async function obtenerComputadores() {
  const datos = await api('/computadores');
  return datos.computadores.map((pc) => ({
    _id: pc._id,
    id: pc.codigo,
    nombre: pc.nombre,
    sala: pc.sala?.nombre ?? 'Sin sala',
    tipoPuesto: pc.tipoPuesto,
    estado: pc.estado,
    motivo: pc.motivo,
    hardware: pc.hardware || 'Sin información detallada',
    sesionActual: 'Sin sesión activa',
    reservaProxima: 'Sin reservas programadas',
  }));
}

export async function obtenerTarifas() {
  const datos = await api('/tarifas');
  return Object.fromEntries(datos.tarifas.map((t) => [t.tipoPuesto, t.precioPorHora]));
}
