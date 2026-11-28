import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  armarDescripcion,
  obtenerFichaComputador,
  reportarIncidencia,
  resolverIncidencia,
  separarDescripcion,
} from '../servicios/incidencias';
import { obtenerSesiones } from '../servicios/sesiones';
import '../css/Detalles.css';

const FECHA = { dateStyle: 'short', timeStyle: 'short' };
const HORA = { hour: '2-digit', minute: '2-digit', hour12: false };

function textoReserva(reserva) {
  if (!reserva) return 'Sin reservas programadas';
  const inicio = new Date(reserva.inicio);
  const fin = new Date(reserva.fin);
  return `${reserva.cliente?.nombre ?? 'Cliente'} - ${inicio.toLocaleDateString('es-CL')} ${inicio.toLocaleTimeString('es-CL', HORA)} a ${fin.toLocaleTimeString('es-CL', HORA)}`;
}

function textoSesion(sesion) {
  if (!sesion) return 'Sin sesión activa';
  const inicio = new Date(sesion.inicio).toLocaleTimeString('es-CL', HORA);
  const fin = new Date(sesion.finPrevisto).toLocaleTimeString('es-CL', HORA);
  return `${sesion.cliente?.nombre ?? 'Cliente'} - desde ${inicio}, previsto hasta ${fin}`;
}

function Detalles({ equipo, recargar }) {
  const [ficha, setFicha] = useState(null);
  const [recargaFicha, setRecargaFicha] = useState(0);
  const [errorFicha, setErrorFicha] = useState('');

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [tipo, setTipo] = useState('Hardware');
  const [prioridad, setPrioridad] = useState('Media');
  const [descripcion, setDescripcion] = useState('');
  const [resolviendoId, setResolviendoId] = useState(null);
  const [resolucion, setResolucion] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorTexto, setErrorTexto] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  const equipoId = equipo?._id;

  useEffect(() => {
    if (!equipoId) return;
    let activo = true;
    Promise.all([obtenerFichaComputador(equipoId), obtenerSesiones({ estado: 'activa', computador: equipoId })])
      .then(([datos, sesionesActivas]) => {
        if (!activo) return;
        setFicha({ id: equipoId, ...datos, sesionActiva: sesionesActivas[0] ?? null });
        setErrorFicha('');
      })
      .catch((error) => activo && setErrorFicha(error.message));
    return () => {
      activo = false;
    };
  }, [equipoId, recargaFicha]);

  if (!equipo) {
    return (
      <main className="detalles-main container">
        <p>No se encontró información del equipo seleccionado.</p>
        <Link to="/salas" className="volver">&lt;- Volver a Salas y Puestos</Link>
      </main>
    );
  }

  const fichaActual = ficha?.id === equipoId ? ficha : null;
  const abiertas = fichaActual?.incidenciasAbiertas ?? [];

  const obtenerColorBadge = () => {
    if (equipo.estado === 'Disponible') return 'estado-badge disponible-det';
    if (equipo.estado === 'En_uso') return 'estado-badge uso';
    if (equipo.estado === 'Reservado') return 'estado-badge reservado-det';
    return 'estado-badge fuera-servicio-det';
  };

  const refrescar = () => {
    setRecargaFicha((n) => n + 1);
    recargar?.();
  };

  const manejarReporte = async (e) => {
    e.preventDefault();
    setMensajeExito('');

    if (descripcion.trim().length < 8) {
      setErrorTexto('La descripción del problema debe tener al menos 8 caracteres.');
      return;
    }

    setEnviando(true);
    setErrorTexto('');
    try {
      const { estadoComputador } = await reportarIncidencia({
        computador: equipoId,
        descripcion: armarDescripcion(tipo, prioridad, descripcion),
      });
      setMensajeExito(
        estadoComputador === 'En_uso'
          ? `Incidencia reportada en ${equipo.id}. Está en uso: quedará fuera de servicio al cerrar la sesión.`
          : `Incidencia reportada en ${equipo.id}. El equipo se marcó como Fuera de servicio.`
      );
      setDescripcion('');
      setMostrarFormulario(false);
      refrescar();
    } catch (error) {
      setErrorTexto(error.message);
    } finally {
      setEnviando(false);
    }
  };

  const manejarResolucion = async (incidencia) => {
    setMensajeExito('');
    setEnviando(true);
    setErrorTexto('');
    try {
      await resolverIncidencia(incidencia._id, resolucion.trim());
      setMensajeExito(`Incidencia de ${equipo.id} resuelta.`);
      setResolviendoId(null);
      setResolucion('');
      refrescar();
    } catch (error) {
      setErrorTexto(error.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="detalles-main container">
      <Link to="/salas" className="volver">
        &lt;- Volver a Salas y Puestos
      </Link>

      <article className="panel-detalle shadow-sm">
        <header className="detalle-header">
          <div>
            <h1>{equipo.nombre}</h1>
            <span className="badge bg-light text-dark border mt-1">{equipo.sala}</span>
          </div>
          <p className={obtenerColorBadge()}>{equipo.estado.replace('_', ' ').toUpperCase()}</p>
        </header>

        <dl className="lista-especificaciones mb-4">
          <dt>Hardware</dt>
          <dd>{equipo.hardware}</dd>

          <dt>Sesión Actual</dt>
          <dd className="text-muted">{fichaActual ? textoSesion(fichaActual.sesionActiva) : 'Cargando...'}</dd>

          <dt>Reserva Próxima</dt>
          <dd>{fichaActual ? textoReserva(fichaActual.reservaProxima) : 'Cargando...'}</dd>

          <dt>Tarifa Aplicada</dt>
          <dd className="fw-semibold text-primary">{equipo.tarifa}</dd>

          <dt>Motivo / Registro</dt>
          <dd className="fw-semibold text-dark">{equipo.motivo}</dd>
        </dl>

        {mensajeExito && (
          <div className="alert alert-success py-2 px-3 small fw-bold mb-3">{mensajeExito}</div>
        )}

        {(errorTexto || errorFicha) && (
          <div className="alert alert-danger py-2 px-3 small fw-bold mb-3">{errorTexto || errorFicha}</div>
        )}

        <section className="alerta-detalle">
          <h5 className="fw-bold mb-2">Incidencias del equipo</h5>

          {abiertas.length === 0 ? (
            <p className="small text-muted mb-3">No hay incidencias abiertas en este equipo.</p>
          ) : (
            <ul className="list-unstyled mb-3">
              {abiertas.map((inc) => {
                const { tipo: tipoInc, prioridad: prioridadInc, texto } = separarDescripcion(inc.descripcion);
                return (
                  <li key={inc._id} className="border rounded p-2 mb-2 bg-white">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div className="fw-semibold">{texto}</div>
                        <div className="small text-muted">
                          {tipoInc} - {prioridadInc} - {new Date(inc.createdAt).toLocaleString('es-CL', FECHA)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-success fw-bold"
                        disabled={resolviendoId === inc._id}
                        onClick={() => {
                          setResolviendoId(inc._id);
                          setResolucion('');
                        }}
                      >
                        Reparado
                      </button>
                    </div>

                    {resolviendoId === inc._id && (
                      <div className="d-flex gap-2 mt-2">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          aria-label="Resolución de la incidencia"
                          placeholder="¿Qué se hizo para repararlo?"
                          value={resolucion}
                          onChange={(e) => setResolucion(e.target.value)}
                          autoFocus
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-success fw-bold"
                          disabled={enviando || !resolucion.trim()}
                          onClick={() => manejarResolucion(inc)}
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => setResolviendoId(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {mostrarFormulario ? (
            <form onSubmit={manejarReporte}>
              <div className="row g-2 mb-2">
                <div className="col-6 col-md-4">
                  <label htmlFor="detalle-tipo" className="small fw-bold mb-1 d-block">Tipo:</label>
                  <select id="detalle-tipo"
                    className="form-select form-select-sm"
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value)}
                  >
                    <option value="Hardware">Hardware / Monitor</option>
                    <option value="Periféricos">Periféricos / Audio</option>
                    <option value="Software">Software / Sistema</option>
                    <option value="Red">Conectividad / Red</option>
                  </select>
                </div>
                <div className="col-6 col-md-3">
                  <label htmlFor="detalle-prioridad" className="small fw-bold mb-1 d-block">Prioridad:</label>
                  <select id="detalle-prioridad"
                    className="form-select form-select-sm"
                    value={prioridad}
                    onChange={(e) => setPrioridad(e.target.value)}
                  >
                    <option value="Baja">Baja</option>
                    <option value="Media">Media</option>
                    <option value="Alta">Alta</option>
                  </select>
                </div>
                <div className="col-12 col-md-5">
                  <label htmlFor="detalle-detalle-del-fallo" className="small fw-bold mb-1 d-block">Detalle del fallo:</label>
                  <input id="detalle-detalle-del-fallo"
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Ej: Teclado con teclas sin respuesta..."
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                  />
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setMostrarFormulario(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-op peligro" disabled={enviando}>
                  {enviando ? 'Reportando...' : 'Reportar Incidencia'}
                </button>
              </div>
            </form>
          ) : (
            <div className="d-flex justify-content-end">
              <button type="button" className="btn-op peligro" onClick={() => setMostrarFormulario(true)}>
                Reportar Incidencia
              </button>
            </div>
          )}
        </section>
      </article>
    </main>
  );
}

export default Detalles;
