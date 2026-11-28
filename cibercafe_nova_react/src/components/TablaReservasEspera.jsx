import { Link } from 'react-router-dom';

function TablaReservasEspera({ reservas }) {
  return (
    <div className="tarjeta-sesion">
      <div className="tarjeta-reserva-header">
        <span>Próximas Reservas en Espera ({reservas.length})</span>
        <Link to="/reservas" className="btn btn-sm btn-outline-dark py-0 fw-bold">
          Gestionar Reservas -&gt;
        </Link>
      </div>
      <div className="table-responsive">
        <table className="tabla-base">
          <thead>
            <tr>
              <th style={{ width: '28%' }}>Puesto</th>
              <th style={{ width: '32%' }}>Cliente</th>
              <th style={{ width: '25%' }}>Bloque Horario</th>
              <th style={{ width: '15%', textAlign: 'right' }}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {reservas.length === 0 && (
              <tr>
                <td colSpan="4" className="text-center py-4 text-muted">
                  No hay reservas próximas.
                </td>
              </tr>
            )}
            {reservas.map((r) => (
              <tr key={r.id}>
                <td data-label="Puesto" className="fw-bold">{r.puesto}</td>
                <td data-label="Cliente">{r.cliente}</td>
                <td data-label="Bloque Horario">{r.horario}</td>
                <td data-label="Estado" style={{ textAlign: 'right' }}>
                  <span className="badge-reserva">{r.estado}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TablaReservasEspera;