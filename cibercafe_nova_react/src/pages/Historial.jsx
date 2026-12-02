import { useEffect, useState } from 'react';
import { ACCIONES, ENTIDADES, obtenerHistorial, obtenerResumen, rangoAIso, textoAccion } from '../servicios/historial';
import { formatearDuracion, formatearPesos } from '../servicios/sesiones';
import '../css/Sesiones.css';

const LIMITE = 20;
const FECHA_HORA = { dateStyle: 'short', timeStyle: 'short' };
const TIPOS = { general: 'General', gaming: 'Gaming', grupos: 'Grupos' };

// "AAAA-MM-DD" de una fecha, en la hora local del navegador.
// toISOString() siempre usa hora UTC, por eso primero se corre la fecha según la zona horaria.
function aDia(fecha) {
  const d = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 10);
}

// Periodos rápidos para los filtros de fecha
function periodoRapido(tipo) {
  const hoy = new Date();
  if (tipo === 'hoy') return { desde: aDia(hoy), hasta: aDia(hoy) };
  if (tipo === '7dias') {
    const hace7 = new Date(hoy);
    hace7.setDate(hoy.getDate() - 6);
    return { desde: aDia(hace7), hasta: aDia(hoy) };
  }
  // mes actual
  return { desde: aDia(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: aDia(hoy) };
}

// Nombre legible de un tipo de puesto (si no está en la lista, se muestra tal cual)
function textoTipo(tipo) {
  if (TIPOS[tipo]) return TIPOS[tipo];
  return tipo;
}

// "Sesion" se guarda sin tilde en la base de datos; en pantalla se muestra con tilde
function textoEntidad(entidad) {
  if (entidad === 'Sesion') return 'Sesión';
  return entidad;
}

// Tarjeta con un número del resumen
function Dato({ titulo, valor, detalle }) {
  return (
    <div className="col-6 col-lg-3">
      <div className="border rounded-3 p-3 h-100 bg-white">
        <div className="small text-secondary fw-semibold">{titulo}</div>
        <div className="fs-4 fw-bold">{valor}</div>
        {detalle && <div className="small text-secondary">{detalle}</div>}
      </div>
    </div>
  );
}

// Historial y resumen (solo administrador): uso, ingresos simulados e incidencias por periodo,
// y la bitácora de cambios con quién hizo qué y cuándo.
function Historial() {
  // El periodo se aplica al resumen y al historial
  const [periodo, setPeriodo] = useState(() => periodoRapido('mes'));
  const [periodoAplicado, setPeriodoAplicado] = useState(periodo);
  const [errorPeriodo, setErrorPeriodo] = useState('');

  const [resumen, setResumen] = useState(null);
  const [cargandoResumen, setCargandoResumen] = useState(true);
  const [errorResumen, setErrorResumen] = useState('');

  const [entidad, setEntidad] = useState('');
  const [accion, setAccion] = useState('');
  const [pagina, setPagina] = useState(1);
  const [datosHistorial, setDatosHistorial] = useState(null);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [errorHistorial, setErrorHistorial] = useState('');

  const [recarga, setRecarga] = useState(0); // al sumarle 1 se vuelve a pedir todo

  // Resumen: se pide de nuevo cada vez que cambia el periodo aplicado
  useEffect(() => {
    obtenerResumen(rangoAIso(periodoAplicado.desde, periodoAplicado.hasta))
      .then((datos) => {
        setResumen(datos);
        setErrorResumen('');
      })
      .catch((error) => setErrorResumen(error.message))
      .finally(() => setCargandoResumen(false));
  }, [periodoAplicado, recarga]);

  // Historial: se pide de nuevo al cambiar el periodo, un filtro o la página
  useEffect(() => {
    const params = rangoAIso(periodoAplicado.desde, periodoAplicado.hasta);
    params.entidad = entidad;
    params.accion = accion;
    params.pagina = pagina;
    params.limite = LIMITE;

    obtenerHistorial(params)
      .then((datos) => {
        setDatosHistorial(datos);
        setErrorHistorial('');
      })
      .catch((error) => setErrorHistorial(error.message))
      .finally(() => setCargandoHistorial(false));
  }, [periodoAplicado, entidad, accion, pagina, recarga]);

  function aplicarPeriodo(nuevo) {
    if (!nuevo.desde || !nuevo.hasta) {
      setErrorPeriodo('Elige la fecha de inicio y la de término.');
      return;
    }
    if (nuevo.desde > nuevo.hasta) {
      setErrorPeriodo('La fecha "desde" debe ser anterior o igual a "hasta".');
      return;
    }
    setErrorPeriodo('');
    setPeriodo(nuevo);
    setPeriodoAplicado(nuevo);
    setPagina(1);
    setCargandoResumen(true);
    setCargandoHistorial(true);
  }

  function enviarPeriodo(e) {
    e.preventDefault();
    aplicarPeriodo(periodo);
  }

  // Al cambiar un filtro se vuelve a la página 1
  function cambiarEntidad(e) {
    setEntidad(e.target.value);
    setPagina(1);
    setCargandoHistorial(true);
  }

  function cambiarAccion(e) {
    setAccion(e.target.value);
    setPagina(1);
    setCargandoHistorial(true);
  }

  function irAPagina(nueva) {
    setPagina(nueva);
    setCargandoHistorial(true);
  }

  function reintentar() {
    setCargandoResumen(true);
    setCargandoHistorial(true);
    setRecarga(recarga + 1);
  }

  const resumenListo = !cargandoResumen && !errorResumen && resumen;
  const historialListo = !cargandoHistorial && !errorHistorial;

  return (
    <main className="sesiones-container contenedor-ancho">
      <div className="mb-4">
        <h2 className="fw-bold mb-1">Historial y Resumen</h2>
        <p className="text-secondary mb-0">Uso del local, ingresos simulados, incidencias y registro de cambios por periodo</p>
      </div>

      {/* Periodo */}
      <div className="tarjeta-sesion">
        <div className="tarjeta-sesion-header">Periodo</div>
        <form className="p-3" onSubmit={enviarPeriodo} noValidate>
          {errorPeriodo && (
            <div className="alert alert-danger py-2 px-3 small fw-semibold" role="alert">{errorPeriodo}</div>
          )}
          <div className="row g-2 align-items-end">
            <div className="col-6 col-md-3">
              <label htmlFor="periodo-desde" className="form-label small fw-bold mb-1">Desde</label>
              <input
                id="periodo-desde"
                type="date"
                className="form-control form-control-sm"
                value={periodo.desde}
                max={periodo.hasta || undefined}
                onChange={(e) => setPeriodo({ ...periodo, desde: e.target.value })}
                required
              />
            </div>
            <div className="col-6 col-md-3">
              <label htmlFor="periodo-hasta" className="form-label small fw-bold mb-1">Hasta</label>
              <input
                id="periodo-hasta"
                type="date"
                className="form-control form-control-sm"
                value={periodo.hasta}
                min={periodo.desde || undefined}
                onChange={(e) => setPeriodo({ ...periodo, hasta: e.target.value })}
                required
              />
            </div>
            <div className="col-12 col-md-6 d-flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary btn-sm fw-bold">Aplicar</button>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => aplicarPeriodo(periodoRapido('hoy'))}>Hoy</button>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => aplicarPeriodo(periodoRapido('7dias'))}>Últimos 7 días</button>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => aplicarPeriodo(periodoRapido('mes'))}>Este mes</button>
            </div>
          </div>
        </form>
      </div>

      {/* Resumen */}
      <h3 className="h5 fw-bold mb-3">Resumen del periodo</h3>
      {cargandoResumen && <p className="text-muted" role="status">Cargando resumen...</p>}

      {!cargandoResumen && errorResumen && (
        <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
          <span className="me-auto">{errorResumen}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={reintentar}>Reintentar</button>
        </div>
      )}

      {resumenListo && (
        <>
          <div className="row g-3 mb-3">
            <Dato titulo="Ingresos simulados" valor={formatearPesos(resumen.sesiones.ingresos)} detalle={`Promedio ${formatearPesos(resumen.sesiones.promedioIngreso)} por sesión`} />
            <Dato titulo="Sesiones finalizadas" valor={resumen.sesiones.finalizadas} detalle={`${resumen.sesiones.enCurso} en curso ahora`} />
            <Dato titulo="Tiempo de uso" valor={formatearDuracion(resumen.sesiones.minutos)} detalle={`Promedio ${formatearDuracion(resumen.sesiones.promedioMinutos)}`} />
            <Dato titulo="Incidencias reportadas" valor={resumen.incidencias.reportadas} detalle={`${resumen.incidencias.resueltas} resueltas · ${resumen.incidencias.abiertasAhora} abiertas hoy`} />
          </div>

          <div className="row g-3 mb-4">
            <div className="col-12 col-lg-4">
              <div className="tarjeta-sesion h-100 mb-0">
                <div className="tarjeta-sesion-header">Reservas ({resumen.reservas.total})</div>
                <ul className="list-group list-group-flush">
                  <li className="list-group-item d-flex justify-content-between"><span>Confirmadas</span><strong>{resumen.reservas.confirmada}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Completadas</span><strong>{resumen.reservas.completada}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Vencidas</span><strong>{resumen.reservas.vencida}</strong></li>
                  <li className="list-group-item d-flex justify-content-between"><span>Canceladas</span><strong>{resumen.reservas.cancelada}</strong></li>
                </ul>
              </div>
            </div>

            <div className="col-12 col-md-6 col-lg-4">
              <div className="tarjeta-sesion h-100 mb-0">
                <div className="tarjeta-sesion-header">Uso por sala</div>
                <ul className="list-group list-group-flush">
                  {resumen.usoPorSala.length === 0 && (
                    <li className="list-group-item text-muted">No hay salas registradas.</li>
                  )}
                  {resumen.usoPorSala.map((s) => (
                    <li key={s.sala} className="list-group-item d-flex justify-content-between gap-2">
                      <span>{s.nombre}</span>
                      <span className="text-end">
                        <strong>{formatearPesos(s.ingresos)}</strong>
                        <span className="small text-secondary d-block">{s.sesiones} sesiones · {formatearDuracion(s.minutos)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="col-12 col-md-6 col-lg-4">
              <div className="tarjeta-sesion h-100 mb-0">
                <div className="tarjeta-sesion-header">Uso por tipo de puesto</div>
                <ul className="list-group list-group-flush">
                  {resumen.usoPorTipo.map((t) => (
                    <li key={t.tipoPuesto} className="list-group-item d-flex justify-content-between gap-2">
                      <span>{textoTipo(t.tipoPuesto)}</span>
                      <span className="text-end">
                        <strong>{formatearPesos(t.ingresos)}</strong>
                        <span className="small text-secondary d-block">{t.sesiones} sesiones · {formatearDuracion(t.minutos)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Historial de cambios */}
      <div className="tarjeta-sesion">
        <div className="tarjeta-sesion-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <span>Registro de cambios {datosHistorial && !errorHistorial && `(${datosHistorial.total})`}</span>
        </div>

        <div className="p-3 border-bottom">
          <div className="row g-2">
            <div className="col-6 col-md-3">
              <label htmlFor="historial-entidad" className="form-label small fw-bold mb-1">Entidad</label>
              <select id="historial-entidad" className="form-select form-select-sm" value={entidad} onChange={cambiarEntidad}>
                <option value="">Todas</option>
                {ENTIDADES.map((e) => (
                  <option key={e} value={e}>{textoEntidad(e)}</option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-3">
              <label htmlFor="historial-accion" className="form-label small fw-bold mb-1">Acción</label>
              <select id="historial-accion" className="form-select form-select-sm" value={accion} onChange={cambiarAccion}>
                <option value="">Todas</option>
                {Object.entries(ACCIONES).map(([valor, texto]) => (
                  <option key={valor} value={valor}>{texto}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {cargandoHistorial && <p className="p-3 mb-0 text-muted" role="status">Cargando historial...</p>}

        {!cargandoHistorial && errorHistorial && (
          <div className="p-3">
            <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2 mb-0" role="alert">
              <span className="me-auto">{errorHistorial}</span>
              <button type="button" className="btn btn-sm btn-outline-danger" onClick={reintentar}>Reintentar</button>
            </div>
          </div>
        )}

        {historialListo && (
          <>
            <div className="table-responsive">
              <table className="table tabla-base mb-0">
                <thead>
                  <tr>
                    <th className="text-nowrap">Fecha</th>
                    <th>Usuario</th>
                    <th>Entidad</th>
                    <th>Acción</th>
                    <th>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {datosHistorial.historial.length === 0 && (
                    <tr>
                      <td colSpan="5" className="text-center py-4 text-muted">
                        No hay cambios registrados con estos filtros.
                      </td>
                    </tr>
                  )}
                  {datosHistorial.historial.map((h) => (
                    <tr key={h._id}>
                      <td data-label="Fecha" className="text-nowrap">{new Date(h.fecha).toLocaleString('es-CL', FECHA_HORA)}</td>
                      <td data-label="Usuario">
                        {h.usuario && (
                          <>
                            {h.usuario.nombre}
                            <span className="small text-secondary d-block">{h.usuario.rol}</span>
                          </>
                        )}
                        {!h.usuario && h.accion === 'cancelar_automatica' && <span className="text-muted">Sistema (automático)</span>}
                        {!h.usuario && h.accion !== 'cancelar_automatica' && <span className="text-muted">Usuario eliminado</span>}
                      </td>
                      <td data-label="Entidad">{textoEntidad(h.entidad)}</td>
                      <td data-label="Acción">{textoAccion(h.accion)}</td>
                      <td data-label="Detalle">{h.detalle || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {datosHistorial.totalPaginas > 1 && (
              <nav className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3" aria-label="Páginas del historial">
                <button type="button" className="btn btn-outline-secondary btn-sm" disabled={pagina <= 1} onClick={() => irAPagina(pagina - 1)}>
                  Anterior
                </button>
                <span className="small fw-semibold">Página {datosHistorial.pagina} de {datosHistorial.totalPaginas}</span>
                <button type="button" className="btn btn-outline-secondary btn-sm" disabled={pagina >= datosHistorial.totalPaginas} onClick={() => irAPagina(pagina + 1)}>
                  Siguiente
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default Historial;
