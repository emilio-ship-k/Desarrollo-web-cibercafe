import { useState } from 'react';
import { horarioInicial, horarioYaPaso } from '../servicios/reservas';
import '../Css_componentes/Modal_reserva.css';

function Modal_Reserva({ pc, clientes, funcionCerrar, funcionConfirmar }) {
  const inicial = horarioInicial();
  const [fecha, setFecha] = useState(inicial.fecha);
  const [horaInicio, setHoraInicio] = useState(inicial.horaInicio);
  const [horaFin, setHoraFin] = useState(inicial.horaFin);
  const [clienteId, setClienteId] = useState('');
  const [errorModal, setErrorModal] = useState('');
  const [enviando, setEnviando] = useState(false);

  const manejarEnvio = async (e) => {
    e.preventDefault();
    setErrorModal('');

    if (!fecha || !horaInicio || !horaFin) {
      setErrorModal('Completa la fecha y el horario de la reserva.');
      return;
    }
    if (horarioYaPaso(fecha, horaInicio)) {
      setErrorModal('La hora de inicio ya paso. Elige una hora futura.');
      return;
    }
    if (horaFin <= horaInicio) {
      setErrorModal('La hora de fin debe ser posterior a la de inicio.');
      return;
    }
    if (clientes && !clienteId) {
      setErrorModal('Selecciona el cliente para quien es la reserva.');
      return;
    }

    setEnviando(true);
    try {
      await funcionConfirmar(pc, fecha, horaInicio, horaFin, clienteId);
    } catch (error) {
      setErrorModal(error.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fondo-modal-oscuro">
      <div className="ventana-emergente-reserva">
        <h3>Reservar {pc.id}</h3>

        {errorModal && (
          <div className="alert alert-danger py-1 px-2 small mb-2 fw-semibold">
            {errorModal}
          </div>
        )}

        <form onSubmit={manejarEnvio}>
          {clientes && (
            <div className="mb-3 text-start">
              <label htmlFor="modal-reserva-cliente" className="form-label small fw-bold mb-1">Cliente:</label>
              <select id="modal-reserva-cliente"
                className="form-select"
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
                required
              >
                <option value="">Selecciona un cliente</option>
                {clientes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mb-3 text-start">
            <label htmlFor="modal-reserva-fecha" className="form-label small fw-bold mb-1">Fecha:</label>
            <input id="modal-reserva-fecha"
              type="date"
              className="form-control"
              min={inicial.fecha}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </div>

          <div className="mb-3 text-start">
            <label htmlFor="modal-reserva-hora-inicio" className="form-label small fw-bold mb-1">Hora Inicio:</label>
            <input id="modal-reserva-hora-inicio"
              type="time"
              className="form-control"
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              required
            />
          </div>

          <div className="mb-3 text-start">
            <label htmlFor="modal-reserva-hora-fin" className="form-label small fw-bold mb-1">Hora Fin:</label>
            <input id="modal-reserva-hora-fin"
              type="time"
              className="form-control"
              value={horaFin}
              onChange={(e) => setHoraFin(e.target.value)}
              required
            />
          </div>

          <div className="d-flex justify-content-between mt-4">
            <button type="button" className="btn btn-secondary" onClick={funcionCerrar}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-success" disabled={enviando}>
              {enviando ? 'Reservando...' : 'Confirmar Reserva'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Modal_Reserva;