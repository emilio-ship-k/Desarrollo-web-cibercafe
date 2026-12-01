import mongoose from 'mongoose';
import Computador, { ESTADOS_PC, TIPOS_PUESTO, FILTRO_VIGENTES } from '../models/Computador.js';
import Sala from '../models/Sala.js';
import Reserva from '../models/Reserva.js';
import Incidencia from '../models/Incidencia.js';
import Sesion from '../models/Sesion.js';
import { aplicarEstadoEfectivo } from '../utils/disponibilidad.js';
import { registrarHistorial } from '../utils/historial.js';

function limpiarTexto(valor) {
    if (typeof valor !== 'string') return '';
    return valor.trim();
}

async function buscarSala(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return Sala.findById(id);
}

// Lista los PCs vigentes. Filtros opcionales: sala, tipoPuesto, estado.
export async function listarComputadores(req, res) {
    try {
        const { sala, tipoPuesto, estado } = req.query;

        // Solo los PCs vigentes: los dados de baja no aparecen en la lista normal
        const filtro = { ...FILTRO_VIGENTES };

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
        if (estado && !ESTADOS_PC.includes(estado)) {
            return res.status(400).json({ mensaje: `Estado inválido. Usa: ${ESTADOS_PC.join(', ')}` });
        }

        const encontrados = await Computador.find(filtro).populate('sala', 'nombre').sort({ codigo: 1 });

        let computadores = await aplicarEstadoEfectivo(encontrados);

        if (estado) {
            computadores = computadores.filter((c) => c.estado === estado);
        }

        res.json({ computadores });
    } catch (error) {
        console.error('Error al listar computadores:', error.message);
        res.status(500).json({ mensaje: 'No se pudieron obtener los computadores' });
    }
}

// Ficha de un PC con su reserva más próxima y sus incidencias abiertas.
export async function obtenerComputador(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ mensaje: 'El identificador del computador no es válido' });
        }

        const computador = await Computador.findById(id).populate('sala', 'nombre');
        if (!computador) {
            return res.status(404).json({ mensaje: 'Computador no encontrado' });
        }

        // La reserva confirmada más cercana que aún no termina
        const reservaProxima = await Reserva.findOne({
            computador: computador._id,
            estado: 'confirmada',
            fin: { $gt: new Date() },
        })
            .sort({ inicio: 1 })
            .populate('cliente', 'nombre');

        const incidenciasAbiertas = await Incidencia.find({ computador: computador._id, estado: 'abierta' }).sort({ createdAt: -1 });

        // aplicarEstadoEfectivo recibe una lista: se le pasa una lista de un solo PC
        const conEstado = await aplicarEstadoEfectivo([computador]);

        res.json({ computador: conEstado[0], reservaProxima, incidenciasAbiertas });
    } catch (error) {
        console.error('Error al obtener computador:', error.message);
        res.status(500).json({ mensaje: 'No se pudo obtener el computador' });
    }
}

// Crea un PC. Todo PC nuevo parte como Disponible.
export async function crearComputador(req, res) {
    try {
        const codigo = limpiarTexto(req.body.codigo);
        const nombre = limpiarTexto(req.body.nombre);
        const hardware = limpiarTexto(req.body.hardware);
        const { sala, tipoPuesto } = req.body;

        if (!codigo || !nombre || !sala || !tipoPuesto) {
            return res.status(400).json({ mensaje: 'Código, nombre, sala y tipo de puesto son obligatorios' });
        }
        if (!TIPOS_PUESTO.includes(tipoPuesto)) {
            return res.status(400).json({ mensaje: `Tipo de puesto inválido. Usa: ${TIPOS_PUESTO.join(', ')}` });
        }

        const salaEncontrada = await buscarSala(sala);
        if (!salaEncontrada) {
            return res.status(400).json({ mensaje: 'La sala indicada no existe' });
        }

        const mismoCodigo = await Computador.findOne({ codigo });
        if (mismoCodigo) {
            let mensaje = 'Ya existe un computador con ese código';
            if (mismoCodigo.activo === false) {
                mensaje = `El código ${codigo} pertenece a un computador dado de baja. Usa otro código`;
            }
            return res.status(409).json({ mensaje });
        }

        const computador = await Computador.create({ codigo, nombre, sala, tipoPuesto, hardware });

        await registrarHistorial({
            entidad: 'Computador',
            entidadId: computador._id,
            accion: 'crear',
            usuario: req.usuario.id,
            detalle: `${codigo} en ${salaEncontrada.nombre} (${tipoPuesto})`,
        });

        res.status(201).json({ computador });
    } catch (error) {
        console.error('Error al crear computador:', error.message);
        res.status(500).json({ mensaje: 'No se pudo crear el computador' });
    }
}

// Se puede cambiar nombre, sala, tipo de puesto y hardware. El código y el estado no se editan.
export async function editarComputador(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ mensaje: 'El identificador del computador no es válido' });
        }

        const computador = await Computador.findById(id);
        if (!computador) {
            return res.status(404).json({ mensaje: 'Computador no encontrado' });
        }
        if (computador.activo === false) {
            return res.status(409).json({ mensaje: `El computador ${computador.codigo} está dado de baja y no se puede editar` });
        }

        const { nombre, sala, tipoPuesto, hardware } = req.body;

        const cambios = [];

        // Solo se revisan los campos que vienen en la petición
        if (nombre !== undefined) {
            const nombreNuevo = nombre.trim();
            if (!nombreNuevo) {
                return res.status(400).json({ mensaje: 'El nombre no puede quedar vacío' });
            }
            if (nombreNuevo !== computador.nombre) {
                cambios.push(`nombre: "${computador.nombre}" -> "${nombreNuevo}"`);
                computador.nombre = nombreNuevo;
            }
        }

        if (sala !== undefined) {
            const salaNueva = await buscarSala(sala);
            if (!salaNueva) {
                return res.status(400).json({ mensaje: 'La sala indicada no existe' });
            }
            if (!salaNueva._id.equals(computador.sala)) {
                const salaAnterior = await Sala.findById(computador.sala);
                let nombreAnterior = 'desconocida';
                if (salaAnterior) nombreAnterior = salaAnterior.nombre;

                cambios.push(`sala: ${nombreAnterior} -> ${salaNueva.nombre}`);
                computador.sala = salaNueva._id;
            }
        }

        if (tipoPuesto !== undefined) {
            if (!TIPOS_PUESTO.includes(tipoPuesto)) {
                return res.status(400).json({ mensaje: `Tipo de puesto inválido. Usa: ${TIPOS_PUESTO.join(', ')}` });
            }
            if (tipoPuesto !== computador.tipoPuesto) {
                cambios.push(`tipo: ${computador.tipoPuesto} -> ${tipoPuesto}`);
                computador.tipoPuesto = tipoPuesto;
            }
        }

        if (hardware !== undefined && hardware.trim() !== computador.hardware) {
            cambios.push('hardware actualizado');
            computador.hardware = hardware.trim();
        }

        // Si no cambió nada, no se guarda ni se agrega al historial
        if (cambios.length > 0) {
            await computador.save();
            await registrarHistorial({
                entidad: 'Computador',
                entidadId: computador._id,
                accion: 'editar',
                usuario: req.usuario.id,
                detalle: `${computador.codigo}: ${cambios.join('; ')}`,
            });
        }

        res.json({ computador });
    } catch (error) {
        console.error('Error al editar computador:', error.message);
        res.status(500).json({ mensaje: 'No se pudo editar el computador' });
    }
}

// PCs dados de baja, del más reciente al más antiguo.
export async function listarBajas(req, res) {
    try {
        const computadores = await Computador.find({ activo: false }).populate('sala', 'nombre').sort({ fechaBaja: -1 });
        res.json({ computadores });
    } catch (error) {
        console.error('Error al listar computadores dados de baja:', error.message);
        res.status(500).json({ mensaje: 'No se pudieron obtener los computadores dados de baja' });
    }
}

export async function darDeBajaComputador(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ mensaje: 'El identificador del computador no es válido' });
        }

        const computador = await Computador.findById(id);
        if (!computador) {
            return res.status(404).json({ mensaje: 'Computador no encontrado' });
        }
        if (computador.activo === false) {
            return res.status(409).json({ mensaje: `El computador ${computador.codigo} ya está dado de baja` });
        }

        // No se puede dar de baja un PC que alguien está usando
        const sesionActiva = await Sesion.exists({ computador: computador._id, estado: 'activa' });
        if (sesionActiva) {
            return res.status(409).json({
                mensaje: `El computador ${computador.codigo} tiene una sesión en curso. Finalízala antes de darlo de baja`,
            });
        }

        // Tampoco si tiene reservas confirmadas que aún no terminan
        const reservasPendientes = await Reserva.countDocuments({
            computador: computador._id,
            estado: 'confirmada',
            fin: { $gt: new Date() },
        });
        if (reservasPendientes > 0) {
            return res.status(409).json({
                mensaje: `El computador ${computador.codigo} tiene ${reservasPendientes} reserva(s) pendiente(s). Cancélalas antes de darlo de baja`,
            });
        }

        computador.activo = false;
        computador.fechaBaja = new Date();
        await computador.save();

        await registrarHistorial({
            entidad: 'Computador',
            entidadId: computador._id,
            accion: 'baja',
            usuario: req.usuario.id,
            detalle: `${computador.codigo} dado de baja`,
        });

        res.status(204).end();
    } catch (error) {
        console.error('Error al dar de baja el computador:', error.message);
        res.status(500).json({ mensaje: 'No se pudo dar de baja el computador' });
    }
}