import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { obtenerComputadores } from '../servicios/puestos';
import { obtenerReservas } from '../servicios/reservas';
import { obtenerSesiones, formatearDuracion, minutosUsados } from '../servicios/sesiones';
import { obtenerIncidencias, separarDescripcion } from '../servicios/incidencias';
import '../css/Panel.css';

const HORA = { hour: '2-digit', minute: '2-digit', hour12: false };

function Panel({ setPcActual }) {
  const [pcs, setPcs] = useState([]);
  const [sesionesActivas, setSesionesActivas] = useState([]);
  const [proximasReservas, setProximasReservas] = useState([]);
  const [incidencias, setIncidencias] = useState([]);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [listo, setListo] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    const intervalo = setInterval(() => {
      setAhora(Date.now());
      setRecarga((n) => n + 1);
    }, 30000);
    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    let activo = true;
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
        if (!activo) return;
        setPcs(computadores);
        setSesionesActivas(sesiones);
        setProximasReservas(reservas);
        setIncidencias(abiertas);
        setError('');
        setListo(true);
      })
      .catch((err) => activo && setError(err.message))
      .finally(() => activo && setCargando(false));

    return () => {
      activo = false;
    };
  }, [recarga]);

  const pcPorId = Object.fromEntries(pcs.map((pc) => [pc._id, pc]));

  const resumen = {
    disponibles: pcs.filter((pc) => pc.estado === 'Disponible').length,
    enUso: sesionesActivas.length,
    reservas: proximasReservas.length,
    fueraServicio: pcs.filter((pc) => pc.estado === 'Fuera_de_servicio').length,
  };

  const seleccionarEquipo = (computadorId) => {
    const pc = pcPorId[computadorId];
    if (pc && setPcActual) {
      setPcActual({ id: pc.id, sala: pc.sala });
    }
  };

  const textoSala = (computadorId) => {
    const pc = pcPorId[computadorId];
    return pc ? ` (${pc.sala})` : '';
  };

  return (
    <main className="panel-main">
      <h3 className="subtitulo-panel">Disponibilidad general</h3>

      {error && (
        <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
          <span className="me-auto">
            {listo ? `No se pudo actualizar el panel : ${error}` : error}
          </span>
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
      )}
      {cargando && !listo && !error && <p role="status">Cargando panel...</p>}

      {listo && (
      <>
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
                  {sesionesActivas.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center text-muted">No hay sesiones en curso.</td>
                    </tr>
                  ) : (
                    sesionesActivas.map((sesion) => (
                      <tr key={sesion._id}>
                        <td>
                          <Link
                            to="/detalles"
                            className="link-puesto"
                            onClick={() => seleccionarEquipo(sesion.computador?._id)}
                          >
                            <strong>{sesion.computador?.nombre ?? 'PC eliminado'}</strong>
                          </Link>
                          {textoSala(sesion.computador?._id)}
                        </td>
                        <td>{sesion.cliente?.nombre ?? '-'}</td>
                        <td>{new Date(sesion.inicio).toLocaleTimeString('es-CL', HORA)}</td>
                        <td>{formatearDuracion(minutosUsados(sesion.inicio, ahora))}</td>
                        <td>
                          <span className="badge-nova activa">En uso</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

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
                  {proximasReservas.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="text-center text-muted">No hay reservas pendientes para hoy.</td>
                    </tr>
                  ) : (
                    proximasReservas.map((reserva) => {
                      const inicio = new Date(reserva.inicio);
                      const fin = new Date(reserva.fin);
                      return (
                        <tr key={reserva._id}>
                          <td>
                            {inicio.toLocaleTimeString('es-CL', HORA)} - {fin.toLocaleTimeString('es-CL', HORA)}
                          </td>
                          <td>
                            <strong>{reserva.computador?.nombre ?? 'PC eliminado'}</strong>
                            {textoSala(reserva.computador?._id)}
                          </td>
                          <td>{reserva.cliente?.nombre ?? '-'}</td>
                          <td>
                            <span className="badge-nova modalidad">
                              {formatearDuracion(Math.round((fin - inicio) / 60000))}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="panel">
          <div className="d-flex justify-content-between align-items-center mb-2 border-bottom pb-2">
            <h3 className="border-0 mb-0 p-0">Incidencias Abiertas</h3>
            <Link to="/incidencias" className="btn btn-sm btn-outline-secondary py-0">Reportar -&gt;</Link>
          </div>
          <ul className="list_incid">
            {incidencias.length === 0 ? (
              <li className="item_incid">
                <p>No hay incidencias abiertas.</p>
              </li>
            ) : (
              incidencias.map((inc) => (
                <li key={inc._id} className="item_incid">
                  <strong>
                    {inc.computador?.nombre ?? 'PC eliminado'}
                    {textoSala(inc.computador?._id)}
                  </strong>
                  <p>{separarDescripcion(inc.descripcion).texto}</p>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
      </>
      )}
    </main>
  );
}

export default Panel;