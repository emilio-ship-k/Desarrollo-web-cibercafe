import { api } from '../api';

export function aFechaIso(fecha, hora) {
  return new Date(`${fecha}T${hora}`).toISOString();
}

// Mismo margen que el backend (5 minutos) para reservas que empiezan "ahora"
const TOLERANCIA_MS = 5 * 60000;

// true si la fecha y hora de inicio elegidas ya pasaron
export function horarioYaPaso(fecha, hora) {
  return new Date(`${fecha}T${hora}`).getTime() < Date.now() - TOLERANCIA_MS;
}

// Horario que se propone al abrir un formulario de reserva: desde la próxima media hora, por una hora.
// "desde" (opcional) es la hora desde la que el PC queda libre: si es más tarde que ahora, se parte desde ahí.
export function horarioInicial(desde) {
  const MEDIA_HORA = 30 * 60000;
  let base = Date.now();
  if (desde && new Date(desde).getTime() > base) base = new Date(desde).getTime();
  const inicio = new Date(Math.ceil(base / MEDIA_HORA) * MEDIA_HORA);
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

// Orden para mostrar: primero las confirmadas que vienen (la más próxima arriba)
// y después el resto (vencidas, completadas y canceladas), de la más reciente a la más antigua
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

// El cliente confirma su llegada (o el operador / administrador por él): empieza la sesión de uso
export async function confirmarLlegada(id) {
  return api(`/reservas/${id}/confirmar`, { metodo: 'PUT' });
}

// Mismo plazo que el backend: desde 5 minutos antes hasta 5 minutos después del inicio
const MS_PARA_CONFIRMAR = 5 * 60000;

// true si ahora se puede confirmar la llegada de esa reserva
export function sePuedeConfirmar(reserva) {
  if (reserva.estado !== 'confirmada' || reserva.enUso) return false;
  const inicio = new Date(reserva.inicio).getTime();
  const ahora = Date.now();
  return ahora >= inicio - MS_PARA_CONFIRMAR && ahora <= inicio + MS_PARA_CONFIRMAR;
}

// Hora "HH:MM" de una fecha (ej: 15:05)
export function horaCorta(fecha) {
  return new Date(fecha).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
}

// Hora límite para confirmar (5 minutos después del inicio), como texto
export function horaLimiteConfirmar(reserva) {
  return horaCorta(new Date(reserva.inicio).getTime() + MS_PARA_CONFIRMAR);
}

// Aviso para que otras pantallas vuelvan a pedir sus reservas (ej: al confirmar desde el aviso de arriba)
export const EVENTO_RESERVAS_CAMBIARON = 'nova:reservas-cambiaron';

export function avisarCambioDeReservas() {
  window.dispatchEvent(new Event(EVENTO_RESERVAS_CAMBIARON));
}

export async function obtenerClientes() {
  const datos = await api('/clientes');
  return datos.clientes;
}
