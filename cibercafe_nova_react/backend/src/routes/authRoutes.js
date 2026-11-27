import { Router } from 'express';
import { registrar, login, perfil, logout } from '../controllers/authController.js';
import { autenticar } from '../middleware/auth.js';

const router = Router();

// Rutas públicas (no requieren sesión)
router.post('/registro', registrar);
router.post('/login', login);

// Ruta protegida: primero pasa por el autenticador y luego llega a perfil
router.get('/perfil', autenticar, perfil);

// cierra la sesionn en el servidor 
router.post('/logout', autenticar, logout);

export default router;