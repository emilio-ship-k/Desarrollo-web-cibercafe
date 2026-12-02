import Sesion from '../models/Sesion.js';
import Computador from '../models/Computador.js';
import Tarifa from '../models/Tarifa.js';
import { registrarHistorial } from './historial.js';

const MOTIVO_EN_USO = 'Sesión en curso';

// Pone el PC "En_uso" y crea la sesión de uso. La usan dos rutas:
// - el operador cuando inicia una sesión a mano (POST /api/sesiones)
// - la confirmación de llegada de una reserva (PUT /api/reservas/:id/confirmar)
// Antes de llamarla ya se revisó que el PC y el cliente existen y que no hay choques de horario.
// Devuelve { sesion } si todo salió bien, o { status, mensaje } si no se pudo.
export async function abrirSesion({ computador, cliente, reservaId, inicio, finPrevisto, usuarioId, detalle }) {
    // 1. Precio por hora vigente para este tipo de puesto (queda guardado en la sesión)
    const tarifa = await Tarifa.findOne({ tipoPuesto: computador.tipoPuesto, activa: true });
    if (!tarifa) {
        return { status: 409, mensaje: 'No hay una tarifa vigente para este tipo de puesto' };
    }

    // Se guarda cómo estaba el PC, para el historial y por si hay que deshacer
    const estadoAnterior = computador.estado;
    const motivoAnterior = computador.motivo;

    // 2. Marcar el PC como "En_uso" en un solo paso.
    // findOneAndUpdate busca y actualiza a la vez: si otra persona tomó el PC un instante antes,
    // ya no cumple el filtro, no se encuentra y se rechaza. Así dos personas no pueden usar el mismo PC.
    const ocupado = await Computador.findOneAndUpdate(
        { _id: computador._id, activo: { $ne: false }, estado: { $nin: ['En_uso', 'Fuera_de_servicio'] } },
        { estado: 'En_uso', motivo: MOTIVO_EN_USO },
        { new: true }
    );
    if (!ocupado) {
        return { status: 409, mensaje: `El computador ${computador.codigo} ya no está disponible` };
    }

    // 3. Crear la sesión
    let sesion;
    try {
        sesion = await Sesion.create({
            cliente: cliente._id,
            computador: computador._id,
            operador: usuarioId,
            reserva: reservaId,
            inicio,
            finPrevisto,
            precioPorHora: tarifa.precioPorHora,
        });
    } catch (error) {
        // Si no se pudo crear la sesión, el PC vuelve al estado en que estaba
        await Computador.findByIdAndUpdate(computador._id, {
            estado: estadoAnterior,
            motivo: motivoAnterior,
        });
        throw error;
    }

    // 4. Dejarlo en el historial
    await registrarHistorial({
        entidad: 'Sesion',
        entidadId: sesion._id,
        accion: 'iniciar',
        usuario: usuarioId,
        detalle,
    });
    await registrarHistorial({
        entidad: 'Computador',
        entidadId: computador._id,
        accion: 'cambiar_estado',
        usuario: usuarioId,
        detalle: `${computador.codigo}: ${estadoAnterior} -> En_uso (sesión iniciada)`,
    });

    return { sesion };
}
