import { api } from '../api';

export async function obtenerSalas() {
  const datos = await api('/salas');
  return datos.salas;
}

// Nombre de la sala del PC, o "Sin sala" si no tiene
function nombreSala(pc) {
  if (pc.sala && pc.sala.nombre) return pc.sala.nombre;
  return 'Sin sala';
}

// Lista de PCs con los campos que usan las pantallas
export async function obtenerComputadores() {
  const datos = await api('/computadores');
  return datos.computadores.map((pc) => ({
    _id: pc._id,
    id: pc.codigo,
    nombre: pc.nombre,
    sala: nombreSala(pc),
    tipoPuesto: pc.tipoPuesto,
    estado: pc.estado,
    motivo: pc.motivo,
    hardware: pc.hardware || 'Sin información detallada',
    ocupadoHasta: pc.ocupadoHasta || null, // hasta qué hora está en uso o reservado
  }));
}

export async function obtenerTarifas() {
  const datos = await api('/tarifas');
  // Devuelve un objeto { tipoPuesto: precioPorHora }, ej: { general: 2500, gaming: 3500 }
  const precios = {};
  for (const tarifa of datos.tarifas) {
    precios[tarifa.tipoPuesto] = tarifa.precioPorHora;
  }
  return precios;
}
