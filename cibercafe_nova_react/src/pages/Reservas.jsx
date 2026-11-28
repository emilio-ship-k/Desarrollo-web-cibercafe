import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TablaReservas from '../components/TablaReservas';
import { useAuth } from '../context/authContexto';
import {
  aFechaIso,
  horarioInicial,
  obtenerReservas,
  obtenerDisponibles,
  obtenerClientes,
  crearReserva,
  cancelarReserva,
  horarioYaPaso,
} from '../servicios/reservas';
import '../css/Sesiones.css';

function Reservas() {
  const { usuario } = useAuth();
  const esPersonal = usuario?.rol === 'operador' || usuario?.rol === 'administrador';

  const [reservas, setReservas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorLista, setErrorLista] = useState('');
  const [recarga, setRecarga] = useState(0);
  const [cancelandoId, setCancelandoId] = useState(null);

  const [clientes, setClientes] = useState([]);
  const [disponibles, setDisponibles] = useState([]);

  const [clienteId, setClienteId] = useState('');
  const [computadorId, setComputadorId] = useState('');
  const [{ fecha, horaInicio, horaFin }, setHorario] = useState(horarioInicial);
  const [errorValidacion, setErrorValidacion] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [enviando, setEnviando] = useState(false);

  const hoy = horarioInicial().fecha;
  const horarioValido = Boolean(fecha && horaInicio && horaFin) && horaFin > horaInicio;

  useEffect(() => {
    let activo = true;
    obtenerReservas({ orden: 'asc' })
      .then((datos) => {
        if (!activo) return;
        setReservas(datos);
        setErrorLista('');
      })
      .catch((error) => activo && setErrorLista(error.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [recarga]);

  useEffect(() => {
    if (!esPersonal) return;
    let activo = true;
    obtenerClientes()
      .then((datos) => activo && setClientes(datos))
      .catch((error) => activo && setErrorValidacion(error.message));
    return () => {
      activo = false;
    };
  }, [esPersonal]);

  useEffect(() => {
    if (!horarioValido) return;
    let activo = true;
    obtenerDisponibles(aFechaIso(fecha, horaInicio), aFechaIso(fecha, horaFin))
      .then((pcs) => {
        if (!activo) return;
        setDisponibles(pcs);
        setComputadorId((actual) => (pcs.some((pc) => pc._id === actual) ? actual : ''));
      })
      .catch((error) => activo && setErrorValidacion(error.message));
    return () => {
      activo = false;
    };
  }, [fecha, horaInicio, horaFin, horarioValido, recarga]);

  const pcsLibres = horarioValido ? disponibles : [];

  const cambiarHorario = (campo, valor) => {
    setHorario((actual) => ({ ...actual, [campo]: valor }));
    setErrorValidacion('');
  };

  const guardarReserva = async (e) => {
    e.preventDefault();
    setMensajeExito('');

    if (esPersonal && !clienteId) {
      setErrorValidacion('Selecciona el cliente para quien es la reserva.');
      return;
    }
    if (!computadorId) {
      setErrorValidacion('Selecciona un puesto disponible.');
      return;
    }
    if (horarioYaPaso(fecha, horaInicio)) {
      setErrorValidacion('La hora de inicio ya pasó. Elige una hora futura.');
      return;
    }
    if (!horarioValido) {
      setErrorValidacion('La hora de término debe ser posterior a la de inicio.');
      return;
    }

    setEnviando(true);
    setErrorValidacion('');
    try {
      await crearReserva({
        computador: computadorId,
        inicio: aFechaIso(fecha, horaInicio),
        fin: aFechaIso(fecha, horaFin),
        cliente: esPersonal ? clienteId : undefined,
      });
      const pc = pcsLibres.find((p) => p._id === computadorId);
      setMensajeExito(`Reserva creada para ${pc?.nombre ?? 'el puesto'} de ${horaInicio} a ${horaFin}.`);
      setComputadorId('');
      setRecarga((n) => n + 1);
    } catch (error) {
      setErrorValidacion(error.message);
      setRecarga((n) => n + 1);
    } finally {
      setEnviando(false);
    }
  };

  const cancelar = async (reserva) => {
    setMensajeExito('');
    setErrorValidacion('');
    setCancelandoId(reserva._id);
    try {
      await cancelarReserva(reserva._id);
      setMensajeExito(`Reserva de ${reserva.cliente?.nombre ?? 'cliente'} cancelada correctamente.`);
    } catch (error) {
      setErrorValidacion(error.message);
    } finally {
      setCancelandoId(null);
      setRecarga((n) => n + 1);
    }
  };

  return (
    <main className="sesiones-container">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">Reserva de Puestos</h2>
          <p className="text-secondary mb-0">Agendamiento de computadores y control de turnos</p>
        </div>
        {esPersonal && (
          <Link to="/panel" className="btn btn-outline-secondary btn-sm">
            &lt;- Volver al Panel
          </Link>
        )}
      </div>

      {mensajeExito && (
        <div className="alert alert-success alert-dismissible fade show mb-4">
          {mensajeExito}
          <button type="button" className="btn-close" onClick={() => setMensajeExito('')}></button>
        </div>
      )}

      <div className="tarjeta-sesion">
        <div className="tarjeta-sesion-header">Agendar Nueva Reserva</div>
        <div className="p-3">
          {errorValidacion && (
            <div className="alert alert-danger py-2 px-3 small fw-semibold mb-3">{errorValidacion}</div>
          )}
          <form onSubmit={guardarReserva}>
            <div className="row g-3 align-items-end">
              {esPersonal && (
                <div className="col-12 col-md-3">
                  <label htmlFor="reserva-cliente" className="form-label small fw-bold mb-1">Cliente:</label>
                  <select id="reserva-cliente"
                    className="form-select form-select-sm"
                    value={clienteId}
                    onChange={(e) => setClienteId(e.target.value)}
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

              <div className="col-6 col-md-2">
                <label htmlFor="reserva-fecha" className="form-label small fw-bold mb-1">Fecha:</label>
                <input id="reserva-fecha"
                  type="date"
                  className="form-control form-control-sm"
                  min={hoy}
                  value={fecha}
                  onChange={(e) => cambiarHorario('fecha', e.target.value)}
                  required
                />
              </div>

              <div className="col-3 col-md-2">
                <label htmlFor="reserva-desde" className="form-label small fw-bold mb-1">Desde:</label>
                <input id="reserva-desde"
                  type="time"
                  className="form-control form-control-sm"
                  value={horaInicio}
                  onChange={(e) => cambiarHorario('horaInicio', e.target.value)}
                  required
                />
              </div>

              <div className="col-3 col-md-2">
                <label htmlFor="reserva-hasta" className="form-label small fw-bold mb-1">Hasta:</label>
                <input id="reserva-hasta"
                  type="time"
                  className="form-control form-control-sm"
                  value={horaFin}
                  onChange={(e) => cambiarHorario('horaFin', e.target.value)}
                  required
                />
              </div>

              <div className="col-12 col-md-3">
                <label htmlFor="reserva-puesto-disponible" className="form-label small fw-bold mb-1">Puesto disponible:</label>
                <select id="reserva-puesto-disponible"
                  className="form-select form-select-sm"
                  value={computadorId}
                  onChange={(e) => setComputadorId(e.target.value)}
                  disabled={!horarioValido}
                >
                  <option value="">
                    {horarioValido ? `Selecciona (${pcsLibres.length} libres)` : 'Elige un horario válido'}
                  </option>
                  {pcsLibres.map((pc) => (
                    <option key={pc._id} value={pc._id}>
                      {pc.nombre} - {pc.sala?.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 d-flex justify-content-end">
                <button type="submit" className="btn btn-primary btn-sm fw-bold px-4" disabled={enviando}>
                  {enviando ? 'Reservando...' : 'Reservar'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {cargando ? (
        <p>Cargando reservas...</p>
      ) : errorLista ? (
        <div className="alert alert-danger">{errorLista}</div>
      ) : (
        <TablaReservas
          reservas={reservas}
          esPersonal={esPersonal}
          onCancelar={cancelar}
          cancelandoId={cancelandoId}
        />
      )}
    </main>
  );
}

export default Reservas;