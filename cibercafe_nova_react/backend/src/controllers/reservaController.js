import mongoose from 'mongoose';
import Reserva from '../models/Reserva.js';
import Cliente from '../models/Cliente.js';
import Sesion from '../models/Sesion.js';
import Computador, { TIPOS_PUESTO, FILTRO_VIGENTES } from '../models/Computador.js';
import { buscarReservaEnConflicto, buscarSesionesEnConflicto } from '../utils/disponibilidad.js';
import { registrarHistorial } from '../utils/historial.js';

const ESTADOS_RESERVA = ['confirmada', 'cancelada', 'completada', 'vencida'];
const TOLERANCIA_MIN = 5;
const ZONA_HORARIA = 'America/Santiago';

// Convierte un texto en fecha; devuelve null si no es válido
function parsearFecha(valor) {
    if (typeof valor !== 'string' || !valor.trim()) return null;
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
}

// Fecha legible para los mensajes
function formatear(fecha) {
    return fecha.toLocaleString('es-CL', { timeZone: ZONA_HORARIA, dateStyle: 'short', timeStyle: 'short' });
}

// Busca el perfil de cliente que corresponde a un usuario con rol cliente
function obtenerClienteDeUsuario(usuarioId) {
    return Cliente.findOne({ usuario: usuarioId });
}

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
        return reserva;
    });
}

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

        const reservasQueChocan = await Reserva.find({
            computador: { $in: idsCandidatos },
            estado: 'confirmada',
            inicio: { $lt: fin },
            fin: { $gt: inicio },
        }).select('computador');
        const ocupados = reservasQueChocan.map((r) => r.computador.toString());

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

// Cliente: reserva para sí mismo. Operador y administrador: indican el cliente en "cliente".
export async function crearReserva(req, res) {
    try {
        const computadorId = req.body.computador;
        const inicio = parsearFecha(req.body.inicio);
        const fin = parsearFecha(req.body.fin);

        // Validar los datos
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

        // Saber para qué cliente es la reserva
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

        // Revisar que el PC se pueda reservar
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

        // Revisar que no choque con otra reserva ni con una sesión en curso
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

        // Crear la reserva y dejarla en el historial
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

// El cliente ve solo las suyas; operador y administrador ven todas.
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
            condicionFin.$gt = fechaDesde;
        }
        if (estado === 'vencida') {
            condicionFin.$lte = new Date();
        }
        if (desde || estado === 'vencida') {
            filtro.fin = condicionFin;
        }

        if (hasta) {
            const fechaHasta = parsearFecha(hasta);
            if (!fechaHasta) return res.status(400).json({ mensaje: 'La fecha "hasta" no es válida' });
            filtro.inicio = { $lt: fechaHasta };
        }

        let ordenInicio = -1;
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