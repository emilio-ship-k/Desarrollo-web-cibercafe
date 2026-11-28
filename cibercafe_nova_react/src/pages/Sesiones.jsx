import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TablaSesiones from '../components/TablaSesiones';
import TablaReservasEspera from '../components/TablaReservasEspera';
import { obtenerClientes, obtenerReservas } from '../servicios/reservas';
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

function Sesiones({ listaPcs = [], recargar }) {
  const [sesiones, setSesiones] = useState([]);
  const [proximasReservas, setProximasReservas] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [recarga, setRecarga] = useState(0);
  const [ahora, setAhora] = useState(() => Date.now());

  const [computadorId, setComputadorId] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [minutos, setMinutos] = useState(60);
  const [errorValidacion, setErrorValidacion] = useState('');
  const [mensajeAlerta, setMensajeAlerta] = useState('');
  const [cobroPendiente, setCobroPendiente] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [trabajandoId, setTrabajandoId] = useState(null);
  const [cargandoListas, setCargandoListas] = useState(true);
  const [errorListas, setErrorListas] = useState('');

  const pcsParaSesion = listaPcs.filter((pc) => pc.estado === 'Disponible' || pc.estado === 'Reservado');

  useEffect(() => {
    const intervalo = setInterval(() => setAhora(Date.now()), 30000);
    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    let activo = true;
    obtenerClientes()
      .then((datos) => activo && setClientes(datos))
      .catch((error) => activo && setErrorValidacion(error.message));
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    let activo = true;
    Promise.all([
      obtenerSesiones({ estado: 'activa' }),
      obtenerReservas({ estado: 'confirmada', desde: new Date().toISOString(), orden: 'asc' }),
    ])
      .then(([activas, datos]) => {
        if (!activo) return;
        setSesiones(activas);
        setErrorListas('');
        setProximasReservas(
          datos.slice(0, 10).map((r) => ({
            id: r._id,
            puesto: r.computador?.nombre ?? 'PC eliminado',
            cliente: r.cliente?.nombre ?? '-',
            horario: `${new Date(r.inicio).toLocaleDateString('es-CL')} ${new Date(r.inicio).toLocaleTimeString('es-CL', HORA)} - ${new Date(r.fin).toLocaleTimeString('es-CL', HORA)} hrs`,
            estado: 'Confirmada',
          }))
        );
      })
      .catch((error) => activo && setErrorListas(error.message))
      .finally(() => activo && setCargandoListas(false));
    return () => {
      activo = false;
    };
  }, [recarga]);

  const refrescar = () => {
    setRecarga((n) => n + 1);
    recargar?.();
  };

  const registrarSesion = async (e) => {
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
      setMensajeAlerta(`Sesión iniciada con éxito para ${cliente?.nombre ?? 'el cliente'} en ${pc?.nombre ?? 'el puesto'}.`);
      setComputadorId('');
      setClienteId('');
      setMinutos(60);
      refrescar();
    } catch (error) {
      setErrorValidacion(error.message);
      refrescar();
    } finally {
      setEnviando(false);
    }
  };

  const extenderTiempo = async (sesion) => {
    setMensajeAlerta('');
    setErrorValidacion('');
    setTrabajandoId(sesion._id);
    try {
      await extenderSesion(sesion._id, 30);
      setMensajeAlerta(`Se agregaron 30 minutos a la sesión de ${sesion.cliente?.nombre ?? 'el cliente'}.`);
      setRecarga((n) => n + 1);
    } catch (error) {
      setErrorValidacion(error.message);
    } finally {
      setTrabajandoId(null);
    }
  };

  const confirmarCobro = async () => {
    setMensajeAlerta('');
    setErrorValidacion('');
    setEnviando(true);
    try {
      const { sesion, estadoComputador } = await finalizarSesion(cobroPendiente._id);
      setMensajeAlerta(
        `Cobro finalizado: ${formatearPesos(sesion.monto)} (${formatearDuracion(sesion.duracionMin)}) por ${cobroPendiente.cliente?.nombre ?? 'el cliente'}. ${
          estadoComputador === 'Fuera_de_servicio'
            ? 'El equipo quedó fuera de servicio por una incidencia abierta.'
            : 'Puesto liberado.'
        }`
      );
      setCobroPendiente(null);
      refrescar();
    } catch (error) {
      setErrorValidacion(error.message);
      setCobroPendiente(null);
      refrescar();
    } finally {
      setEnviando(false);
    }
  };

  const minutosCobro = cobroPendiente ? minutosUsados(cobroPendiente.inicio, ahora) : 0;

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
            <p className="mb-1"><strong>Equipo:</strong> {cobroPendiente.computador?.nombre}</p>
            <p className="mb-1"><strong>Cliente:</strong> {cobroPendiente.cliente?.nombre}</p>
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

      {cargandoListas ? (
        <p className="text-muted" role="status">Cargando sesiones y reservas...</p>
      ) : errorListas ? (
        <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
          <span className="me-auto">{errorListas}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={() => {
              setCargandoListas(true);
              setRecarga((n) => n + 1);
            }}
          >
            Reintentar
          </button>
        </div>
      ) : (
        <>
          <TablaSesiones
            sesiones={sesiones}
            ahora={ahora}
            onExtender={extenderTiempo}
            onCobrar={setCobroPendiente}
            trabajandoId={trabajandoId}
          />

          <TablaReservasEspera reservas={proximasReservas} />
        </>
      )}
    </main>
  );
}

export default Sesiones;