import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TablaIncidencias from '../components/TablaIncidencias';
import {
  armarDescripcion,
  obtenerIncidencias,
  reportarIncidencia,
  resolverIncidencia,
} from '../servicios/incidencias';
import '../css/Sesiones.css';

// Devuelve el nombre de un objeto (PC...) o un texto por defecto si no existe
function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

// Incidencias (operador y administrador): reportar fallas y marcarlas como resueltas
function Incidencias({ listaPcs = [], recargar }) {
  const [incidencias, setIncidencias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorLista, setErrorLista] = useState('');
  const [recarga, setRecarga] = useState(0);

  const [computadorId, setComputadorId] = useState('');
  const [tipo, setTipo] = useState('Hardware');
  const [prioridad, setPrioridad] = useState('Media');
  const [descripcion, setDescripcion] = useState('');
  const [errorValidacion, setErrorValidacion] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    obtenerIncidencias()
      .then((datos) => {
        setIncidencias(datos);
        setErrorLista('');
      })
      .catch((error) => setErrorLista(error.message))
      .finally(() => setCargando(false));
  }, [recarga]);

  // Vuelve a cargar la lista y también el mapa de PCs (su estado cambió)
  function refrescar() {
    setRecarga(recarga + 1);
    if (recargar) recargar();
  }

  async function registrarIncidencia(e) {
    e.preventDefault();
    setMensajeExito('');

    if (!computadorId) {
      setErrorValidacion('Selecciona el puesto afectado.');
      return;
    }
    if (descripcion.trim().length < 8) {
      setErrorValidacion('La descripción del problema debe tener al menos 8 caracteres.');
      return;
    }

    setEnviando(true);
    setErrorValidacion('');
    try {
      const resultado = await reportarIncidencia({
        computador: computadorId,
        descripcion: armarDescripcion(tipo, prioridad, descripcion),
      });

      const pc = listaPcs.find((p) => p._id === computadorId);
      const nombre = nombreDe(pc, 'el puesto');

      // Si el PC está en uso, el servidor lo deja fuera de servicio recién al cerrar la sesión
      if (resultado.estadoComputador === 'En_uso') {
        setMensajeExito(`Incidencia reportada en ${nombre}. Está en uso: quedará fuera de servicio al cerrar la sesión.`);
      } else {
        setMensajeExito(`Incidencia reportada en ${nombre}. El equipo se marcó como Fuera de servicio.`);
      }

      setDescripcion('');
      setComputadorId('');
      refrescar();
    } catch (error) {
      setErrorValidacion(error.message);
    } finally {
      setEnviando(false);
    }
  }

  async function marcarResuelta(incidencia, resolucion) {
    setMensajeExito('');
    setErrorValidacion('');
    try {
      await resolverIncidencia(incidencia._id, resolucion);
      setMensajeExito(`Incidencia de ${nombreDe(incidencia.computador, 'el puesto')} resuelta.`);
      refrescar();
    } catch (error) {
      setErrorValidacion(error.message);
      throw error;
    }
  }

  return (
    <main className="sesiones-container">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">Registro de Incidencias y Fallas</h2>
          <p className="text-secondary mb-0">Control de mantenimiento técnico y problemas de equipos</p>
        </div>
        <Link to="/panel" className="btn btn-outline-secondary btn-sm">
          &lt;- Volver al Panel
        </Link>
      </div>

      {mensajeExito && (
        <div className="alert alert-success alert-dismissible fade show mb-4">
          {mensajeExito}
          <button type="button" className="btn-close" onClick={() => setMensajeExito('')}></button>
        </div>
      )}

      <div className="tarjeta-sesion">
        <div className="tarjeta-sesion-header">Reportar Nueva Falla</div>
        <div className="p-3">
          {errorValidacion && (
            <div className="alert alert-danger py-2 px-3 small fw-semibold mb-3">{errorValidacion}</div>
          )}
          <form onSubmit={registrarIncidencia}>
            <div className="row g-3 align-items-end">
              <div className="col-12 col-md-3">
                <label htmlFor="incidencia-puesto-afectado" className="form-label small fw-bold mb-1">Puesto afectado:</label>
                <select id="incidencia-puesto-afectado"
                  className="form-select form-select-sm"
                  value={computadorId}
                  onChange={(e) => setComputadorId(e.target.value)}
                >
                  <option value="">Selecciona un puesto</option>
                  {listaPcs.map((pc) => (
                    <option key={pc._id} value={pc._id}>
                      {pc.nombre} - {pc.estado.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-6 col-md-3">
                <label htmlFor="incidencia-tipo-de-problema" className="form-label small fw-bold mb-1">Tipo de problema:</label>
                <select id="incidencia-tipo-de-problema"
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

              <div className="col-6 col-md-2">
                <label htmlFor="incidencia-prioridad" className="form-label small fw-bold mb-1">Prioridad:</label>
                <select id="incidencia-prioridad"
                  className="form-select form-select-sm"
                  value={prioridad}
                  onChange={(e) => setPrioridad(e.target.value)}
                >
                  <option value="Baja">Baja</option>
                  <option value="Media">Media</option>
                  <option value="Alta">Alta</option>
                </select>
              </div>

              <div className="col-12 col-md-4">
                <label htmlFor="incidencia-detalle-del-fallo" className="form-label small fw-bold mb-1">Detalle del fallo:</label>
                <input id="incidencia-detalle-del-fallo"
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Ej: Tecla W no responde..."
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                />
              </div>

              <div className="col-12 d-flex justify-content-end">
                <button type="submit" className="btn btn-danger btn-sm fw-bold px-4" disabled={enviando}>
                  {enviando ? 'Reportando...' : 'Reportar Incidencia'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Lista: cargando, error o la tabla */}
      {cargando && <p>Cargando incidencias...</p>}
      {!cargando && errorLista && <div className="alert alert-danger">{errorLista}</div>}
      {!cargando && !errorLista && (
        <TablaIncidencias incidencias={incidencias} onResolver={marcarResuelta} />
      )}
    </main>
  );
}

export default Incidencias;