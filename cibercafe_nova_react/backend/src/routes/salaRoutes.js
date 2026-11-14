import { Router } from 'express';
import { listarSalas, crearSala, editarSala } from '../controllers/salaController.js';
import { autenticar, requiereRol } from '../middleware/auth.js';

const router = Router();

// Público: el visitante también ve el mapa de salas
router.get('/', listarSalas);

// Desde aquí en adelante se exige sesión iniciada
router.use(autenticar);

// solo administrador
router.post('/', requiereRol('administrador'), crearSala);
router.put('/:id', requiereRol('administrador'), editarSala); 

export default router;