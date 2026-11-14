import { api } from '../api';

export function minutosUsados(inicio, ahora) {
  return Math.max(1, Math.ceil((ahora - new Date(inicio).getTime()) / 60000));
}

export function montoEstimado(precioPorHora, minutos) {
  return Math.round((precioPorHora * minutos) / 60);
}

export function formatearDuracion(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

export function formatearPesos(monto) {
  return `$${monto.toLocaleString('es-CL')}`;
}

export async function obtenerSesiones(params) {
  const datos = await api('/sesiones', { params });
  return datos.sesiones;
}

export async function iniciarSesion({ computador, cliente, minutos }) {
  const datos = await api('/sesiones', { metodo: 'POST', cuerpo: { computador, cliente, minutos } });
  return datos.sesion;
}

export async function extenderSesion(id, minutos) {
  const datos = await api(`/sesiones/${id}/extender`, { metodo: 'PUT', cuerpo: { minutos } });
  return datos.sesion;
}

export async function finalizarSesion(id) {
  return api(`/sesiones/${id}/finalizar`, { metodo: 'PUT' });
}
