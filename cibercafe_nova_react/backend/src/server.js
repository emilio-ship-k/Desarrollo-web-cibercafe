import 'dotenv/config';
import app from './app.js';
import { conectarDB } from './config/db.js';
import { cancelarNoConfirmadas } from './utils/confirmaciones.js';

const PORT = process.env.PORT || 4000;

try {
    await conectarDB();
    app.listen(PORT, () => console.log(`API escuchando en el puerto ${PORT}`));

    // Cada minuto se cancelan las reservas en que el cliente no confirmó su llegada a tiempo
    revisarReservas();
    setInterval(revisarReservas, 60 * 1000);
} catch (error) {
    console.error('No se pudo iniciar el servidor:', error.message);
    process.exit(1);
}

async function revisarReservas() {
    try {
        const canceladas = await cancelarNoConfirmadas();
        if (canceladas > 0) console.log(`Reservas canceladas por no confirmar la llegada: ${canceladas}`);
    } catch (error) {
        console.error('Error al revisar reservas sin confirmar:', error.message);
    }
}
