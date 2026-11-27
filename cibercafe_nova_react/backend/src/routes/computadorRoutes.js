import { Router } from 'express';
import {
    listarComputadores,
    listarBajas,
    obtenerComputador,
    crearComputador,
    editarComputador,
    darDeBajaComputador,
} from '../controllers/computadorController.js';
import { autenticar, requiereRol } from '../middleware/auth.js';

const router = Router();


router.get('/', listarComputadores);

router.use(autenticar);

router.get('/bajas', requiereRol('administrador'), listarBajas);

// ficha de detalle
router.get('/:id', requiereRol('operador', 'administrador'), obtenerComputador);
// solo administrador
router.post('/', requiereRol('administrador'), crearComputador);
router.put('/:id', requiereRol('administrador'), editarComputador);
router.delete('/:id', requiereRol('administrador'), darDeBajaComputador);

export default router;