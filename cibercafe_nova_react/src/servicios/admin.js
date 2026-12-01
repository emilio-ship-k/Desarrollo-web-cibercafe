import { api } from '../api';

// Servicios de la página de Administración (solo administrador): salas, tarifas y cuentas.

// Salas
export async function listarSalas() {
    const datos = await api('/salas');
    return datos.salas;
}

export async function crearSala({ nombre, descripcion }) {
    const datos = await api('/salas', { metodo: 'POST', cuerpo: { nombre, descripcion } });
    return datos.sala;
}

export async function editarSala(id, { nombre, descripcion }) {
    const datos = await api(`/salas/${id}`, { metodo: 'PUT', cuerpo: { nombre, descripcion } });
    return datos.sala;
}

// tarifas
// Devuelve la lista completa
export async function listarTarifas() {
    const datos = await api('/tarifas');
    return datos.tarifas;
}

// Crea la tarifa nueva
export async function cambiarTarifa(tipoPuesto, precioPorHora) {
    const datos = await api(`/tarifas/${tipoPuesto}`, { metodo: 'PUT', cuerpo: { precioPorHora } });
    return datos.tarifa;
}

// Cuentas
export const ROLES = [
    { valor: 'cliente', texto: 'Cliente' },
    { valor: 'operador', texto: 'Operador' },
    { valor: 'administrador', texto: 'Administrador' },
];

export async function listarCuentas(params) {
    const datos = await api('/usuarios', { params });
    return datos.usuarios;
}

export async function crearCuenta({ nombre, email, password, rol }) {
    const datos = await api('/usuarios', { metodo: 'POST', cuerpo: { nombre, email, password, rol } });
    return datos.usuario;
}

export async function cambiarRolCuenta(id, rol) {
    const datos = await api(`/usuarios/${id}/rol`, { metodo: 'PUT', cuerpo: { rol } });
    return datos.usuario;
}

export async function cambiarEstadoCuenta(id, activo) {
    const datos = await api(`/usuarios/${id}/estado`, { metodo: 'PUT', cuerpo: { activo } });
    return datos.usuario;
}

export async function restablecerPasswordCuenta(id, password) {
    const datos = await api(`/usuarios/${id}/password`, { metodo: 'PUT', cuerpo: { password } });
    return datos.usuario;
}
