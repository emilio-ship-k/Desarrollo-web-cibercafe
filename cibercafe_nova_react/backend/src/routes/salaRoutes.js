import { Router } from 'express';
import { listarSalas, crearSala, editarSala } from '../controllers/salaController.js';
import { autenticar, requiereRol } from '../middleware/auth.js';

const router = Router();

router.get('/', listarSalas);

router.use(autenticar);

// solo administrador
router.post('/', requiereRol('administrador'), crearSala);
router.put('/:id', requiereRol('administrador'), editarSala); 

export default router;