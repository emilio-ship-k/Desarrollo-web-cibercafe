import mongoose from 'mongoose';
import Sala from '../models/Sala.js';
import { registrarHistorial } from '../utils/historial.js';

// Devuelve el texto sin espacios al inicio ni al final
function limpiarTexto(valor) {
    if (typeof valor !== 'string') return '';
    return valor.trim();
}

function buscarPorNombre(nombre, excluirId = null) {
    const filtro = { nombre };
    if (excluirId) filtro._id = { $ne: excluirId };
    return Sala.findOne(filtro).collation({ locale: 'es', strength: 2 });
}

export async function listarSalas(req, res) {
    try {
        const salas = await Sala.find().sort({ nombre: 1 });
        res.json({ salas });
    } catch (error) {
        console.error('Error al listar salas:', error.message);
        res.status(500).json({ mensaje: 'No se pudieron obtener las salas' });
    }
}

export async function crearSala(req, res) {
    try {
        const nombre = limpiarTexto(req.body.nombre);
        const descripcion = limpiarTexto(req.body.descripcion);

        if (!nombre) {
            return res.status(400).json({ mensaje: 'El nombre de la sala es obligatorio' });
        }
        const repetida = await buscarPorNombre(nombre);
        if (repetida) {
            return res.status(409).json({ mensaje: 'Ya existe una sala con ese nombre' });
        }

        const sala = await Sala.create({ nombre, descripcion });

        await registrarHistorial({
            entidad: 'Sala',
            entidadId: sala._id,
            accion: 'crear',
            usuario: req.usuario.id,
            detalle: sala.nombre,
        });

        res.status(201).json({ sala });
    } catch (error) {
        console.error('Error al crear sala:', error.message);
        res.status(500).json({ mensaje: 'No se pudo crear la sala' });
    }
}

// Solo se cambian los campos que vengan en la petición (nombre y/o descripción).
export async function editarSala(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ mensaje: 'El identificador de la sala no es válido' });
        }

        const sala = await Sala.findById(id);
        if (!sala) {
            return res.status(404).json({ mensaje: 'Sala no encontrada' });
        }

        // Aquí se anota cada campo que realmente cambió, para dejarlo en el historial
        const cambios = [];

        if (req.body.nombre !== undefined) {
            const nombre = req.body.nombre.trim();
            if (!nombre) {
                return res.status(400).json({ mensaje: 'El nombre de la sala no puede quedar vacío' });
            }
            const repetida = await buscarPorNombre(nombre, sala._id);
            if (repetida) {
                return res.status(409).json({ mensaje: 'Ya existe otra sala con ese nombre' });
            }
            if (nombre !== sala.nombre) {
                cambios.push(`nombre: "${sala.nombre}" -> "${nombre}"`);
                sala.nombre = nombre;
            }
        }

        if (req.body.descripcion !== undefined) {
            const descripcion = req.body.descripcion.trim();
            if (descripcion !== sala.descripcion) {
                cambios.push('descripción actualizada');
                sala.descripcion = descripcion;
            }
        }

        // Si no cambió nada, no se guarda ni se agrega al historial
        if (cambios.length > 0) {
            await sala.save();
            await registrarHistorial({
                entidad: 'Sala',
                entidadId: sala._id,
                accion: 'editar',
                usuario: req.usuario.id,
                detalle: `${sala.nombre}: ${cambios.join('; ')}`,
            });
        }

        res.json({ sala });
    } catch (error) {
        console.error('Error al editar sala:', error.message);
        res.status(500).json({ mensaje: 'No se pudo editar la sala' });
    }
}