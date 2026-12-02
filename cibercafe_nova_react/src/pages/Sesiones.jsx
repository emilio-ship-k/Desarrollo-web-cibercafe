import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TablaSesiones from '../components/TablaSesiones';
import TablaReservasEspera from '../components/TablaReservasEspera';
import { avisarCambioDeReservas, confirmarLlegada, obtenerClientes, obtenerReservas } from '../servicios/reservas';
import {
  extenderSesion,
  finalizarSesion,
  formatearDuracion,
  formatearPesos,
  iniciarSesion,
  minutosUsados,
  montoEstimado,
  obtenerSesiones,
} from '../servicios/sesiones';
import '../css/Sesiones.css';

const HORA = { hour: '2-digit', minute: '2-digit', hour12: false };
const OPCIONES_MINUTOS = [30, 60, 90, 120];

// Devuelve el nombre de un objeto (cliente, PC...) o un texto por defecto si no existe
function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

// Convierte una reserva en una fila de la tabla "Próximas reservas en espera"
function filaDeEspera(reserva) {
  const inicio = new Date(reserva.inicio);
  const fin = new Date(reserva.fin);
  const dia = inicio.toLocaleDateString('es-CL');
  const desde = inicio.toLocaleTimeString('es-CL', HORA);
  const hasta = fin.toLocaleTimeString('es-CL', HORA);

  return {
    id: reserva._id,
    puesto: nombreDe(reserva.computador, 'PC eliminado'),
    cliente: nombreDe(reserva.cliente, '-'),
    horario: `${dia} ${desde} - ${hasta} hrs`,
    estado: 'Confirmada',
    reserva, // la reserva completa, para el botón "Confirmar llegada"
  };
}

// Gestión de sesiones (operador y administrador): iniciar, extender y cobrar.
function Sesiones({ listaPcs = [], recargar }) {
  // Listas
  const [sesiones, setSesiones] = useState([]);
  const [proximasReservas, setProximasReservas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [cargandoListas, setCargandoListas] = useState(true);
  const [errorListas, setErrorListas] = useState('');
  const [recarga, setRecarga] = useState(0); // al sumarle 1 se vuelven a pedir las listas

  // Hora actual: se actualiza cada 30 segundos para que el tiempo y el monto de cada sesión avancen
  // () => Date.now() hace que la hora se tome una sola vez, al abrir la página
  const [ahora, setAhora] = useState(() => Date.now());

  // Formulario para iniciar una sesión
  const [computadorId, setComputadorId] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [minutos, setMinutos] = useState(60);
  const [enviando, setEnviando] = useState(false);

  // Mensajes y acciones en curso
  const [errorValidacion, setErrorValidacion] = useState('');
  const [mensajeAlerta, setMensajeAlerta] = useState('');
  const [cobroPendiente, setCobroPendiente] = useState(null); // sesión que se está cobrando
  const [trabajandoId, setTrabajandoId] = useState(null); // sesión que se está extendiendo

  // Solo se puede iniciar una sesión en un PC Disponible o con una reserva ahora mismo
  const pcsParaSesion = listaPcs.filter((pc) => pc.estado === 'Disponible' || pc.estado === 'Reservado');

  // Reloj: cada 30 segundos actualiza "ahora"; al salir de la página se detiene
  useEffect(() => {
    const intervalo = setInterval(() => setAhora(Date.now()), 30000);
    return () => clearInterval(intervalo);
  }, []);

  // Clientes para el formulario
  useEffect(() => {
    obtenerClientes()
      .then(setClientes)
      .catch((error) => setErrorValidacion(error.message));
  }, []);

  // Sesiones activas y próximas reservas (Promise.all pide las dos a la vez y espera ambas)
  useEffect(() => {
    Promise.all([
      obtenerSesiones({ estado: 'activa' }),
      obtenerReservas({ estado: 'confirmada', desde: new Date().toISOString(), orden: 'asc' }),
    ])
      .then(([activas, reservas]) => {
        setSesiones(activas);
        // Las que ya están en uso (el cliente llegó) aparecen arriba, en "Sesiones en curso"
        const enEspera = reservas.filter((r) => !r.enUso);
        setProximasReservas(enEspera.slice(0, 10).map(filaDeEspera)); // solo las 10 más próximas
        setErrorListas('');
      })
      // El error de carga va junto a las listas, no en el formulario
      .catch((error) => setErrorListas(error.message))
      .finally(() => setCargandoListas(false));
  }, [recarga]);

  function volverACargar() {
    setRecarga(recarga + 1);
  }

  // Vuelve a cargar esta página y también el mapa de PCs (su estado cambió)
  function refrescar() {
    volverACargar();
    if (recargar) recargar();
  }

  async function registrarSesion(e) {
    e.preventDefault();
    setMensajeAlerta('');

    if (!computadorId) {
      setErrorValidacion('Selecciona un puesto disponible.');
      return;
    }
    if (!clienteId) {
      setErrorValidacion('Selecciona el cliente.');
      return;
    }

    setEnviando(true);
    setErrorValidacion('');
    try {
      await iniciarSesion({ computador: computadorId, cliente: clienteId, minutos: Number(minutos) });

      const pc = listaPcs.find((p) => p._id === computadorId);
      const cliente = clientes.find((c) => c._id === clienteId);
      setMensajeAlerta(`Sesión iniciada con éxito para ${nombreDe(cliente, 'el cliente')} en ${nombreDe(pc, 'el puesto')}.`);
      setComputadorId('');
      setClienteId('');
      setMinutos(60);
      refrescar();
    } catch (error) {
      // Ej: 409 si el PC choca con una reserva; se recarga por si cambió algo
      setErrorValidacion(error.message);
      refrescar();
    } finally {
      setEnviando(false);
    }
  }

  // "Confirmar llegada" en las reservas en espera: empieza la sesión hasta el fin de la reserva
  async function confirmarReserva(reserva) {
    setMensajeAlerta('');
    setErrorValidacion('');
    setTrabajandoId(reserva._id);
    try {
      await confirmarLlegada(reserva._id);
      setMensajeAlerta(`Llegada de ${nombreDe(reserva.cliente, 'el cliente')} confirmada. Su sesión comenzó.`);
      avisarCambioDeReservas(); // el mapa de PCs se actualiza (el PC pasa a "En uso")
    } catch (error) {
      setErrorValidacion(error.message);
    } finally {
      setTrabajandoId(null);
      volverACargar();
    }
  }

  // Botón "+30 min" de la tabla
  async function extenderTiempo(sesion) {
    setMensajeAlerta('');
    setErrorValidacion('');
    setTrabajandoId(sesion._id);
    try {
      await extenderSesion(sesion._id, 30);
      setMensajeAlerta(`Se agregaron 30 minutos a la sesión de ${nombreDe(sesion.cliente, 'el cliente')}.`);
      volverACargar();
    } catch (error) {
      setErrorValidacion(error.message);
    } finally {
      setTrabajandoId(null);
    }
  }

  // Confirmar el pago del recibo: el servidor calcula el monto final y libera el PC
  async function confirmarCobro() {
    setMensajeAlerta('');
    setErrorValidacion('');
    setEnviando(true);
    try {
      const resultado = await finalizarSesion(cobroPendiente._id);
      const sesion = resultado.sesion;

      let estadoPuesto = 'Puesto liberado.';
      if (resultado.estadoComputador === 'Fuera_de_servicio') {
        estadoPuesto = 'El equipo quedó fuera de servicio por una incidencia abierta.';
      }

      const cobro = `${formatearPesos(sesion.monto)} (${formatearDuracion(sesion.duracionMin)})`;
      setMensajeAlerta(`Cobro finalizado: ${cobro} por ${nombreDe(cobroPendiente.cliente, 'el cliente')}. ${estadoPuesto}`);
      setCobroPendiente(null);
      refrescar();
    } catch (error) {
      setErrorValidacion(error.message);
      setCobroPendiente(null);
      refrescar();
    } finally {
      setEnviando(false);
    }
  }

  // Minutos que se muestran en el recibo (estimado; el monto final lo calcula el servidor)
  let minutosCobro = 0;
  if (cobroPendiente) minutosCobro = minutosUsados(cobroPendiente.inicio, ahora);

  return (
    <main className="sesiones-container">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">Gestión de Sesiones y Caja</h2>
          <p className="text-secondary mb-0">Control de puestos activos, cobros y reservas en espera</p>
        </div>
        <Link to="/panel" className="btn btn-outline-secondary btn-sm">&lt;- Volver al Panel</Link>
      </div>

      {mensajeAlerta && (
        <div className="alert alert-success alert-dismissible fade show mb-4">
          {mensajeAlerta}
          <button type="button" className="btn-close" onClick={() => setMensajeAlerta('')}></button>
        </div>
      )}

      {cobroPendiente && (
        <div className="card border-primary mb-4 shadow-sm">
          <div className="card-header bg-primary text-white fw-bold">Recibo de Cierre y Cobro Total</div>
          <div className="card-body">
            <p className="mb-1"><strong>Equipo:</strong> {nombreDe(cobroPendiente.computador, '')}</p>
            <p className="mb-1"><strong>Cliente:</strong> {nombreDe(cobroPendiente.cliente, '')}</p>
            <p className="mb-2"><strong>Tiempo registrado:</strong> {formatearDuracion(minutosCobro)}</p>
            <h4 className="text-success fw-bold mb-1">
              Total a pagar: {formatearPesos(montoEstimado(cobroPendiente.precioPorHora, minutosCobro))}
            </h4>
            <p className="small text-muted mb-3">El monto final se calcula en el servidor al confirmar.</p>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-success fw-bold" disabled={enviando} onClick={confirmarCobro}>
                {enviando ? 'Cerrando...' : 'Confirmar Pago y Liberar Equipo'}
              </button>
              <button type="button" className="btn btn-outline-secondary" onClick={() => setCobroPendiente(null)}>Volver</button>
            </div>
          </div>
        </div>
      )}

      <div className="tarjeta-sesion">
        <div className="tarjeta-sesion-header">Iniciar Nueva Sesión</div>
        <div className="p-3">
          {errorValidacion && <div className="alert alert-danger py-2 px-3 small fw-semibold mb-3">{errorValidacion}</div>}
          <form onSubmit={registrarSesion}>
            <div className="row g-3 align-items-end">
              <div className="col-12 col-md-4">
                <label htmlFor="sesion-puesto-disponible" className="form-label small fw-bold mb-1">Puesto disponible:</label>
                <select id="sesion-puesto-disponible" className="form-select form-select-sm" value={computadorId} onChange={(e) => setComputadorId(e.target.value)}>
                  <option value="">Selecciona un puesto ({pcsParaSesion.length} disponibles)</option>
                  {pcsParaSesion.map((pc) => (
                    <option key={pc._id} value={pc._id}>
                      {pc.nombre}{pc.estado === 'Reservado' ? ' - reservado ahora' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-md-4">
                <label htmlFor="sesion-cliente" className="form-label small fw-bold mb-1">Cliente:</label>
                <select id="sesion-cliente" className="form-select form-select-sm" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
                  <option value="">Selecciona un cliente</option>
                  {clientes.map((c) => (
                    <option key={c._id} value={c._id}>{c.nombre}</option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-2">
                <label htmlFor="sesion-tiempo-previsto" className="form-label small fw-bold mb-1">Tiempo previsto:</label>
                <select id="sesion-tiempo-previsto" className="form-select form-select-sm" value={minutos} onChange={(e) => setMinutos(e.target.value)}>
                  {OPCIONES_MINUTOS.map((m) => (
                    <option key={m} value={m}>{formatearDuracion(m)}</option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-2 d-grid">
                <button type="submit" className="btn btn-primary btn-sm fw-bold" disabled={enviando}>
                  {enviando ? 'Iniciando...' : 'Iniciar Turno'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Listas: carga, error o las dos tablas */}
      {cargandoListas && <p className="text-muted" role="status">Cargando sesiones y reservas...</p>}

      {!cargandoListas && errorListas && (
        <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
          <span className="me-auto">{errorListas}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={() => {
              setCargandoListas(true);
              volverACargar();
            }}
          >
            Reintentar
          </button>
        </div>
      )}

      {!cargandoListas && !errorListas && (
        <>
          <TablaSesiones
            sesiones={sesiones}
            ahora={ahora}
            onExtender={extenderTiempo}
            onCobrar={setCobroPendiente}
            trabajandoId={trabajandoId}
          />

          <TablaReservasEspera reservas={proximasReservas} onConfirmar={confirmarReserva} trabajandoId={trabajandoId} />
        </>
      )}
    </main>
  );
}

export default Sesiones;
