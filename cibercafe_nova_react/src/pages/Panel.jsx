import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { obtenerComputadores } from '../servicios/puestos';
import { obtenerReservas } from '../servicios/reservas';
import { obtenerSesiones, formatearDuracion, minutosUsados } from '../servicios/sesiones';
import { obtenerIncidencias, separarDescripcion } from '../servicios/incidencias';
import '../css/Panel.css';

const HORA = { hour: '2-digit', minute: '2-digit', hour12: false };

// Devuelve el nombre de un objeto (cliente, PC...) o un texto por defecto si no existe
function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

// Devuelve el _id de un PC, o null si no viene (PC eliminado)
function idDe(computador) {
  if (computador) return computador._id;
  return null;
}

// Panel operativo (operador y administrador): resumen del local, sesiones en curso,
// reservas de hoy e incidencias abiertas. Se actualiza solo cada 30 segundos.
function Panel({ setPcActual }) {
  const [pcs, setPcs] = useState([]);
  const [sesionesActivas, setSesionesActivas] = useState([]);
  const [proximasReservas, setProximasReservas] = useState([]);
  const [incidencias, setIncidencias] = useState([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  // true cuando los datos llegaron al menos una vez: así un error no se muestra como "0 disponibles"
  const [listo, setListo] = useState(false);
  // () => Date.now() hace que la hora se tome una sola vez, al abrir la página
  const [ahora, setAhora] = useState(() => Date.now());
  const [recarga, setRecarga] = useState(0); // al sumarle 1 se vuelven a pedir los datos

  // Cada 30 segundos se actualiza la hora y se vuelven a pedir los datos.
  // Se usa setRecarga((n) => n + 1) porque el intervalo se crea una sola vez
  // y siempre debe sumar al valor más reciente.
  useEffect(() => {
    const intervalo = setInterval(() => {
      setAhora(Date.now());
      setRecarga((n) => n + 1);
    }, 30000);
    return () => clearInterval(intervalo);
  }, []);

  // Pide las cuatro listas a la vez (Promise.all espera a que lleguen todas)
  useEffect(() => {
    const finDelDia = new Date();
    finDelDia.setHours(23, 59, 59, 999);

    Promise.all([
      obtenerComputadores(),
      obtenerSesiones({ estado: 'activa' }),
      obtenerReservas({
        estado: 'confirmada',
        desde: new Date().toISOString(),
        hasta: finDelDia.toISOString(),
        orden: 'asc',
      }),
      obtenerIncidencias({ estado: 'abierta' }),
    ])
      .then(([computadores, sesiones, reservas, abiertas]) => {
        setPcs(computadores);
        setSesionesActivas(sesiones);
        // Las reservas en que el cliente ya llegó se ven arriba, en las sesiones en curso
        setProximasReservas(reservas.filter((r) => !r.enUso));
        setIncidencias(abiertas);
        setError('');
        setListo(true);
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [recarga]);

  function volverACargar() {
    setCargando(true);
    setRecarga(recarga + 1);
  }

  // Busca un PC de la lista por su _id
  function buscarPc(computadorId) {
    return pcs.find((pc) => pc._id === computadorId);
  }

  // Números de las cuatro tarjetas de arriba
  const resumen = {
    disponibles: pcs.filter((pc) => pc.estado === 'Disponible').length,
    enUso: sesionesActivas.length,
    reservas: proximasReservas.length,
    fueraServicio: pcs.filter((pc) => pc.estado === 'Fuera_de_servicio').length,
  };

  // Guarda qué PC se eligió, para que la página Detalles muestre su ficha
  function seleccionarEquipo(computadorId) {
    const pc = buscarPc(computadorId);
    if (pc && setPcActual) {
      setPcActual({ id: pc.id, sala: pc.sala });
    }
  }

  // Texto " (Sala general)" que se agrega al lado del nombre del PC
  function textoSala(computadorId) {
    const pc = buscarPc(computadorId);
    if (pc) return ` (${pc.sala})`;
    return '';
  }

  // Si ya había datos, el error solo avisa que no se pudo actualizar
  let mensajeError = error;
  if (listo) mensajeError = `No se pudo actualizar el panel (se muestran los últimos datos): ${error}`;

  return (
    <main className="panel-main">
      <h3 className="subtitulo-panel">Disponibilidad general</h3>

      {error && (
        <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
          <span className="me-auto">{mensajeError}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={volverACargar}>
            Reintentar
          </button>
        </div>
      )}
      {cargando && !listo && !error && <p role="status">Cargando panel...</p>}

      {listo && (
        <>
          {/* Tarjetas de resumen (cada una lleva a su página) */}
          <section id="flexbox_resumen">
            <Link to="/salas" className="link-resum" title="Ir a Salas y Puestos">
              <article className="resum">
                <h4>Disponible</h4>
                <p className="verde">{resumen.disponibles}</p>
              </article>
            </Link>

            <Link to="/sesiones" className="link-resum" title="Ir a Gestión de Sesiones">
              <article className="resum">
                <h4>Sesiones de uso</h4>
                <p className="rojo">{resumen.enUso}</p>
              </article>
            </Link>

            <Link to="/reservas" className="link-resum" title="Ir a Reserva de Puestos">
              <article className="resum">
                <h4>Reserva Próxima</h4>
                <p className="tomate">{resumen.reservas}</p>
              </article>
            </Link>

            <Link to="/incidencias" className="link-resum" title="Ir a Registro de Incidencias">
              <article className="resum">
                <h4>Fuera de servicio</h4>
                <p className="gris">{resumen.fueraServicio}</p>
              </article>
            </Link>
          </section>

          <div className="centro">
            <div>
              {/* Sesiones en curso */}
              <section className="panel">
                <div className="d-flex justify-content-between align-items-center mb-2 border-bottom pb-2">
                  <h3 className="border-0 mb-0 p-0">Disponibilidad general (En curso)</h3>
                  <Link to="/sesiones" className="btn btn-sm btn-outline-secondary py-0">Ver sesiones -&gt;</Link>
                </div>
                <div className="tabla-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Puesto</th>
                        <th>Cliente</th>
                        <th>Inicio</th>
                        <th>Tiempo Usado</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sesionesActivas.length === 0 && (
                        <tr>
                          <td colSpan="5" className="text-center text-muted">No hay sesiones en curso.</td>
                        </tr>
                      )}
                      {sesionesActivas.map((sesion) => (
                        <tr key={sesion._id}>
                          <td data-label="Puesto">
                            <Link
                              to="/detalles"
                              className="link-puesto"
                              onClick={() => seleccionarEquipo(idDe(sesion.computador))}
                            >
                              <strong>{nombreDe(sesion.computador, 'PC eliminado')}</strong>
                            </Link>
                            {textoSala(idDe(sesion.computador))}
                          </td>
                          <td data-label="Cliente">{nombreDe(sesion.cliente, '-')}</td>
                          <td data-label="Inicio">{new Date(sesion.inicio).toLocaleTimeString('es-CL', HORA)}</td>
                          <td data-label="Tiempo usado">{formatearDuracion(minutosUsados(sesion.inicio, ahora))}</td>
                          <td data-label="Estado">
                            <span className="badge-nova activa">En uso</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Reservas que quedan para hoy */}
              <section className="panel">
                <div className="d-flex justify-content-between align-items-center mb-2 border-bottom pb-2">
                  <h3 className="border-0 mb-0 p-0">Próximas Reservas de la Jornada</h3>
                  <Link to="/reservas" className="btn btn-sm btn-outline-secondary py-0">Ver reservas -&gt;</Link>
                </div>
                <div className="tabla-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Horario</th>
                        <th>Puesto Asignado</th>
                        <th>Cliente</th>
                        <th>Duración</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proximasReservas.length === 0 && (
                        <tr>
                          <td colSpan="4" className="text-center text-muted">No hay reservas pendientes para hoy.</td>
                        </tr>
                      )}
                      {proximasReservas.map((reserva) => {
                        const inicio = new Date(reserva.inicio);
                        const fin = new Date(reserva.fin);
                        const minutosReserva = Math.round((fin - inicio) / 60000);
                        return (
                          <tr key={reserva._id}>
                            <td data-label="Horario">
                              {inicio.toLocaleTimeString('es-CL', HORA)} - {fin.toLocaleTimeString('es-CL', HORA)}
                            </td>
                            <td data-label="Puesto">
                              <strong>{nombreDe(reserva.computador, 'PC eliminado')}</strong>
                              {textoSala(idDe(reserva.computador))}
                            </td>
                            <td data-label="Cliente">{nombreDe(reserva.cliente, '-')}</td>
                            <td data-label="Duración">
                              <span className="badge-nova modalidad">{formatearDuracion(minutosReserva)}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            {/* Incidencias abiertas */}
            <section className="panel">
              <div className="d-flex justify-content-between align-items-center mb-2 border-bottom pb-2">
                <h3 className="border-0 mb-0 p-0">Incidencias Abiertas</h3>
                <Link to="/incidencias" className="btn btn-sm btn-outline-secondary py-0">Reportar -&gt;</Link>
              </div>
              <ul className="list_incid">
                {incidencias.length === 0 && (
                  <li className="item_incid">
                    <p>No hay incidencias abiertas.</p>
                  </li>
                )}
                {incidencias.map((inc) => (
                  <li key={inc._id} className="item_incid">
                    <strong>
                      {nombreDe(inc.computador, 'PC eliminado')}
                      {textoSala(idDe(inc.computador))}
                    </strong>
                    <p>{separarDescripcion(inc.descripcion).texto}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </main>
  );
}

export default Panel;
