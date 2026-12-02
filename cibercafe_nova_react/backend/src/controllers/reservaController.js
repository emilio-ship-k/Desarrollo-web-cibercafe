import mongoose from 'mongoose';
import Reserva from '../models/Reserva.js';
import Cliente from '../models/Cliente.js';
import Sesion from '../models/Sesion.js';
import Computador, { TIPOS_PUESTO, FILTRO_VIGENTES } from '../models/Computador.js';
import { buscarReservaEnConflicto, buscarSesionesEnConflicto } from '../utils/disponibilidad.js';
import { registrarHistorial } from '../utils/historial.js';
import { abrirSesion } from '../utils/sesiones.js';
import { aperturaParaConfirmar, limiteParaConfirmar, horaChile } from '../utils/confirmaciones.js';

// 'vencida' no se guarda en la base: se calcula al consultar (ver marcarVencidas)
const ESTADOS_RESERVA = ['confirmada', 'cancelada', 'completada', 'vencida'];
const TOLERANCIA_MIN = 5; // minutos de margen para reservas que empiezan "ahora"
const ZONA_HORARIA = 'America/Santiago';

// Convierte un texto en fecha; devuelve null si no es válido
function parsearFecha(valor) {
    if (typeof valor !== 'string' || !valor.trim()) return null;
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
}

// Fecha legible para los mensajes (ej: "28-11-26, 15:03")
function formatear(fecha) {
    return fecha.toLocaleString('es-CL', { timeZone: ZONA_HORARIA, dateStyle: 'short', timeStyle: 'short' });
}

// Busca el perfil de cliente que corresponde a un usuario con rol cliente
function obtenerClienteDeUsuario(usuarioId) {
    return Cliente.findOne({ usuario: usuarioId });
}

// Una reserva queda "vencida" cuando estaba confirmada, su hora de fin ya pasó
// y no hay una sesión en curso que haya salido de ella (el cliente no la usó).
// Igual que el estado "Reservado" de los PCs, no se guarda: se calcula cada vez.
async function marcarVencidas(reservas) {
    const ahora = new Date();

    // Reservas que hoy tienen una sesión en curso (como máximo una por PC, así que son pocas)
    const sesionesActivas = await Sesion.find({ estado: 'activa', reserva: { $ne: null } }).select('reserva');
    const reservasEnUso = sesionesActivas.map((s) => s.reserva.toString());

    return reservas.map((r) => {
        const reserva = r.toObject();
        const yaTermino = reserva.fin <= ahora;
        const seEstaUsando = reservasEnUso.includes(reserva._id.toString());
        if (reserva.estado === 'confirmada' && yaTermino && !seEstaUsando) {
            reserva.estado = 'vencida';
        }
        // enUso = el cliente ya llegó y su sesión está en curso (el frontend ya no pide confirmar)
        reserva.enUso = seEstaUsando;
        return reserva;
    });
}

// GET /api/reservas/disponibilidad
// Lista los PCs que se pueden reservar en ese horario (cualquier usuario con sesión).
export async function consultarDisponibilidad(req, res) {
    try {
        const inicio = parsearFecha(req.query.inicio);
        const fin = parsearFecha(req.query.fin);
        const { sala, tipoPuesto } = req.query;

        if (!inicio || !fin) {
            return res.status(400).json({ mensaje: 'Debes indicar inicio y fin con una fecha y hora válidas' });
        }
        if (fin <= inicio) {
            return res.status(400).json({ mensaje: 'El fin debe ser posterior al inicio' });
        }

        // Los PCs fuera de servicio o dados de baja no se pueden reservar
        const filtro = { ...FILTRO_VIGENTES, estado: { $ne: 'Fuera_de_servicio' } };
        if (sala) {
            if (!mongoose.isValidObjectId(sala)) {
                return res.status(400).json({ mensaje: 'El identificador de la sala no es válido' });
            }
            filtro.sala = sala;
        }
        if (tipoPuesto) {
            if (!TIPOS_PUESTO.includes(tipoPuesto)) {
                return res.status(400).json({ mensaje: `Tipo de puesto inválido. Usa: ${TIPOS_PUESTO.join(', ')}` });
            }
            filtro.tipoPuesto = tipoPuesto;
        }

        const candidatos = await Computador.find(filtro).populate('sala', 'nombre').sort({ codigo: 1 });
        const idsCandidatos = candidatos.map((c) => c._id);

        // PCs ocupados: con una reserva confirmada que se cruza con ese horario...
        const reservasQueChocan = await Reserva.find({
            computador: { $in: idsCandidatos },
            estado: 'confirmada',
            inicio: { $lt: fin },
            fin: { $gt: inicio },
        }).select('computador');
        const ocupados = reservasQueChocan.map((r) => r.computador.toString());

        // ...o con una sesión en curso que se cruza con ese horario
        const sesionesQueChocan = await buscarSesionesEnConflicto(idsCandidatos, inicio, fin);
        for (const choque of sesionesQueChocan) {
            ocupados.push(choque.sesion.computador.toString());
        }

        const computadores = candidatos.filter((c) => !ocupados.includes(c._id.toString()));
        res.json({ computadores });
    } catch (error) {
        console.error('Error al consultar disponibilidad:', error.message);
        res.status(500).json({ mensaje: 'No se pudo consultar la disponibilidad' });
    }
}

// POST /api/reservas
// Cliente: reserva para sí mismo. Operador y administrador: indican el cliente en "cliente".
export async function crearReserva(req, res) {
    try {
        const computadorId = req.body.computador;
        const inicio = parsearFecha(req.body.inicio);
        const fin = parsearFecha(req.body.fin);

        // 1. Validar los datos
        if (!computadorId || !inicio || !fin) {
            return res.status(400).json({ mensaje: 'El computador, el inicio y el fin son obligatorios' });
        }
        if (!mongoose.isValidObjectId(computadorId)) {
            return res.status(400).json({ mensaje: 'El identificador del computador no es válido' });
        }
        if (fin <= inicio) {
            return res.status(400).json({ mensaje: 'El fin de la reserva debe ser posterior al inicio' });
        }
        const limite = new Date(Date.now() - TOLERANCIA_MIN * 60000);
        if (inicio < limite) {
            return res.status(400).json({ mensaje: 'No se puede reservar en un horario que ya pasó' });
        }

        // 2. Saber para qué cliente es la reserva
        let clienteId;
        if (req.usuario.rol === 'cliente') {
            // El cliente solo puede reservar para sí mismo; si envía otro cliente, se ignora
            const propio = await obtenerClienteDeUsuario(req.usuario.id);
            if (!propio) {
                return res.status(404).json({ mensaje: 'Tu cuenta no tiene un perfil de cliente asociado' });
            }
            clienteId = propio._id;
        } else {
            const cliente = req.body.cliente;
            if (!cliente || !mongoose.isValidObjectId(cliente)) {
                return res.status(400).json({ mensaje: 'Debes indicar el cliente para quien es la reserva' });
            }
            const existe = await Cliente.exists({ _id: cliente });
            if (!existe) {
                return res.status(404).json({ mensaje: 'Cliente no encontrado' });
            }
            clienteId = cliente;
        }

        // 3. Revisar que el PC se pueda reservar
        const computador = await Computador.findById(computadorId);
        if (!computador) {
            return res.status(404).json({ mensaje: 'Computador no encontrado' });
        }
        if (computador.activo === false) {
            return res.status(409).json({ mensaje: `El computador ${computador.codigo} está dado de baja y no puede reservarse` });
        }
        if (computador.estado === 'Fuera_de_servicio') {
            return res.status(409).json({ mensaje: `El computador ${computador.codigo} está fuera de servicio y no puede reservarse` });
        }

        // 4. Revisar que no choque con otra reserva ni con una sesión en curso
        const conflicto = await buscarReservaEnConflicto(computador._id, inicio, fin);
        if (conflicto) {
            return res.status(409).json({
                mensaje: `El computador ${computador.codigo} ya tiene una reserva de ${formatear(conflicto.inicio)} a ${formatear(conflicto.fin)}`,
            });
        }
        const choquesConSesion = await buscarSesionesEnConflicto([computador._id], inicio, fin);
        if (choquesConSesion.length > 0) {
            return res.status(409).json({
                mensaje: `El computador ${computador.codigo} tiene una sesión en curso prevista hasta ${formatear(choquesConSesion[0].ocupadoHasta)}`,
            });
        }

        // 5. Crear la reserva y dejarla en el historial
        const reserva = await Reserva.create({
            cliente: clienteId,
            computador: computador._id,
            inicio,
            fin,
            creadaPor: req.usuario.id,
        });

        await registrarHistorial({
            entidad: 'Reserva',
            entidadId: reserva._id,
            accion: 'crear',
            usuario: req.usuario.id,
            detalle: `${computador.codigo}: ${formatear(inicio)} a ${formatear(fin)}`,
        });

        res.status(201).json({ reserva });
    } catch (error) {
        console.error('Error al crear reserva:', error.message);
        res.status(500).json({ mensaje: 'No se pudo crear la reserva' });
    }
}

// GET /api/reservas
// El cliente ve solo las suyas; operador y administrador ven todas.
// Filtros opcionales: estado, computador, cliente, desde, hasta, orden ('asc' o 'desc').
export async function listarReservas(req, res) {
    try {
        const { estado, computador, cliente, desde, hasta, orden } = req.query;
        const filtro = {};

        if (req.usuario.rol === 'cliente') {
            const propio = await obtenerClienteDeUsuario(req.usuario.id);
            if (!propio) {
                return res.json({ reservas: [] });
            }
            filtro.cliente = propio._id;
        } else if (cliente) {
            if (!mongoose.isValidObjectId(cliente)) {
                return res.status(400).json({ mensaje: 'El identificador del cliente no es válido' });
            }
            filtro.cliente = cliente;
        }

        if (estado) {
            if (!ESTADOS_RESERVA.includes(estado)) {
                return res.status(400).json({ mensaje: `Estado inválido. Usa: ${ESTADOS_RESERVA.join(', ')}` });
            }
            // En la base, una vencida sigue guardada como confirmada
            if (estado === 'vencida') {
                filtro.estado = 'confirmada';
            } else {
                filtro.estado = estado;
            }
        }

        if (computador) {
            if (!mongoose.isValidObjectId(computador)) {
                return res.status(400).json({ mensaje: 'El identificador del computador no es válido' });
            }
            filtro.computador = computador;
        }

        // Condiciones sobre la hora de fin
        const condicionFin = {};
        if (desde) {
            const fechaDesde = parsearFecha(desde);
            if (!fechaDesde) return res.status(400).json({ mensaje: 'La fecha "desde" no es válida' });
            condicionFin.$gt = fechaDesde; // reservas que terminan después de "desde"
        }
        if (estado === 'vencida') {
            condicionFin.$lte = new Date(); // las vencidas solo pueden estar entre las que ya terminaron
        }
        if (desde || estado === 'vencida') {
            filtro.fin = condicionFin;
        }

        if (hasta) {
            const fechaHasta = parsearFecha(hasta);
            if (!fechaHasta) return res.status(400).json({ mensaje: 'La fecha "hasta" no es válida' });
            filtro.inicio = { $lt: fechaHasta }; // reservas que empiezan antes de "hasta"
        }

        let ordenInicio = -1; // por defecto, de la más nueva a la más antigua
        if (orden === 'asc') ordenInicio = 1;

        const encontradas = await Reserva.find(filtro)
            .populate('computador', 'codigo nombre')
            .populate('cliente', 'nombre')
            .sort({ inicio: ordenInicio });

        let reservas = await marcarVencidas(encontradas);

        // Si se pidió confirmada o vencida, se deja solo el estado ya calculado
        if (estado === 'confirmada' || estado === 'vencida') {
            reservas = reservas.filter((r) => r.estado === estado);
        }

        res.json({ reservas });
    } catch (error) {
        console.error('Error al listar reservas:', error.message);
        res.status(500).json({ mensaje: 'No se pudieron obtener las reservas' });
    }
}

// PUT /api/reservas/:id/cancelar
// El cliente cancela las suyas mientras no hayan comenzado; operador y administrador, mientras no hayan terminado.
export async function cancelarReserva(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ mensaje: 'El identificador de la reserva no es válido' });
        }

        const reserva = await Reserva.findById(id).populate('computador', 'codigo');
        if (!reserva) {
            return res.status(404).json({ mensaje: 'Reserva no encontrada' });
        }

        const ahora = new Date();

        if (req.usuario.rol === 'cliente') {
            const propio = await obtenerClienteDeUsuario(req.usuario.id);
            if (!propio || reserva.cliente.toString() !== propio._id.toString()) {
                return res.status(403).json({ mensaje: 'Solo puedes cancelar tus propias reservas' });
            }
            if (reserva.inicio <= ahora) {
                return res.status(409).json({ mensaje: 'No puedes cancelar una reserva que ya comenzó' });
            }
        }

        if (reserva.estado !== 'confirmada') {
            return res.status(409).json({ mensaje: `La reserva ya está ${reserva.estado}` });
        }
        // Una reserva cuyo horario ya terminó está vencida: no tiene sentido cancelarla
        if (reserva.fin <= ahora) {
            return res.status(409).json({ mensaje: 'La reserva ya está vencida y no se puede cancelar' });
        }

        reserva.estado = 'cancelada';
        await reserva.save();

        const codigo = reserva.computador ? reserva.computador.codigo : '';
        await registrarHistorial({
            entidad: 'Reserva',
            entidadId: reserva._id,
            accion: 'cancelar',
            usuario: req.usuario.id,
            detalle: `${codigo}: ${formatear(reserva.inicio)} a ${formatear(reserva.fin)}`,
        });

        res.json({ reserva });
    } catch (error) {
        console.error('Error al cancelar reserva:', error.message);
        res.status(500).json({ mensaje: 'No se pudo cancelar la reserva' });
    }
}

// PUT /api/reservas/:id/confirmar
// El cliente confirma que llegó (o el operador / administrador lo hace por él).
// Se puede desde 5 minutos antes hasta 5 minutos después del inicio. Al confirmar empieza
// la sesión de uso hasta el fin de la reserva y el PC pasa a "En_uso".
// Si nadie confirma a tiempo, la reserva se cancela sola (ver utils/confirmaciones.js).
export async function confirmarLlegada(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ mensaje: 'El identificador de la reserva no es válido' });
        }

        const reserva = await Reserva.findById(id);
        if (!reserva) {
            return res.status(404).json({ mensaje: 'Reserva no encontrada' });
        }

        // 1. El cliente solo puede confirmar sus propias reservas
        if (req.usuario.rol === 'cliente') {
            const propio = await obtenerClienteDeUsuario(req.usuario.id);
            if (!propio || reserva.cliente.toString() !== propio._id.toString()) {
                return res.status(403).json({ mensaje: 'Solo puedes confirmar tus propias reservas' });
            }
        }

        // 2. La reserva debe seguir confirmada y sin sesión en curso
        if (reserva.estado !== 'confirmada') {
            return res.status(409).json({ mensaje: `La reserva ya está ${reserva.estado}` });
        }
        const sesionEnCurso = await Sesion.exists({ reserva: reserva._id, estado: 'activa' });
        if (sesionEnCurso) {
            return res.status(409).json({ mensaje: 'La llegada ya fue confirmada: la sesión está en curso' });
        }

        // 3. Revisar el horario: desde 5 minutos antes del inicio hasta el plazo para confirmar
        const ahora = new Date();
        if (reserva.fin <= ahora) {
            return res.status(409).json({ mensaje: 'La reserva ya terminó' });
        }
        const apertura = aperturaParaConfirmar(reserva);
        if (ahora < apertura) {
            return res.status(409).json({ mensaje: `Aún no puedes confirmar. Podrás hacerlo desde las ${horaChile(apertura)}` });
        }
        const limite = await limiteParaConfirmar(reserva);
        if (ahora > limite) {
            return res.status(409).json({ mensaje: `Ya pasó el plazo para confirmar la llegada (era hasta las ${horaChile(limite)})` });
        }

        // 4. Revisar que el PC se pueda usar
        const computador = await Computador.findById(reserva.computador);
        if (!computador || computador.activo === false) {
            return res.status(409).json({ mensaje: 'El computador de esta reserva fue dado de baja. Habla con el operador' });
        }
        if (computador.estado === 'Fuera_de_servicio') {
            return res.status(409).json({ mensaje: `El computador ${computador.codigo} está fuera de servicio. Habla con el operador` });
        }
        if (computador.estado === 'En_uso') {
            return res.status(409).json({
                mensaje: `El computador ${computador.codigo} sigue ocupado por la sesión anterior. Avisa al operador; tu reserva no se cancela mientras el equipo esté ocupado`,
            });
        }

        // 5. Al confirmar antes del inicio, el PC no puede chocar con la reserva de otro cliente
        const conflicto = await buscarReservaEnConflicto(computador._id, ahora, reserva.fin, reserva._id);
        if (conflicto) {
            return res.status(409).json({
                mensaje: `El computador ${computador.codigo} tiene otra reserva hasta las ${horaChile(conflicto.fin)}. Confirma a partir de esa hora`,
            });
        }

        const cliente = await Cliente.findById(reserva.cliente);
        if (!cliente) {
            return res.status(404).json({ mensaje: 'Cliente no encontrado' });
        }

        // 6. Empezar la sesión: dura hasta el fin de la reserva
        const resultado = await abrirSesion({
            computador,
            cliente,
            reservaId: reserva._id,
            inicio: ahora,
            finPrevisto: reserva.fin,
            usuarioId: req.usuario.id,
            detalle: `${computador.codigo}: ${cliente.nombre}, llegada confirmada (reserva hasta las ${horaChile(reserva.fin)})`,
        });
        if (!resultado.sesion) {
            return res.status(resultado.status).json({ mensaje: resultado.mensaje });
        }

        await registrarHistorial({
            entidad: 'Reserva',
            entidadId: reserva._id,
            accion: 'confirmar',
            usuario: req.usuario.id,
            detalle: `${computador.codigo}: llegada confirmada a las ${horaChile(ahora)}`,
        });

        res.json({ reserva, sesion: resultado.sesion });
    } catch (error) {
        console.error('Error al confirmar la llegada:', error.message);
        res.status(500).json({ mensaje: 'No se pudo confirmar la llegada' });
    }
}
