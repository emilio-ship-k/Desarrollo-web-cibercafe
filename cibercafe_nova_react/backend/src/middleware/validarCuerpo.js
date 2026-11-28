// Campos que la API siempre espera como texto (los ids también viajan como texto).
// Si llegan como número, lista, objeto o null, se rechazan con 400 antes de llegar al controlador.
const CAMPOS_TEXTO = [
    'nombre', 'email', 'password', 'rol',
    'codigo', 'hardware', 'descripcion', 'resolucion',
    'sala', 'tipoPuesto', 'computador', 'cliente',
    'inicio', 'fin',    
];

export function validarCamposTexto(req, res, next) {
    const cuerpo = req.body;
    if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) return next();

    for (const campo of CAMPOS_TEXTO) {
        // Un campo que no se envía (undefined) se deja pasar: cada controlador decide si es obligatorio
        if (campo in cuerpo && typeof cuerpo[campo] !== 'string') {
            return res.status(400).json({ mensaje: `El campo "${campo}" debe ser texto` });
        }
    }
    next();
}
