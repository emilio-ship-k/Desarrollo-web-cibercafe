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
  confirmarLlegada,
  avisarCambioDeReservas,
  horaCorta,
  horarioYaPaso,
} from '../servicios/reservas';
import '../css/Sesiones.css';

// Reserva de puestos (operador y administrador): agendar para un cliente y ver/cancelar las reservas de todos.
function Reservas() {
  const { usuario } = useAuth();
  let rol = null;
  if (usuario) rol = usuario.rol;
  const esPersonal = rol === 'operador' || rol === 'administrador';

  // Lista de reservas
  const [reservas, setReservas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorLista, setErrorLista] = useState('');
  const [recarga, setRecarga] = useState(0); // al sumarle 1 se vuelven a pedir los datos
  const [cancelandoId, setCancelandoId] = useState(null);
  const [confirmandoLlegadaId, setConfirmandoLlegadaId] = useState(null);

  const [clientes, setClientes] = useState([]);
  const [disponibles, setDisponibles] = useState([]); // PCs libres en el horario elegido

  // Formulario
  const inicial = horarioInicial(); // hoy, desde la próxima media hora, por una hora
  const [clienteId, setClienteId] = useState('');
  const [computadorId, setComputadorId] = useState('');
  const [fecha, setFecha] = useState(inicial.fecha);
  const [horaInicio, setHoraInicio] = useState(inicial.horaInicio);
  const [horaFin, setHoraFin] = useState(inicial.horaFin);
  const [errorValidacion, setErrorValidacion] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [enviando, setEnviando] = useState(false);

  const hoy = inicial.fecha;
  // El horario sirve si está completo y la hora de fin es posterior a la de inicio
  const horarioCompleto = Boolean(fecha && horaInicio && horaFin);
  const horarioValido = horarioCompleto && horaFin > horaInicio;

  // Reservas de todos (al abrir la página y cada vez que cambia "recarga")
  useEffect(() => {
    obtenerReservas({ orden: 'asc' })
      .then((datos) => {
        setReservas(datos);
        setErrorLista('');
      })
      .catch((error) => setErrorLista(error.message))
      .finally(() => setCargando(false));
  }, [recarga]);

  // Clientes, para elegir a quién es la reserva
  useEffect(() => {
    if (!esPersonal) return;
    obtenerClientes()
      .then(setClientes)
      .catch((error) => setErrorValidacion(error.message));
  }, [esPersonal]);

  // PCs libres: se vuelven a pedir cada vez que cambia el horario
  useEffect(() => {
    if (!horarioValido) return;
    obtenerDisponibles(aFechaIso(fecha, horaInicio), aFechaIso(fecha, horaFin))
      .then((pcs) => {
        setDisponibles(pcs);
        // Si el PC elegido ya no está libre en el nuevo horario, se limpia la selección
        setComputadorId((elegido) => {
          const sigueLibre = pcs.some((pc) => pc._id === elegido);
          if (sigueLibre) return elegido;
          return '';
        });
      })
      .catch((error) => setErrorValidacion(error.message));
  }, [fecha, horaInicio, horaFin, horarioValido, recarga]);

  function volverACargar() {
    setRecarga(recarga + 1);
  }

  // Con un horario inválido no se ofrece ningún PC
  let pcsLibres = [];
  if (horarioValido) pcsLibres = disponibles;

  async function guardarReserva(e) {
    e.preventDefault();
    setMensajeExito('');

    // 1. Validar antes de enviar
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

    // 2. Enviar al servidor
    let cliente;
    if (esPersonal) cliente = clienteId;

    setEnviando(true);
    setErrorValidacion('');
    try {
      await crearReserva({
        computador: computadorId,
        inicio: aFechaIso(fecha, horaInicio),
        fin: aFechaIso(fecha, horaFin),
        cliente,
      });

      const pc = pcsLibres.find((p) => p._id === computadorId);
      let nombrePuesto = 'el puesto';
      if (pc) nombrePuesto = pc.nombre;
      setMensajeExito(`Reserva creada para ${nombrePuesto} de ${horaInicio} a ${horaFin}.`);
      setComputadorId('');
      volverACargar();
    } catch (error) {
      // Ej: 409 si otro la tomó justo antes; se recargan los PCs libres
      setErrorValidacion(error.message);
      volverACargar();
    } finally {
      setEnviando(false);
    }
  }

  async function cancelar(reserva) {
    setMensajeExito('');
    setErrorValidacion('');
    setCancelandoId(reserva._id);
    try {
      await cancelarReserva(reserva._id);
      let nombreCliente = 'cliente';
      if (reserva.cliente) nombreCliente = reserva.cliente.nombre;
      setMensajeExito(`Reserva de ${nombreCliente} cancelada correctamente.`);
    } catch (error) {
      setErrorValidacion(error.message);
    } finally {
      setCancelandoId(null);
      volverACargar();
    }
  }

  // El operador o administrador confirma la llegada por el cliente (ej: cliente sin cuenta web)
  async function confirmar(reserva) {
    setMensajeExito('');
    setErrorValidacion('');
    setConfirmandoLlegadaId(reserva._id);
    try {
      const resultado = await confirmarLlegada(reserva._id);
      let nombreCliente = 'cliente';
      if (reserva.cliente) nombreCliente = reserva.cliente.nombre;
      setMensajeExito(`Llegada de ${nombreCliente} confirmada. La sesión comenzó y termina a las ${horaCorta(resultado.sesion.finPrevisto)}.`);
      avisarCambioDeReservas(); // el mapa de PCs se actualiza (el PC pasa a "En uso")
    } catch (error) {
      setErrorValidacion(error.message);
    } finally {
      setConfirmandoLlegadaId(null);
      volverACargar();
    }
  }

  // Texto de la primera opción de la lista de PCs
  let textoOpcionPcs = 'Elige un horario válido';
  if (horarioValido) textoOpcionPcs = `Selecciona (${pcsLibres.length} libres)`;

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
                  onChange={(e) => {
                    setFecha(e.target.value);
                    setErrorValidacion('');
                  }}
                  required
                />
              </div>

              <div className="col-3 col-md-2">
                <label htmlFor="reserva-desde" className="form-label small fw-bold mb-1">Desde:</label>
                <input id="reserva-desde"
                  type="time"
                  className="form-control form-control-sm"
                  value={horaInicio}
                  onChange={(e) => {
                    setHoraInicio(e.target.value);
                    setErrorValidacion('');
                  }}
                  required
                />
              </div>

              <div className="col-3 col-md-2">
                <label htmlFor="reserva-hasta" className="form-label small fw-bold mb-1">Hasta:</label>
                <input id="reserva-hasta"
                  type="time"
                  className="form-control form-control-sm"
                  value={horaFin}
                  onChange={(e) => {
                    setHoraFin(e.target.value);
                    setErrorValidacion('');
                  }}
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
                  <option value="">{textoOpcionPcs}</option>
                  {pcsLibres.map((pc) => (
                    <option key={pc._id} value={pc._id}>
                      {pc.nombre} - {pc.sala ? pc.sala.nombre : ''}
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

      {/* Lista de reservas: carga, error o la tabla */}
      {cargando && <p>Cargando reservas...</p>}
      {!cargando && errorLista && <div className="alert alert-danger">{errorLista}</div>}
      {!cargando && !errorLista && (
        <TablaReservas
          reservas={reservas}
          esPersonal={esPersonal}
          onCancelar={cancelar}
          cancelandoId={cancelandoId}
          onConfirmar={confirmar}
          confirmandoLlegadaId={confirmandoLlegadaId}
        />
      )}
    </main>
  );
}

export default Reservas;
