import { useEffect, useState } from 'react';
import {
  EVENTO_RESERVAS_CAMBIARON,
  avisarCambioDeReservas,
  confirmarLlegada,
  horaCorta,
  horaLimiteConfirmar,
  obtenerReservas,
  sePuedeConfirmar,
} from '../servicios/reservas';

const CADA_30_SEGUNDOS = 30000;

// Devuelve el nombre de un objeto (PC...) o un texto por defecto si no existe
function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

// Aviso para el CLIENTE, arriba de todas las páginas: cuando una reserva suya está por empezar
// (5 min antes a 5 min después del inicio) le pide confirmar su llegada. Si no confirma,
// el backend cancela la reserva sola. Revisa sus reservas cada 30 segundos.
function AvisoConfirmacion() {
  const [reservas, setReservas] = useState([]);
  const [revision, setRevision] = useState(0); // al sumarle 1 se vuelven a pedir las reservas
  const [confirmandoId, setConfirmandoId] = useState(null);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  // Se vuelven a revisar las reservas cada 30 segundos y cuando otra pantalla avisa un cambio
  // (ej: confirmó desde Mi actividad). Al salir se deja de escuchar.
  useEffect(() => {
    const revisarDeNuevo = () => setRevision((n) => n + 1);
    const intervalo = setInterval(revisarDeNuevo, CADA_30_SEGUNDOS);
    window.addEventListener(EVENTO_RESERVAS_CAMBIARON, revisarDeNuevo);
    return () => {
      clearInterval(intervalo);
      window.removeEventListener(EVENTO_RESERVAS_CAMBIARON, revisarDeNuevo);
    };
  }, []);

  // Reservas confirmadas del cliente que aún no terminan
  useEffect(() => {
    obtenerReservas({ estado: 'confirmada', desde: new Date().toISOString() })
      .then(setReservas)
      .catch(() => {
        // Si falla, el aviso simplemente no aparece; se vuelve a intentar en 30 segundos
      });
  }, [revision]);

  async function confirmar(reserva) {
    setConfirmandoId(reserva._id);
    setMensaje({ tipo: '', texto: '' });
    try {
      const resultado = await confirmarLlegada(reserva._id);
      const puesto = nombreDe(reserva.computador, 'tu puesto');
      setMensaje({
        tipo: 'exito',
        texto: `Llegada confirmada. Tu sesión en ${puesto} ya comenzó y termina a las ${horaCorta(resultado.sesion.finPrevisto)}.`,
      });
      // Las demás pantallas (y este aviso) vuelven a pedir sus datos: el PC pasó a "En uso"
      avisarCambioDeReservas();
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.message });
      setRevision(revision + 1);
    } finally {
      setConfirmandoId(null);
    }
  }

  const pendientes = reservas.filter(sePuedeConfirmar);

  let claseMensaje = 'alert alert-danger alert-dismissible mb-2';
  let rolMensaje = 'alert';
  if (mensaje.tipo === 'exito') {
    claseMensaje = 'alert alert-success alert-dismissible mb-2';
    rolMensaje = 'status';
  }

  if (pendientes.length === 0 && !mensaje.texto) return null;

  return (
    <div className="container mt-3">
      {mensaje.texto && (
        <div className={claseMensaje} role={rolMensaje}>
          {mensaje.texto}
          <button type="button" className="btn-close" aria-label="Cerrar mensaje" onClick={() => setMensaje({ tipo: '', texto: '' })}></button>
        </div>
      )}

      {pendientes.map((reserva) => (
        <div key={reserva._id} className="alert alert-warning d-flex flex-wrap align-items-center gap-2 mb-2" role="alert">
          <span className="me-auto">
            <strong>Tu reserva en {nombreDe(reserva.computador, 'tu puesto')} empieza a las {horaCorta(reserva.inicio)}.</strong>{' '}
            Confirma tu llegada antes de las {horaLimiteConfirmar(reserva)} o se cancelará.
          </span>
          <button
            type="button"
            className="btn btn-success btn-sm fw-bold"
            disabled={confirmandoId === reserva._id}
            onClick={() => confirmar(reserva)}
          >
            {confirmandoId === reserva._id ? 'Confirmando...' : 'Confirmar llegada'}
          </button>
        </div>
      ))}
    </div>
  );
}

export default AvisoConfirmacion;
