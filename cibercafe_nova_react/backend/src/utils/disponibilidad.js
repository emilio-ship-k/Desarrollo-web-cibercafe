import Reserva from '../models/Reserva.js';
import Sesion from '../models/Sesion.js';

// Busca una reserva confirmada del mismo PC que se cruce con el horario pedido.
// Dos horarios se cruzan si uno empieza antes de que el otro termine (y viceversa).
// "excluirReservaId" sirve para no compararse con la propia reserva.
export async function buscarReservaEnConflicto(computadorId, inicio, fin, excluirReservaId = null) {
    const filtro = {
        computador: computadorId,
        estado: 'confirmada',
        inicio: { $lt: fin },
        fin: { $gt: inicio },
    };
    if (excluirReservaId) {
        filtro._id = { $ne: excluirReservaId };
    }
    return Reserva.findOne(filtro).sort({ inicio: 1 });
}

// Busca las sesiones en curso de esos PCs que se crucen con el horario pedido.
// Una sesión ocupa el PC hasta su fin previsto; si ya se pasó de ese fin, lo ocupa hasta ahora.
// Devuelve una lista de { sesion, ocupadoHasta }.
export async function buscarSesionesEnConflicto(computadorIds, inicio, fin) {
    const ahora = new Date();
    const activas = await Sesion.find({ computador: { $in: computadorIds }, estado: 'activa' });

    const conflictos = [];
    for (const sesion of activas) {
        let ocupadoHasta = sesion.finPrevisto;
        if (ocupadoHasta < ahora) ocupadoHasta = ahora;

        if (sesion.inicio < fin && ocupadoHasta > inicio) {
            conflictos.push({ sesion, ocupadoHasta });
        }
    }
    return conflictos;
}

// Calcula el estado que se debe MOSTRAR de cada PC en este momento:
// un PC "Disponible" con una reserva confirmada en este mismo instante se muestra como "Reservado".
// Este estado no se guarda en la base, se calcula cada vez.
// También agrega "ocupadoHasta": hasta qué hora está en uso (fin previsto de la sesión)
// o reservado (fin de la reserva), para avisarle al cliente desde cuándo puede reservarlo.
export async function aplicarEstadoEfectivo(computadores) {
    const ahora = new Date();

    // Reservas que están ocurriendo ahora mismo
    const reservasAhora = await Reserva.find({
        estado: 'confirmada',
        inicio: { $lte: ahora },
        fin: { $gt: ahora },
    }).select('computador fin');

    // Sesiones en curso
    const sesionesActivas = await Sesion.find({ estado: 'activa' }).select('computador finPrevisto');

    return computadores.map((computador) => {
        const objeto = computador.toObject();
        const id = objeto._id.toString();
        objeto.ocupadoHasta = null;

        if (objeto.estado === 'En_uso') {
            const sesion = sesionesActivas.find((s) => s.computador.toString() === id);
            if (sesion) objeto.ocupadoHasta = sesion.finPrevisto;
        }

        const reserva = reservasAhora.find((r) => r.computador.toString() === id);
        if (objeto.estado === 'Disponible' && reserva) {
            objeto.estado = 'Reservado';
            objeto.motivo = 'Reservado en este horario';
            objeto.ocupadoHasta = reserva.fin;
        }
        return objeto;
    });
}
