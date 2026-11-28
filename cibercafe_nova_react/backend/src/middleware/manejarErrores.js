// Atrapa los errores que no manejó ningún controlador y siempre responde en JSON (antes, un JSON mal escrito devolvía una página HTML de error).
export function manejarErrores(err, req, res, next) {
    // El cuerpo de la petición no es un JSON válido (lo detecta express.json)
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ mensaje: 'El cuerpo de la petición no es un JSON válido' });
    }
    // El cuerpo es demasiado grande
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ mensaje: 'El cuerpo de la petición es demasiado grande' });
    }

    console.error('Error no controlado:', err.message);
    res.status(500).json({ mensaje: 'Ocurrió un error inesperado en el servidor' });
}
