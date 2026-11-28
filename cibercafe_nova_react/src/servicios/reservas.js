import { api } from '../api';

export function aFechaIso(fecha, hora) {
  return new Date(`${fecha}T${hora}`).toISOString();
}

// margen 5 min 
const TOLERANCIA_MS = 5 * 60000;


export function horarioYaPaso(fecha, hora) {
  return new Date(`${fecha}T${hora}`).getTime() < Date.now() - TOLERANCIA_MS;
}

export function horarioInicial() {
  const MEDIA_HORA = 30 * 60000;
  const inicio = new Date(Math.ceil(Date.now() / MEDIA_HORA) * MEDIA_HORA);
  let fin = new Date(inicio.getTime() + 2 * MEDIA_HORA);
  if (fin.toDateString() !== inicio.toDateString()) {
    fin = new Date(inicio);
    fin.setHours(23, 59, 0, 0);
  }
  const dosDigitos = (n) => String(n).padStart(2, '0');
  const fecha = `${inicio.getFullYear()}-${dosDigitos(inicio.getMonth() + 1)}-${dosDigitos(inicio.getDate())}`;
  const hora = (d) => `${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}`;
  return { fecha, horaInicio: hora(inicio), horaFin: hora(fin) };
}

// Orden de reservas 
export function ordenarReservas(reservas) {
  const proximas = reservas
    .filter((r) => r.estado === 'confirmada')
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
  const resto = reservas
    .filter((r) => r.estado !== 'confirmada')
    .sort((a, b) => new Date(b.inicio) - new Date(a.inicio));
  return [...proximas, ...resto];
}

export async function obtenerReservas(params) {
  const datos = await api('/reservas', { params });
  return ordenarReservas(datos.reservas);
}

export async function obtenerDisponibles(inicio, fin) {
  const datos = await api('/reservas/disponibilidad', { params: { inicio, fin } });
  return datos.computadores;
}

export async function crearReserva({ computador, inicio, fin, cliente }) {
  const datos = await api('/reservas', { metodo: 'POST', cuerpo: { computador, inicio, fin, cliente } });
  return datos.reserva;
}

export async function cancelarReserva(id) {
  const datos = await api(`/reservas/${id}/cancelar`, { metodo: 'PUT' });
  return datos.reserva;
}

export async function obtenerClientes() {
  const datos = await api('/clientes');
  return datos.clientes;
}