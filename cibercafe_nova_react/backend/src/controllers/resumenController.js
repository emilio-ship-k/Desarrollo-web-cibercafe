import Sesion from '../models/Sesion.js';
import Reserva from '../models/Reserva.js';
import Incidencia from '../models/Incidencia.js';
import Sala from '../models/Sala.js';
import { TIPOS_PUESTO } from '../models/Computador.js';

const ZONA_HORARIA = 'America/Santiago';

function parsearFecha(valor) {
    if (typeof valor !== 'string' || !valor.trim()) return null;
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function diferenciaConChile(fecha) {
    const textoChile = fecha.toLocaleString('sv-SE', { timeZone: ZONA_HORARIA });
    const mismaHoraEnUTC = new Date(textoChile.replace(' ', 'T') + 'Z');
    return mismaHoraEnUTC - fecha;
}

function inicioDelMesEnChile() {
    const ahora = new Date();
    const textoChile = ahora.toLocaleString('sv-SE', { timeZone: ZONA_HORARIA }); 
    const anio = Number(textoChile.slice(0, 4));
    const mes = Number(textoChile.slice(5, 7));

    const primeroEnUTC = new Date(Date.UTC(anio, mes - 1, 1));
    return new Date(primeroEnUTC - diferenciaConChile(primeroEnUTC));
}

// Suma una sesión a un contador { sesiones, minutos, ingresos }
function sumarSesion(contador, sesion) {
    contador.sesiones += 1;
    contador.minutos += sesion.duracionMin;
    contador.ingresos += sesion.monto;
}

// Resumen de uso (solo administrador)
export async function obtenerResumen(req, res) {
    try {
        const { desde, hasta } = req.query;
        let fechaDesde = inicioDelMesEnChile();
        let fechaHasta = new Date();
        if (desde) {
            fechaDesde = parsearFecha(desde);
            if (!fechaDesde) return res.status(400).json({ mensaje: 'La fecha "desde" no es válida' });
        }
        if (hasta) {
            fechaHasta = parsearFecha(hasta);
            if (!fechaHasta) return res.status(400).json({ mensaje: 'La fecha "hasta" no es válida' });
        }
        if (fechaDesde >= fechaHasta) {
            return res.status(400).json({ mensaje: 'La fecha "desde" debe ser anterior a "hasta"' });
        }
        const rango = { $gte: fechaDesde, $lt: fechaHasta };

        // Datos del periodo
        const sesionesFinalizadas = await Sesion.find({ estado: 'finalizada', fin: rango })
            .populate('computador', 'sala tipoPuesto');
        const sesionesEnCurso = await Sesion.countDocuments({ estado: 'activa' });
        const reservasDelPeriodo = await Reserva.find({ inicio: rango }).select('estado fin');
        const incidenciasDelPeriodo = await Incidencia.find({ createdAt: rango }).select('estado createdAt fechaResolucion');
        const incidenciasAbiertasAhora = await Incidencia.countDocuments({ estado: 'abierta' });
        const salas = await Sala.find().sort({ nombre: 1 }).select('nombre');

        // Se preparan los contadores en 0 para que aparezcan todas las salas y tipos, aunque no tengan uso
        const total = { sesiones: 0, minutos: 0, ingresos: 0 };
        const porSala = {};
        for (const sala of salas) porSala[sala._id] = { sesiones: 0, minutos: 0, ingresos: 0 };
        const porTipo = {};
        for (const tipo of TIPOS_PUESTO) porTipo[tipo] = { sesiones: 0, minutos: 0, ingresos: 0 };

        for (const sesion of sesionesFinalizadas) {
            const pc = sesion.computador;
            if (!pc) continue;

            sumarSesion(total, sesion);
            if (porSala[pc.sala]) sumarSesion(porSala[pc.sala], sesion);
            if (porTipo[pc.tipoPuesto]) sumarSesion(porTipo[pc.tipoPuesto], sesion);
        }

        const sesiones = {
            finalizadas: total.sesiones,
            minutos: total.minutos,
            ingresos: total.ingresos,
            promedioMinutos: total.sesiones ? Math.round(total.minutos / total.sesiones) : 0,
            promedioIngreso: total.sesiones ? Math.round(total.ingresos / total.sesiones) : 0,
            enCurso: sesionesEnCurso,
        };

        // Reservas por estado. Una confirmada cuyo horario ya terminó cuenta como vencida.
        const ahora = new Date();
        const reservas = { confirmada: 0, vencida: 0, cancelada: 0, completada: 0 };
        for (const reserva of reservasDelPeriodo) {
            let estado = reserva.estado;
            if (estado === 'confirmada' && reserva.fin <= ahora) estado = 'vencida';
            reservas[estado] += 1;
        }
        reservas.total = reservasDelPeriodo.length;

        // Incidencias
        let abiertas = 0;
        let resueltas = 0;
        let minutosResolucion = 0;
        for (const incidencia of incidenciasDelPeriodo) {
            if (incidencia.estado === 'abierta') abiertas += 1;
            if (incidencia.estado === 'resuelta' && incidencia.fechaResolucion) {
                resueltas += 1;
                minutosResolucion += (incidencia.fechaResolucion - incidencia.createdAt) / 60000;
            }
        }
        const incidencias = {
            reportadas: incidenciasDelPeriodo.length,
            abiertas,
            resueltas,
            promedioMinutosResolucion: resueltas ? Math.round(minutosResolucion / resueltas) : 0,
            abiertasAhora: incidenciasAbiertasAhora,
        };

        // Listas por sala y por tipo, en el formato que usa el frontend
        const usoPorSala = salas.map((sala) => ({ sala: sala._id, nombre: sala.nombre, ...porSala[sala._id] }));
        const usoPorTipo = TIPOS_PUESTO.map((tipo) => ({ tipoPuesto: tipo, ...porTipo[tipo] }));

        res.json({
            periodo: { desde: fechaDesde, hasta: fechaHasta },
            sesiones,
            reservas,
            incidencias,
            usoPorSala,
            usoPorTipo,
        });
    } catch (error) {
        console.error('Error al obtener resumen:', error.message);
        res.status(500).json({ mensaje: 'No se pudo obtener el resumen' });
    }
}