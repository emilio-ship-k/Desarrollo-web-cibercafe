import { Fragment, useState } from 'react';
import { separarDescripcion } from '../servicios/incidencias';

const FECHA = { dateStyle: 'short', timeStyle: 'short' };

function claseBadgePrioridad(prioridad) {
  if (prioridad === 'Alta') return 'badge bg-danger';
  if (prioridad === 'Media') return 'badge bg-warning text-dark';
  if (prioridad === 'Baja') return 'badge bg-info text-dark';
  return 'badge bg-light text-dark border';
}

// Devuelve el nombre de un objeto o un texto por defecto si no existe
function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

// Tabla de incidencias. Las abiertas tienen el botón "Reparado", que abre una fila
function TablaIncidencias({ incidencias, onResolver }) {
  const [resolviendoId, setResolviendoId] = useState(null);
  const [resolucion, setResolucion] = useState('');
  const [enviando, setEnviando] = useState(false);

  function abrirResolucion(id) {
    setResolviendoId(id);
    setResolucion('');
  }

  async function confirmarResolucion(incidencia) {
    setEnviando(true);
    try {
      await onResolver(incidencia, resolucion.trim());
      setResolviendoId(null);
      setResolucion('');
    } catch {
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="tarjeta-sesion">
      <div className="tarjeta-sesion-header">
        Registro de Incidencias Técnicas ({incidencias.length})
      </div>
      <div className="table-responsive">
        <table className="tabla-base">
          <thead>
            <tr>
              <th style={{ width: '15%' }}>Puesto</th>
              <th style={{ width: '12%' }}>Tipo de Falla</th>
              <th style={{ width: '27%' }}>Descripción</th>
              <th style={{ width: '10%' }}>Prioridad</th>
              <th style={{ width: '14%' }}>Reportada</th>
              <th style={{ width: '10%' }}>Estado</th>
              <th style={{ width: '12%', textAlign: 'right' }}>Acción</th>
            </tr>
          </thead>
          <tbody>
            {incidencias.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center py-4 text-muted">
                  No hay incidencias reportadas. Todos los puestos operativos.
                </td>
              </tr>
            )}
            {incidencias.map((inc) => {
              const abierta = inc.estado === 'abierta';
              const partes = separarDescripcion(inc.descripcion);

              let estado = 'Resuelta';
              let claseEstado = 'badge bg-success';
              if (abierta) {
                estado = 'Abierta';
                claseEstado = 'badge bg-danger';
              }

              return (
                <Fragment key={inc._id}>
                  <tr>
                    <td data-label="Puesto" className="fw-bold">{nombreDe(inc.computador, 'PC eliminado')}</td>
                    <td data-label="Tipo de Falla">{partes.tipo}</td>
                    <td data-label="Descripción">
                      {partes.texto}
                      {!abierta && inc.resolucion && (
                        <div className="small text-muted mt-1">Resolución: {inc.resolucion}</div>
                      )}
                    </td>
                    <td data-label="Prioridad">
                      <span className={claseBadgePrioridad(partes.prioridad)}>{partes.prioridad}</span>
                    </td>
                    <td data-label="Reportada">
                      <div>{new Date(inc.createdAt).toLocaleString('es-CL', FECHA)}</div>
                      <div className="small text-muted">{nombreDe(inc.reportadaPor, '-')}</div>
                    </td>
                    <td data-label="Estado">
                      <span className={claseEstado}>{estado}</span>
                    </td>
                    <td data-label="Acción" style={{ textAlign: 'right' }}>
                      {abierta && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-success fw-bold"
                          onClick={() => abrirResolucion(inc._id)}
                          disabled={resolviendoId === inc._id}
                        >
                          Reparado
                        </button>
                      )}
                      {!abierta && <span className="small text-muted">Cerrada</span>}
                    </td>
                  </tr>

                  {/* Fila extra para escribir la resolución */}
                  {resolviendoId === inc._id && (
                    <tr>
                      <td colSpan="7">
                        <div className="d-flex gap-2 align-items-center">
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
                            onClick={() => confirmarResolucion(inc)}
                          >
                            {enviando ? 'Guardando...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => setResolviendoId(null)}
                          >
                            Cancelar
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TablaIncidencias;