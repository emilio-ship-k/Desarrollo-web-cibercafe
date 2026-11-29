import { useEffect, useState } from 'react';
import TablaReservas from '../components/TablaReservas';
import { cancelarReserva, obtenerReservas } from '../servicios/reservas';
import { formatearDuracion, formatearPesos, obtenerSesiones } from '../servicios/sesiones';
import '../css/Sesiones.css';

const FECHA_HORA = { dateStyle: 'short', timeStyle: 'short' };

const PESTANAS = [
  { id: 'proximas', texto: 'Próximas reservas' },
  { id: 'historial', texto: 'Historial de reservas' },
  { id: 'sesiones', texto: 'Mis sesiones' },
];
// Vista cliente, gestion de reservas e historial de sesiones
function MiActividad() {
  const [pestana, setPestana] = useState('proximas');
  const [reservas, setReservas] = useState([]);
  const [sesiones, setSesiones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0);

  const [cancelandoId, setCancelandoId] = useState(null);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

// Carga concurrente de reservas y sesiones desde la API
  useEffect(() => {
    let activo = true;
    Promise.all([obtenerReservas({ orden: 'asc' }), obtenerSesiones()])
      .then(([listaReservas, listaSesiones]) => {
        if (!activo) return;
        setReservas(listaReservas);
        setSesiones(listaSesiones);
        setError('');
      })
      .catch((err) => activo && setError(err.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [recarga]);

  
  const proximas = reservas.filter((r) => r.estado === 'confirmada');
  const anteriores = reservas.filter((r) => r.estado !== 'confirmada');
  const cantidades = { proximas: proximas.length, historial: anteriores.length, sesiones: sesiones.length };
 
  // Cancelacion de reserva y recarga de estado
  const cancelar = async (reserva) => {
    setMensaje({ tipo: '', texto: '' });
    setCancelandoId(reserva._id);
    try {
      await cancelarReserva(reserva._id);
      setMensaje({ tipo: 'exito', texto: 'Reserva cancelada correctamente.' });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message });
    } finally {
      setCancelandoId(null);
      setRecarga((n) => n + 1);
    }
  };

  const moverConTeclado = (e, indice) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const siguiente = (indice + (e.key === 'ArrowRight' ? 1 : PESTANAS.length - 1)) % PESTANAS.length;
    setPestana(PESTANAS[siguiente].id);
    document.getElementById(`pestana-${PESTANAS[siguiente].id}`)?.focus();
  };

  return (
    <main className="sesiones-container">
      <div className="mb-4">
        <h2 className="fw-bold mb-1">Mi Actividad</h2>
        <p className="text-secondary mb-0">Tus reservas y las sesiones que has usado en el local</p>
      </div>

      {mensaje.texto && (
        <div
          className={`alert ${mensaje.tipo === 'exito' ? 'alert-success' : 'alert-danger'} alert-dismissible fade show`}
          role={mensaje.tipo === 'exito' ? 'status' : 'alert'}
        >
          {mensaje.texto}
          <button type="button" className="btn-close" aria-label="Cerrar mensaje" onClick={() => setMensaje({ tipo: '', texto: '' })}></button>
        </div>
      )}

      <div className="nav nav-tabs mb-3 flex-nowrap overflow-auto" role="tablist" aria-label="Secciones de mi actividad">
        {PESTANAS.map((p, i) => (
          <button
            key={p.id}
            id={`pestana-${p.id}`}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            aria-controls={`panel-${p.id}`}
            tabIndex={pestana === p.id ? 0 : -1}
            className={`nav-link text-nowrap ${pestana === p.id ? 'active fw-bold' : ''}`}
            onClick={() => setPestana(p.id)}
            onKeyDown={(e) => moverConTeclado(e, i)}
          >
            {p.texto}
            {!cargando && !error && <span className="badge bg-secondary ms-2">{cantidades[p.id]}</span>}
          </button>
        ))}
      </div>

      <div id={`panel-${pestana}`} role="tabpanel" aria-labelledby={`pestana-${pestana}`}>
        {cargando ? (
          <p className="text-muted" role="status">Cargando tu actividad...</p>
        ) : error ? (
          <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
            <span className="me-auto">No se pudo cargar tu actividad: {error}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-danger"
              onClick={() => {
                setCargando(true);
                setRecarga((n) => n + 1);
              }}
            >
              Reintentar
            </button>
          </div>
        ) : pestana === 'proximas' ? (
          <TablaReservas
            reservas={proximas}
            esPersonal={false}
            onCancelar={cancelar}
            cancelandoId={cancelandoId}
            titulo="Próximas reservas"
            mensajeVacio="No tienes reservas próximas. Puedes reservar un puesto desde Salas y Puestos."
          />
        ) : pestana === 'historial' ? (
          <TablaReservas
            reservas={anteriores}
            esPersonal={false}
            onCancelar={cancelar}
            cancelandoId={cancelandoId}
            titulo="Historial de reservas"
            mensajeVacio="Aún no tienes reservas anteriores."
          />
        ) : (
          <div className="tarjeta-sesion">
            <div className="tarjeta-sesion-header">Mis sesiones ({sesiones.length})</div>
            <div className="table-responsive">
              <table className="tabla-base">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Puesto</th>
                    <th>Duración</th>
                    <th>Monto</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {sesiones.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center py-4 text-muted">
                        Aún no tienes sesiones registradas.
                      </td>
                    </tr>
                  ) : (
                    sesiones.map((s) => (
                      <tr key={s._id}>
                        <td data-label="Fecha">{new Date(s.inicio).toLocaleString('es-CL', FECHA_HORA)}</td>
                        <td data-label="Puesto" className="fw-bold">{s.computador?.nombre ?? s.computador?.codigo ?? '-'}</td>
                        <td data-label="Duración">{s.estado === 'finalizada' ? formatearDuracion(s.duracionMin) : 'En curso'}</td>
                        <td data-label="Monto">{s.estado === 'finalizada' ? formatearPesos(s.monto) : '-'}</td>
                        <td data-label="Estado">
                          <span className={s.estado === 'finalizada' ? 'badge bg-secondary' : 'badge bg-primary'}>
                            {s.estado === 'finalizada' ? 'Finalizada' : 'En curso'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default MiActividad;