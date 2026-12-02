import { useState } from 'react';
import { horaLimiteConfirmar, sePuedeConfirmar } from '../servicios/reservas';

const ZONA = { dateStyle: 'short' };
const HORA = { hour: '2-digit', minute: '2-digit', hour12: false };

const COLOR_ESTADO = {
  confirmada: 'badge bg-success',
  completada: 'badge bg-secondary',
  cancelada: 'badge bg-danger',
  vencida: 'badge bg-warning text-dark',
};

// Mismas reglas que el backend: nunca una reserva vencida, cancelada o completada.
// El cliente solo antes de que empiece; operador y administrador mientras no haya terminado.
// (esPersonal = true cuando la tabla la ve el operador o el administrador)
function sePuedeCancelar(reserva, esPersonal) {
  if (reserva.estado !== 'confirmada') return false;

  let limite = reserva.inicio;
  if (esPersonal) limite = reserva.fin;
  return new Date(limite) > new Date();
}

// Devuelve el nombre de un objeto (PC, cliente...) o un texto por defecto si no existe
function nombreDe(objeto, porDefecto) {
  if (objeto && objeto.nombre) return objeto.nombre;
  return porDefecto;
}

// Color del estado; si llega un estado desconocido se usa un gris claro
function claseEstado(estado) {
  if (COLOR_ESTADO[estado]) return COLOR_ESTADO[estado];
  return 'badge bg-light text-dark';
}

// "confirmada" -> "Confirmada"
function conMayuscula(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// titulo y mensajeVacio son opcionales (si no se pasan, se usan los textos de siempre).
// onConfirmar es opcional: si se pasa, aparece "Confirmar llegada" en las reservas que están en su plazo.
function TablaReservas({
  reservas,
  esPersonal,
  onCancelar,
  cancelandoId,
  titulo,
  mensajeVacio,
  onConfirmar,
  confirmandoLlegadaId,
}) {
  // Reserva que espera confirmación antes de cancelarse (acción crítica)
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
              const puedeConfirmar = Boolean(onConfirmar) && sePuedeConfirmar(r);
              const confirmandoLlegada = confirmandoLlegadaId === r._id;

              // Si el cliente ya llegó, la reserva se muestra "En uso" (su sesión está en curso)
              let textoEstado = conMayuscula(r.estado);
              let clase = claseEstado(r.estado);
              if (r.enUso) {
                textoEstado = 'En uso';
                clase = 'badge bg-primary';
              }
              return (
                <tr key={r._id}>
                  <td data-label="Puesto" className="fw-bold">{nombreDe(r.computador, 'PC eliminado')}</td>
                  <td data-label="Cliente">{nombreDe(r.cliente, '-')}</td>
                  <td data-label="Fecha">{inicio.toLocaleDateString('es-CL', ZONA)}</td>
                  <td data-label="Horario">
                    {inicio.toLocaleTimeString('es-CL', HORA)} - {fin.toLocaleTimeString('es-CL', HORA)} hrs
                  </td>
                  <td data-label="Estado">
                    <span className={clase}>{textoEstado}</span>
                    {/* Ej: "No confirmó su llegada a tiempo" (cancelación automática) */}
                    {r.motivoCancelacion && <div className="small text-muted mt-1">{r.motivoCancelacion}</div>}
                    {puedeConfirmar && (
                      <div className="small text-danger fw-semibold mt-1">Confirmar antes de las {horaLimiteConfirmar(r)}</div>
                    )}
                  </td>
                  <td data-label="Acción">
                    <div className="acciones-grupo">
                      {/* Confirmar llegada: solo entre 5 min antes y 5 min después del inicio */}
                      {puedeConfirmar && (
                        <button
                          type="button"
                          className="btn btn-sm btn-success fw-bold"
                          disabled={confirmandoLlegada}
                          onClick={() => onConfirmar(r)}
                        >
                          {confirmandoLlegada ? 'Confirmando...' : 'Confirmar llegada'}
                        </button>
                      )}

                      {/* Paso 1: botón Cancelar (solo si la reserva aún se puede cancelar) */}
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

                      {/* Paso 2: pregunta "¿Cancelar?" con Sí / No */}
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
