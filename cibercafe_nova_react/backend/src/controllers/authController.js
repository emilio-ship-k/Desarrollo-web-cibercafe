import Usuario from '../models/Usuario.js';
import Cliente from '../models/Cliente.js';
import { hashearPassword, compararPassword, crearToken } from '../utils/seguridad.js';

const MAX_INTENTOS = 4;
const BLOQUEO_MINUTOS = 15;
const LARGO_MIN_PASSWORD = 8;
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Datos del usuario que sí se pueden enviar al frontend 
function datosPublicos(usuario) {
    return { id: usuario._id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol };
}

// Devuelve el texto sin espacios al inicio ni al final
function limpiarTexto(valor) {
    if (typeof valor !== 'string') return '';
    return valor.trim();
}

// Crea una cuenta de CLIENTE y su perfil de cliente.
export async function registrar(req, res) {
    try {
        const nombre = limpiarTexto(req.body.nombre);
        const email = limpiarTexto(req.body.email);
        const { password } = req.body;

        // Validar los datos
        if (!nombre || !email || !password) {
            return res.status(400).json({ mensaje: 'Nombre, correo y contraseña son obligatorios' });
        }
        if (!FORMATO_EMAIL.test(email)) {
            return res.status(400).json({ mensaje: 'El correo no tiene un formato válido' });
        }
        if (password.length < LARGO_MIN_PASSWORD) {
            return res.status(400).json({ mensaje: `La contraseña debe tener al menos ${LARGO_MIN_PASSWORD} caracteres` });
        }

        const correo = email.toLowerCase();
        const correoUsado = await Usuario.findOne({ email: correo });
        if (correoUsado) {
            return res.status(409).json({ mensaje: 'Ya existe una cuenta con ese correo' });
        }

        // Crear la cuenta. El rol NO se toma de lo que envía el frontend:
        const passwordHash = await hashearPassword(password);
        const usuario = await Usuario.create({ nombre, email: correo, passwordHash, rol: 'cliente' });

        // Crear su perfil de cliente (si falla, se borra la cuenta para no dejarla a medias)
        try {
            await Cliente.create({ nombre: usuario.nombre, usuario: usuario._id });
        } catch (error) {
            await Usuario.findByIdAndDelete(usuario._id);
            throw error;
        }

        res.status(201).json({ token: crearToken(usuario), usuario: datosPublicos(usuario) });
    } catch (error) {
        console.error('Error en registro:', error.message);
        res.status(500).json({ mensaje: 'No se pudo crear la cuenta. Intenta nuevamente' });
    }
}

// Revisa el correo y la contraseña y entrega el token de sesión.
// Después de 4 intentos fallidos la cuenta queda bloqueada 15 minutos.
export async function login(req, res) {
    try {
        const email = limpiarTexto(req.body.email);
        const { password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ mensaje: 'Correo y contraseña son obligatorios' });
        }

        // Mismo mensaje si el correo no existe o la contraseña falla, para no revelar qué cuentas existen
        const mensajeCredenciales = 'Correo o contraseña incorrectos';

        const usuario = await Usuario.findOne({ email: email.toLowerCase() });
        if (!usuario) {
            return res.status(401).json({ mensaje: mensajeCredenciales });
        }
        if (!usuario.activo) {
            return res.status(403).json({ mensaje: 'Esta cuenta está desactivada' });
        }

        const ahora = new Date();
        if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > ahora) {
            const minutos = Math.ceil((usuario.bloqueadoHasta - ahora) / 60000);
            return res.status(423).json({
                mensaje: `Cuenta bloqueada por demasiados intentos. Intenta de nuevo en ${minutos} minuto(s)`,
            });
        }

        const correcta = await compararPassword(password, usuario.passwordHash);

        if (!correcta) {
            // Contraseña incorrecta: se suma un intento; al llegar al máximo, se bloquea
            usuario.intentosFallidos += 1;
            if (usuario.intentosFallidos >= MAX_INTENTOS) {
                usuario.bloqueadoHasta = new Date(Date.now() + BLOQUEO_MINUTOS * 60000);
                usuario.intentosFallidos = 0;
            }
            await usuario.save();
            return res.status(401).json({ mensaje: mensajeCredenciales });
        }

        // Login correcto: se limpia el control de intentos
        usuario.intentosFallidos = 0;
        usuario.bloqueadoHasta = null;
        await usuario.save();

        res.json({ token: crearToken(usuario), usuario: datosPublicos(usuario) });
    } catch (error) {
        console.error('Error en login:', error.message);
        res.status(500).json({ mensaje: 'No se pudo iniciar sesión. Intenta nuevamente' });
    }
}

// Datos de quien tiene la sesión iniciada.
export async function perfil(req, res) {
    try {
        const usuario = await Usuario.findById(req.usuario.id);
        if (!usuario) {
            return res.status(404).json({ mensaje: 'Usuario no encontrado' });
        }
        res.json({ usuario: datosPublicos(usuario) });
    } catch (error) {
        console.error('Error en perfil:', error.message);
        res.status(500).json({ mensaje: 'No se pudo obtener el perfil' });
    }
}

// Cierra la sesión en el servidor: sube en 1 la versión del token del usuario,
// así cualquier token emitido antes (en este u otro dispositivo) deja de ser válido.
export async function logout(req, res) {
    try {
        const usuario = await Usuario.findByIdAndUpdate(req.usuario.id, { $inc: { versionToken: 1 } });
        if (!usuario) {
            return res.status(404).json({ mensaje: 'Usuario no encontrado' });
        }
        res.status(204).end();
    } catch (error) {
        console.error('Error en logout:', error.message);
        res.status(500).json({ mensaje: 'No se pudo cerrar la sesión' });
    }
}
