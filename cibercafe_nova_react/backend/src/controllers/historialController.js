import mongoose from 'mongoose';
import Historial from '../models/Historial.js';

const ENTIDADES = ['Usuario', 'Cliente', 'Sala', 'Computador', 'Tarifa', 'Reserva', 'Sesion', 'Incidencia'];
const LIMITE_POR_DEFECTO = 50;
const LIMITE_MAXIMO = 100;

// Convierte un texto en fecha; devuelve null si no es válido
function parsearFecha(valor) {
    if (typeof valor !== 'string' || !valor.trim()) return null;
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
}

// Convierte un texto en número entero. Si no es un número, usa "porDefecto".
function leerEntero(valor, porDefecto, minimo, maximo) {
    let numero = Number.parseInt(valor, 10);
    if (!numero) numero = porDefecto;
    if (numero < minimo) numero = minimo;
    if (numero > maximo) numero = maximo;
    return numero;
}

// Filtros opcionales: entidad, accion, usuario, entidadId, desde, hasta.
export async function listarHistorial(req, res) {
    try {
        const { entidad, accion, usuario, entidadId, desde, hasta } = req.query;
        const filtro = {};

        if (entidad) {
            if (!ENTIDADES.includes(entidad)) {
                return res.status(400).json({ mensaje: `Entidad inválida. Usa: ${ENTIDADES.join(', ')}` });
            }
            filtro.entidad = entidad;
        }
        if (typeof accion === 'string' && accion.trim()) {
            filtro.accion = accion.trim();
        }
        if (usuario) {
            if (!mongoose.isValidObjectId(usuario)) {
                return res.status(400).json({ mensaje: 'El identificador del usuario no es válido' });
            }
            filtro.usuario = usuario;
        }
        if (entidadId) {
            if (!mongoose.isValidObjectId(entidadId)) {
                return res.status(400).json({ mensaje: 'El identificador de la entidad no es válido' });
            }
            filtro.entidadId = entidadId;
        }

        // Cambios hechos dentro del rango pedido
        if (desde || hasta) {
            filtro.fecha = {};
            if (desde) {
                const fechaDesde = parsearFecha(desde);
                if (!fechaDesde) return res.status(400).json({ mensaje: 'La fecha "desde" no es válida' });
                filtro.fecha.$gte = fechaDesde;
            }
            if (hasta) {
                const fechaHasta = parsearFecha(hasta);
                if (!fechaHasta) return res.status(400).json({ mensaje: 'La fecha "hasta" no es válida' });
                filtro.fecha.$lt = fechaHasta;
            }
        }

        // Paginación: se saltan los registros de las páginas anteriores
        const pagina = leerEntero(req.query.pagina, 1, 1, Infinity);
        const limite = leerEntero(req.query.limite, LIMITE_POR_DEFECTO, 1, LIMITE_MAXIMO);
        const saltar = (pagina - 1) * limite;

        const total = await Historial.countDocuments(filtro);
        const historial = await Historial.find(filtro)
            .populate('usuario', 'nombre email rol')
            .sort({ fecha: -1 })
            .skip(saltar)
            .limit(limite);

        const totalPaginas = Math.ceil(total / limite);
        res.json({ historial, pagina, limite, total, totalPaginas });
    } catch (error) {
        console.error('Error al listar historial:', error.message);
        res.status(500).json({ mensaje: 'No se pudo obtener el historial' });
    }
}