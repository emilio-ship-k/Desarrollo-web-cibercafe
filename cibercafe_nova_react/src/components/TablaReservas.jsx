const ZONA = { dateStyle: 'short' };
const HORA = { hour: '2-digit', minute: '2-digit', hour12: false };

const COLOR_ESTADO = {
  confirmada: 'badge bg-success',
  completada: 'badge bg-secondary',
  cancelada: 'badge bg-danger',
};

function sePuedeCancelar(reserva, esPersonal) {
  if (reserva.estado !== 'confirmada') return false;
  return esPersonal || new Date(reserva.inicio) > new Date();
}

function TablaReservas({ reservas, esPersonal, onCancelar, cancelandoId }) {
  return (
    <div className="tarjeta-sesion">
      <div className="tarjeta-sesion-header">
        {esPersonal ? 'Listado de Reservas' : 'Mis Reservas'} ({reservas.length})
      </div>
      <div className="table-responsive">
        <table className="tabla-base">
          <thead>
            <tr>
              <th style={{ width: '20%' }}>Puesto</th>
              <th style={{ width: '22%' }}>Cliente</th>
              <th style={{ width: '15%' }}>Fecha</th>
              <th style={{ width: '18%' }}>Horario</th>
              <th style={{ width: '10%' }}>Estado</th>
              <th style={{ width: '15%', textAlign: 'right' }}>Acción</th>
            </tr>
          </thead>
          <tbody>
            {reservas.length === 0 ? (
              <tr>
                <td colSpan="6" className="text-center py-4 text-muted">
                  No hay reservas registradas.
                </td>
              </tr>
            ) : (
              reservas.map((r) => {
                const inicio = new Date(r.inicio);
                const fin = new Date(r.fin);
                return (
                  <tr key={r._id}>
                    <td className="fw-bold">{r.computador?.nombre ?? 'PC eliminado'}</td>
                    <td>{r.cliente?.nombre ?? '-'}</td>
                    <td>{inicio.toLocaleDateString('es-CL', ZONA)}</td>
                    <td>
                      {inicio.toLocaleTimeString('es-CL', HORA)} - {fin.toLocaleTimeString('es-CL', HORA)} hrs
                    </td>
                    <td>
                      <span className={COLOR_ESTADO[r.estado] ?? 'badge bg-light text-dark'}>
                        {r.estado.charAt(0).toUpperCase() + r.estado.slice(1)}
                      </span>
                    </td>
                    <td>
                      <div className="acciones-grupo">
                        {sePuedeCancelar(r, esPersonal) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger fw-bold"
                            disabled={cancelandoId === r._id}
                            onClick={() => onCancelar(r)}
                          >
                            {cancelandoId === r._id ? 'Cancelando...' : 'Cancelar'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TablaReservas;
