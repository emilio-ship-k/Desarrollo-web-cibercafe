import { useState } from 'react';

const ZONA = { dateStyle: 'short' };
const HORA = { hour: '2-digit', minute: '2-digit', hour12: false };

const COLOR_ESTADO = {
  confirmada: 'badge bg-success',
  completada: 'badge bg-secondary',
  cancelada: 'badge bg-danger',
  vencida: 'badge bg-warning text-dark',
};

function sePuedeCancelar(reserva, esPersonal) {
  if (reserva.estado !== 'confirmada') return false;
  const limite = esPersonal ? reserva.fin : reserva.inicio;
  return new Date(limite) > new Date();
}

function TablaReservas({ reservas, esPersonal, onCancelar, cancelandoId, titulo, mensajeVacio }) {
  const [confirmandoId, setConfirmandoId] = useState(null);

  const confirmar = (reserva) => {
    setConfirmandoId(null);
    onCancelar(reserva);
  };

  return (
    <div className="tarjeta-sesion">
      <div className="tarjeta-sesion-header">
        {titulo ?? (esPersonal ? 'Listado de Reservas' : 'Mis Reservas')} ({reservas.length})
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
                  {mensajeVacio ?? 'No hay reservas registradas.'}
                </td>
              </tr>
            ) : (
              reservas.map((r) => {
                const inicio = new Date(r.inicio);
                const fin = new Date(r.fin);
                return (
                  <tr key={r._id}>
                    <td data-label="Puesto" className="fw-bold">{r.computador?.nombre ?? 'PC eliminado'}</td>
                    <td data-label="Cliente">{r.cliente?.nombre ?? '-'}</td>
                    <td data-label="Fecha">{inicio.toLocaleDateString('es-CL', ZONA)}</td>
                    <td data-label="Horario">
                      {inicio.toLocaleTimeString('es-CL', HORA)} - {fin.toLocaleTimeString('es-CL', HORA)} hrs
                    </td>
                    <td data-label="Estado">
                      <span className={COLOR_ESTADO[r.estado] ?? 'badge bg-light text-dark'}>
                        {r.estado.charAt(0).toUpperCase() + r.estado.slice(1)}
                      </span>
                    </td>
                    <td data-label="Acción">
                      <div className="acciones-grupo">
                        {sePuedeCancelar(r, esPersonal) &&
                          (confirmandoId === r._id ? (
                            <>
                              <span className="small fw-semibold me-1">¿Cancelar?</span>
                              <button
                                type="button"
                                className="btn btn-sm btn-danger fw-bold"
                                onClick={() => confirmar(r)}
                              >
                                Sí
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => setConfirmandoId(null)}
                              >
                                No
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger fw-bold"
                              disabled={cancelandoId === r._id}
                              onClick={() => setConfirmandoId(r._id)}
                            >
                              {cancelandoId === r._id ? 'Cancelando...' : 'Cancelar'}
                            </button>
                          ))}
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