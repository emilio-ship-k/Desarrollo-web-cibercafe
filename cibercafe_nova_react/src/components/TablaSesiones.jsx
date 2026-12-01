import { formatearDuracion, formatearPesos, minutosUsados, montoEstimado } from '../servicios/sesiones';

const HORA = { hour: '2-digit', minute: '2-digit', hour12: false };

function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

// Sesiones en curso con su tiempo y subtotal. "ahora" viene de la página
function TablaSesiones({ sesiones, ahora, onExtender, onCobrar, trabajandoId }) {
  return (
    <div className="tarjeta-sesion">
      <div className="tarjeta-sesion-header">
        Sesiones en Curso ({sesiones.length})
      </div>
      <div className="table-responsive">
        <table className="tabla-base">
          <thead>
            <tr>
              <th style={{ width: '17%' }}>Puesto</th>
              <th style={{ width: '19%' }}>Cliente</th>
              <th style={{ width: '9%' }}>Inicio</th>
              <th style={{ width: '12%' }}>Tiempo Usado</th>
              <th style={{ width: '11%' }}>Previsto hasta</th>
              <th style={{ width: '10%' }}>Subtotal</th>
              <th style={{ width: '22%', textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {sesiones.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center py-4 text-muted">
                  No hay sesiones activas en este momento.
                </td>
              </tr>
            )}
            {sesiones.map((s) => {
              const minutos = minutosUsados(s.inicio, ahora);

              // Si ya pasó la hora prevista, se marca en rojo
              let claseFin = '';
              if (ahora > new Date(s.finPrevisto).getTime()) claseFin = 'text-danger fw-bold';

              return (
                <tr key={s._id}>
                  <td data-label="Puesto" className="fw-bold">{nombreDe(s.computador, 'PC eliminado')}</td>
                  <td data-label="Cliente">{nombreDe(s.cliente, '-')}</td>
                  <td data-label="Inicio">{new Date(s.inicio).toLocaleTimeString('es-CL', HORA)}</td>
                  <td data-label="Tiempo Usado">{formatearDuracion(minutos)}</td>
                  <td data-label="Previsto hasta" className={claseFin}>
                    {new Date(s.finPrevisto).toLocaleTimeString('es-CL', HORA)}
                  </td>
                  <td data-label="Subtotal" className="text-primary fw-bold">
                    {formatearPesos(montoEstimado(s.precioPorHora, minutos))}
                  </td>
                  <td data-label="Acciones">
                    <div className="acciones-grupo">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary fw-bold"
                        disabled={trabajandoId === s._id}
                        onClick={() => onExtender(s)}
                      >
                        +30 min
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger fw-bold"
                        disabled={trabajandoId === s._id}
                        onClick={() => onCobrar(s)}
                      >
                        Finalizar y Cobrar
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TablaSesiones;