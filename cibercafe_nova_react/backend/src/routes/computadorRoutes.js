import { Router } from 'express';
import {
    listarComputadores,
    obtenerComputador,
    crearComputador,
    editarComputador,
} from '../controllers/computadorController.js';
import { autenticar, requiereRol } from '../middleware/auth.js';

const router = Router();

router.get('/', listarComputadores);

router.use(autenticar);

// ficha de detalle
router.get('/:id', requiereRol('operador', 'administrador'), obtenerComputador);
// solo administrador
router.post('/', requiereRol('administrador'), crearComputador); 
router.put('/:id', requiereRol('administrador'), editarComputador); 

export default router;