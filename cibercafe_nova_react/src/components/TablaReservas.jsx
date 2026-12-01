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

  let limite = reserva.inicio;
  if (esPersonal) limite = reserva.fin;
  return new Date(limite) > new Date();
}

function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

function claseEstado(estado) {
  if (COLOR_ESTADO[estado]) return COLOR_ESTADO[estado];
  return 'badge bg-light text-dark';
}

function conMayuscula(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function TablaReservas({ reservas, esPersonal, onCancelar, cancelandoId, titulo, mensajeVacio }) {
  const [confirmandoId, setConfirmandoId] = useState(null);

  function confirmar(reserva) {
    setConfirmandoId(null);
    onCancelar(reserva);
  }

  let tituloTabla = titulo;
  if (!tituloTabla && esPersonal) tituloTabla = 'Listado de Reservas';
  if (!tituloTabla && !esPersonal) tituloTabla = 'Mis Reservas';

  let textoVacio = mensajeVacio;
  if (!textoVacio) textoVacio = 'No hay reservas registradas.';

  return (
    <div className="tarjeta-sesion">
      <div className="tarjeta-sesion-header">
        {tituloTabla} ({reservas.length})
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
            {reservas.length === 0 && (
              <tr>
                <td colSpan="6" className="text-center py-4 text-muted">
                  {textoVacio}
                </td>
              </tr>
            )}
            {reservas.map((r) => {
              const inicio = new Date(r.inicio);
              const fin = new Date(r.fin);
              const cancelando = cancelandoId === r._id;
              const puedeCancelar = sePuedeCancelar(r, esPersonal);
              return (
                <tr key={r._id}>
                  <td data-label="Puesto" className="fw-bold">{nombreDe(r.computador, 'PC eliminado')}</td>
                  <td data-label="Cliente">{nombreDe(r.cliente, '-')}</td>
                  <td data-label="Fecha">{inicio.toLocaleDateString('es-CL', ZONA)}</td>
                  <td data-label="Horario">
                    {inicio.toLocaleTimeString('es-CL', HORA)} - {fin.toLocaleTimeString('es-CL', HORA)} hrs
                  </td>
                  <td data-label="Estado">
                    <span className={claseEstado(r.estado)}>{conMayuscula(r.estado)}</span>
                  </td>
                  <td data-label="Acción">
                    <div className="acciones-grupo">
                      {puedeCancelar && confirmandoId !== r._id && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger fw-bold"
                          disabled={cancelando}
                          onClick={() => setConfirmandoId(r._id)}
                        >
                          {cancelando ? 'Cancelando...' : 'Cancelar'}
                        </button>
                      )}

                      {puedeCancelar && confirmandoId === r._id && (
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
                      )}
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

export default TablaReservas;