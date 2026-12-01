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

function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

// Texto de la reserva más próxima
function textoReserva(reserva) {
  if (!reserva) return 'Sin reservas programadas';
  const inicio = new Date(reserva.inicio);
  const fin = new Date(reserva.fin);
  const dia = inicio.toLocaleDateString('es-CL');
  const desde = inicio.toLocaleTimeString('es-CL', HORA);
  const hasta = fin.toLocaleTimeString('es-CL', HORA);
  return `${nombreDe(reserva.cliente, 'Cliente')} - ${dia} ${desde} a ${hasta}`;
}

// Texto de la sesión en curso
function textoSesion(sesion) {
  if (!sesion) return 'Sin sesión activa';
  const inicio = new Date(sesion.inicio).toLocaleTimeString('es-CL', HORA);
  const fin = new Date(sesion.finPrevisto).toLocaleTimeString('es-CL', HORA);
  return `${nombreDe(sesion.cliente, 'Cliente')} - desde ${inicio}, previsto hasta ${fin}`;
}

// Clase del recuadro de estado según el estado del PC (define su color)
function claseEstado(estado) {
  if (estado === 'Disponible') return 'estado-badge disponible-det';
  if (estado === 'En_uso') return 'estado-badge uso';
  if (estado === 'Reservado') return 'estado-badge reservado-det';
  return 'estado-badge fuera-servicio-det';
}

// Ficha de un PC (operador y administrador): datos, sesión actual, reserva próxima e incidencias.
function Detalles({ equipo, recargar }) {
  // Datos que se piden al servidor (sesión, reserva e incidencias del PC)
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

  let equipoId = null;
  if (equipo) equipoId = equipo._id;

  useEffect(() => {
    if (!equipoId) return;
    Promise.all([obtenerFichaComputador(equipoId), obtenerSesiones({ estado: 'activa', computador: equipoId })])
      .then(([datos, sesionesActivas]) => {
        let sesionActiva = null;
        if (sesionesActivas.length > 0) sesionActiva = sesionesActivas[0];
        setFicha({ id: equipoId, ...datos, sesionActiva });
        setErrorFicha('');
      })
      .catch((error) => setErrorFicha(error.message));
  }, [equipoId, recargaFicha]);

  if (!equipo) {
    return (
      <main className="detalles-main container">
        <p>No se encontró información del equipo seleccionado.</p>
        <Link to="/salas" className="volver">&lt;- Volver a Salas y Puestos</Link>
      </main>
    );
  }

  let fichaActual = null;
  if (ficha && ficha.id === equipoId) fichaActual = ficha;

  let abiertas = [];
  if (fichaActual && fichaActual.incidenciasAbiertas) abiertas = fichaActual.incidenciasAbiertas;

  function refrescar() {
    setRecargaFicha(recargaFicha + 1);
    if (recargar) recargar();
  }

  async function manejarReporte(e) {
    e.preventDefault();
    setMensajeExito('');

    if (descripcion.trim().length < 8) {
      setErrorTexto('La descripción del problema debe tener al menos 8 caracteres.');
      return;
    }

    setEnviando(true);
    setErrorTexto('');
    try {
      const resultado = await reportarIncidencia({
        computador: equipoId,
        descripcion: armarDescripcion(tipo, prioridad, descripcion),
      });

      if (resultado.estadoComputador === 'En_uso') {
        setMensajeExito(`Incidencia reportada en ${equipo.id}. Está en uso: quedará fuera de servicio al cerrar la sesión.`);
      } else {
        setMensajeExito(`Incidencia reportada en ${equipo.id}. El equipo se marcó como Fuera de servicio.`);
      }
      setDescripcion('');
      setMostrarFormulario(false);
      refrescar();
    } catch (error) {
      setErrorTexto(error.message);
    } finally {
      setEnviando(false);
    }
  }

  async function manejarResolucion(incidencia) {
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
  }

  let mensajeError = errorFicha;
  if (errorTexto) mensajeError = errorTexto;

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
          <p className={claseEstado(equipo.estado)}>{equipo.estado.replace('_', ' ').toUpperCase()}</p>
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

        {mensajeError && <div className="alert alert-danger py-2 px-3 small fw-bold mb-3">{mensajeError}</div>}

        <section className="alerta-detalle">
          <h5 className="fw-bold mb-2">Incidencias del equipo</h5>

          {abiertas.length === 0 && <p className="small text-muted mb-3">No hay incidencias abiertas en este equipo.</p>}

          {abiertas.length > 0 && (
            <ul className="list-unstyled mb-3">
              {abiertas.map((inc) => {
                const partes = separarDescripcion(inc.descripcion);
                return (
                  <li key={inc._id} className="border rounded p-2 mb-2 bg-white">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div className="fw-semibold">{partes.texto}</div>
                        <div className="small text-muted">
                          {partes.tipo} - {partes.prioridad} - {new Date(inc.createdAt).toLocaleString('es-CL', FECHA)}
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

          {mostrarFormulario && (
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
          )}

          {!mostrarFormulario && (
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