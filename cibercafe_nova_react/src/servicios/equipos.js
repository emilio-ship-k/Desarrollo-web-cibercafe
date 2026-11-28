import { api } from '../api';

// Servicios para la administración de equipos (solo administrador).
// A diferencia de servicios/puestos.js, aquí se conserva el _id de la sala porque el formulario de edición lo necesita.

export const TIPOS_PUESTO = [
    { valor: 'general', texto: 'General' },
    { valor: 'gaming', texto: 'Gaming' },
    { valor: 'grupos', texto: 'Grupos' },
];

export async function listarEquipos() {
    const datos = await api('/computadores');
    return datos.computadores;
}

export async function listarEquiposDeBaja() {
    const datos = await api('/computadores/bajas');
    return datos.computadores;
}

export async function crearEquipo({ codigo, nombre, sala, tipoPuesto, hardware }) {
    const datos = await api('/computadores', {
        metodo: 'POST',
        cuerpo: { codigo, nombre, sala, tipoPuesto, hardware },
    });
    return datos.computador;
}

export async function editarEquipo(id, { nombre, sala, tipoPuesto, hardware }) {
    const datos = await api(`/computadores/${id}`, {
        metodo: 'PUT',
        cuerpo: { nombre, sala, tipoPuesto, hardware },
    });
    return datos.computador;
}

// La API responde 204 sin cuerpo: no hay datos que devolver
export async function darDeBajaEquipo(id) {
    await api(`/computadores/${id}`, { metodo: 'DELETE' });
}
