import Reserva from '../models/Reserva.js';
import Sesion from '../models/Sesion.js';
import { registrarHistorial } from './historial.js';

// El cliente debe confirmar su llegada entre 5 minutos antes y 5 minutos después del inicio de su reserva
export const MINUTOS_PARA_CONFIRMAR = 5;
const MS_PARA_CONFIRMAR = MINUTOS_PARA_CONFIRMAR * 60000;
const ZONA_HORARIA = 'America/Santiago';

// Hora legible en hora de Chile (ej: "15:05")
export function horaChile(fecha) {
    return fecha.toLocaleTimeString('es-CL', { timeZone: ZONA_HORARIA, hour: '2-digit', minute: '2-digit', hour12: false });
}

// Desde cuándo se puede confirmar: 5 minutos antes del inicio
export function aperturaParaConfirmar(reserva) {
    return new Date(reserva.inicio.getTime() - MS_PARA_CONFIRMAR);
}

// Hasta cuándo se puede confirmar la llegada.
// Normalmente hasta 5 minutos después del inicio. Si el PC estaba ocupado por una sesión anterior
// que terminó después del inicio, el cliente no pudo confirmar antes: se le dan 5 minutos desde que el PC quedó libre.
export async function limiteParaConfirmar(reserva) {
    let limite = new Date(reserva.inicio.getTime() + MS_PARA_CONFIRMAR);

    const ultimaSesion = await Sesion.findOne({
        computador: reserva.computador,
        estado: 'finalizada',
        fin: { $gt: reserva.inicio },
    }).sort({ fin: -1 });

    if (ultimaSesion) {
        const limiteDesdeQueQuedoLibre = new Date(ultimaSesion.fin.getTime() + MS_PARA_CONFIRMAR);
        if (limiteDesdeQueQuedoLibre > limite) limite = limiteDesdeQueQuedoLibre;
    }
    return limite;
}

// Día legible en hora de Chile (ej: "02-12-26")
function diaChile(fecha) {
    return fecha.toLocaleDateString('es-CL', { timeZone: ZONA_HORARIA, dateStyle: 'short' });
}

// Cancela las reservas en que el cliente no confirmó su llegada a tiempo y deja cada una en el historial.
// server.js la ejecuta una vez al arrancar y después cada minuto.
// Solo revisa reservas que aún no terminan: las antiguas siguen mostrándose como "vencidas".
export async function cancelarNoConfirmadas() {
    const ahora = new Date();
    const candidatas = await Reserva.find({
        estado: 'confirmada',
        inicio: { $lte: new Date(ahora.getTime() - MS_PARA_CONFIRMAR) },
        fin: { $gt: ahora },
    }).populate('computador', 'codigo');

    let canceladas = 0;
    for (const reserva of candidatas) {
        // Ya tiene su sesión (el cliente confirmó o el operador la inició): no se toca
        const tieneSesion = await Sesion.exists({ reserva: reserva._id });
        if (tieneSesion) continue;

        // Si el PC sigue ocupado por la sesión anterior, el cliente no pudo confirmar: se espera
        let computadorId = reserva.computador;
        if (reserva.computador && reserva.computador._id) computadorId = reserva.computador._id;
        const pcOcupado = await Sesion.exists({ computador: computadorId, estado: 'activa' });
        if (pcOcupado) continue;

        // ¿Todavía está dentro del plazo?
        const limite = await limiteParaConfirmar(reserva);
        if (ahora <= limite) continue;

        // Se cancela solo si sigue confirmada (por si alguien la confirmó o canceló en este mismo instante)
        const resultado = await Reserva.updateOne(
            { _id: reserva._id, estado: 'confirmada' },
            { estado: 'cancelada', motivoCancelacion: 'No confirmó su llegada a tiempo' }
        );
        if (resultado.modifiedCount === 0) continue;

        let codigo = '';
        if (reserva.computador && reserva.computador.codigo) codigo = reserva.computador.codigo;

        // La hace el sistema, no una persona: el historial queda sin usuario
        await registrarHistorial({
            entidad: 'Reserva',
            entidadId: reserva._id,
            accion: 'cancelar_automatica',
            usuario: null,
            detalle: `${codigo}: reserva del ${diaChile(reserva.inicio)} de ${horaChile(reserva.inicio)} a ${horaChile(reserva.fin)}. No confirmó su llegada antes de las ${horaChile(limite)}`,
        });
        canceladas += 1;
    }
    return canceladas;
}
