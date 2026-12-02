import { api } from '../api';

// Servicios del administrador: resumen de uso y bitácora de cambios (historial general)

export const ENTIDADES = ['Usuario', 'Cliente', 'Sala', 'Computador', 'Tarifa', 'Reserva', 'Sesion', 'Incidencia'];

// Nombres legibles de las acciones que guarda el backend
export const ACCIONES = {
  crear: 'Crear',
  editar: 'Editar',
  baja: 'Dar de baja',
  cancelar: 'Cancelar',
  cambiar: 'Cambiar',
  cambiar_estado: 'Cambiar estado',
  cambiar_rol: 'Cambiar rol',
  restablecer_password: 'Restablecer contraseña',
  iniciar: 'Iniciar',
  extender: 'Extender',
  finalizar: 'Finalizar',
  resolver: 'Resolver',
  activar: 'Activar cuenta',
  desactivar: 'Desactivar cuenta',
  confirmar: 'Confirmar llegada',
  cancelar_automatica: 'Cancelación automática',
};

// Texto legible de una acción (si no está en la lista, se muestra tal cual)
export function textoAccion(accion) {
  if (ACCIONES[accion]) return ACCIONES[accion];
  return accion;
}

// Convierte un día "AAAA-MM-DD" (hora de Chile del navegador) a ISO.
// "hasta" se envía como el inicio del día siguiente, así el día elegido queda incluido completo.
export function rangoAIso(desde, hasta) {
  const params = {};
  if (desde) params.desde = new Date(`${desde}T00:00:00`).toISOString();
  if (hasta) {
    const fin = new Date(`${hasta}T00:00:00`);
    fin.setDate(fin.getDate() + 1);
    params.hasta = fin.toISOString();
  }
  return params;
}

// Sin fechas, el backend usa el mes actual hasta este momento
export async function obtenerResumen(params) {
  return api('/resumen', { params });
}

// Devuelve { historial, pagina, limite, total, totalPaginas }
export async function obtenerHistorial(params) {
  return api('/historial', { params });
}
