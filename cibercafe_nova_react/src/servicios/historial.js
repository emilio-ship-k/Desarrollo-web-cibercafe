import { api } from '../api';

export const ENTIDADES = ['Usuario', 'Cliente', 'Sala', 'Computador', 'Tarifa', 'Reserva', 'Sesion', 'Incidencia'];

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
};

export function textoAccion(accion) {
  if (ACCIONES[accion]) return ACCIONES[accion];
  return accion;
}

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

export async function obtenerResumen(params) {
  return api('/resumen', { params });
}

export async function obtenerHistorial(params) {
  return api('/historial', { params });
}