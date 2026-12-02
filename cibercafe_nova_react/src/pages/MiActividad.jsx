import { useEffect, useState } from 'react';
import TablaReservas from '../components/TablaReservas';
import {
  EVENTO_RESERVAS_CAMBIARON,
  avisarCambioDeReservas,
  cancelarReserva,
  confirmarLlegada,
  horaCorta,
  obtenerReservas,
} from '../servicios/reservas';
import { formatearDuracion, formatearPesos, obtenerSesiones } from '../servicios/sesiones';
import '../css/Sesiones.css';

const FECHA_HORA = { dateStyle: 'short', timeStyle: 'short' };

const PESTANAS = [
  { id: 'proximas', texto: 'Próximas reservas' },
  { id: 'historial', texto: 'Historial de reservas' },
  { id: 'sesiones', texto: 'Mis sesiones' },
];

const SIN_MENSAJE = { tipo: '', texto: '' };

// Nombre del puesto de una sesión: su nombre, si no su código, si no "-"
function nombrePuesto(sesion) {
  if (!sesion.computador) return '-';
  if (sesion.computador.nombre) return sesion.computador.nombre;
  if (sesion.computador.codigo) return sesion.computador.codigo;
  return '-';
}

// Tabla de las sesiones del cliente (pestaña "Mis sesiones")
function TablaMisSesiones({ sesiones }) {
  return (
    <div className="tarjeta-sesion">
      <div className="tarjeta-sesion-header">Mis sesiones ({sesiones.length})</div>
      <div className="table-responsive">
        <table className="tabla-base">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Puesto</th>
              <th>Duración</th>
              <th>Monto</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {sesiones.length === 0 && (
              <tr>
                <td colSpan="5" className="text-center py-4 text-muted">
                  Aún no tienes sesiones registradas.
                </td>
              </tr>
            )}
            {sesiones.map((s) => {
              // Mientras la sesión sigue en curso no hay duración ni monto final
              let duracion = 'En curso';
              let monto = '-';
              let estado = 'En curso';
              let claseEstado = 'badge bg-primary';
              if (s.estado === 'finalizada') {
                duracion = formatearDuracion(s.duracionMin);
                monto = formatearPesos(s.monto);
                estado = 'Finalizada';
                claseEstado = 'badge bg-secondary';
              }

              return (
                <tr key={s._id}>
                  <td data-label="Fecha">{new Date(s.inicio).toLocaleString('es-CL', FECHA_HORA)}</td>
                  <td data-label="Puesto" className="fw-bold">{nombrePuesto(s)}</td>
                  <td data-label="Duración">{duracion}</td>
                  <td data-label="Monto">{monto}</td>
                  <td data-label="Estado">
                    <span className={claseEstado}>{estado}</span>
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

// Mi actividad (solo cliente): sus reservas y sesiones, separadas en pestañas.
// El backend ya devuelve al cliente solo lo suyo, aunque intente pedir lo de otro.
function MiActividad() {
  const [pestana, setPestana] = useState('proximas');
  const [reservas, setReservas] = useState([]);
  const [sesiones, setSesiones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [recarga, setRecarga] = useState(0); // al sumarle 1 se vuelven a pedir las listas

  const [cancelandoId, setCancelandoId] = useState(null);
  const [confirmandoLlegadaId, setConfirmandoLlegadaId] = useState(null);
  const [mensaje, setMensaje] = useState(SIN_MENSAJE);

  // Pide reservas y sesiones a la vez (Promise.all espera a que lleguen las dos)
  useEffect(() => {
    Promise.all([obtenerReservas({ orden: 'asc' }), obtenerSesiones()])
      .then(([listaReservas, listaSesiones]) => {
        setReservas(listaReservas);
        setSesiones(listaSesiones);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, [recarga]);

  // Si se confirma una llegada desde otra parte (ej: el aviso de arriba), se vuelve a pedir la lista
  useEffect(() => {
    const recargarLista = () => setRecarga((n) => n + 1);
    window.addEventListener(EVENTO_RESERVAS_CAMBIARON, recargarLista);
    return () => window.removeEventListener(EVENTO_RESERVAS_CAMBIARON, recargarLista);
  }, []);

  // Próximas: confirmadas (ya vienen ordenadas, la más cercana primero). El resto es historial.
  const proximas = reservas.filter((r) => r.estado === 'confirmada');
  const anteriores = reservas.filter((r) => r.estado !== 'confirmada');
  const cantidades = { proximas: proximas.length, historial: anteriores.length, sesiones: sesiones.length };

  async function cancelar(reserva) {
    setMensaje(SIN_MENSAJE);
    setCancelandoId(reserva._id);
    try {
      await cancelarReserva(reserva._id);
      setMensaje({ tipo: 'exito', texto: 'Reserva cancelada correctamente.' });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message });
    } finally {
      setCancelandoId(null);
      setRecarga(recarga + 1); // la lista se recarga igual, haya funcionado o no
    }
  }

  // Confirmar la llegada: empieza la sesión y el PC pasa a "En uso"
  async function confirmar(reserva) {
    setMensaje(SIN_MENSAJE);
    setConfirmandoLlegadaId(reserva._id);
    try {
      const resultado = await confirmarLlegada(reserva._id);
      setMensaje({ tipo: 'exito', texto: `Llegada confirmada. Tu sesión ya comenzó y termina a las ${horaCorta(resultado.sesion.finPrevisto)}.` });
      avisarCambioDeReservas(); // el aviso de arriba y el mapa de PCs se actualizan
    } catch (err) {
      setMensaje({ tipo: 'error', texto: err.message });
      setRecarga(recarga + 1);
    } finally {
      setConfirmandoLlegadaId(null);
    }
  }

  function reintentar() {
    setCargando(true);
    setRecarga(recarga + 1);
  }

  // Navegación de pestañas con las flechas del teclado (al llegar al final vuelve al inicio)
  function moverConTeclado(e, indice) {
    let siguiente;
    if (e.key === 'ArrowRight') {
      siguiente = indice + 1;
      if (siguiente === PESTANAS.length) siguiente = 0;
    } else if (e.key === 'ArrowLeft') {
      siguiente = indice - 1;
      if (siguiente < 0) siguiente = PESTANAS.length - 1;
    } else {
      return; // otras teclas no hacen nada
    }

    const id = PESTANAS[siguiente].id;
    setPestana(id);
    const boton = document.getElementById(`pestana-${id}`);
    if (boton) boton.focus();
  }

  // Colores del mensaje: verde si salió bien, rojo si hubo error
  let claseMensaje = 'alert alert-danger alert-dismissible fade show';
  let rolMensaje = 'alert';
  if (mensaje.tipo === 'exito') {
    claseMensaje = 'alert alert-success alert-dismissible fade show';
    rolMensaje = 'status';
  }

  const listo = !cargando && !error; // las listas llegaron bien

  // Qué muestra la tabla de reservas según la pestaña abierta
  let tablaReservas = {
    reservas: proximas,
    titulo: 'Próximas reservas',
    mensajeVacio: 'No tienes reservas próximas. Puedes reservar un puesto desde Salas y Puestos.',
  };
  if (pestana === 'historial') {
    tablaReservas = {
      reservas: anteriores,
      titulo: 'Historial de reservas',
      mensajeVacio: 'Aún no tienes reservas anteriores.',
    };
  }

  return (
    <main className="sesiones-container">
      <div className="mb-4">
        <h2 className="fw-bold mb-1">Mi Actividad</h2>
        <p className="text-secondary mb-0">Tus reservas y las sesiones que has usado en el local</p>
      </div>

      {mensaje.texto && (
        <div className={claseMensaje} role={rolMensaje}>
          {mensaje.texto}
          <button type="button" className="btn-close" aria-label="Cerrar mensaje" onClick={() => setMensaje(SIN_MENSAJE)}></button>
        </div>
      )}

      <div className="nav nav-tabs mb-3 flex-nowrap overflow-auto" role="tablist" aria-label="Secciones de mi actividad">
        {PESTANAS.map((p, i) => {
          const activa = pestana === p.id;
          // Solo la pestaña abierta se alcanza con Tab; las demás con las flechas
          let tabIndex = -1;
          let clase = 'nav-link text-nowrap ';
          if (activa) {
            tabIndex = 0;
            clase += 'active fw-bold';
          }

          return (
            <button
              key={p.id}
              id={`pestana-${p.id}`}
              type="button"
              role="tab"
              aria-selected={activa}
              aria-controls={`panel-${p.id}`}
              tabIndex={tabIndex}
              className={clase}
              onClick={() => setPestana(p.id)}
              onKeyDown={(e) => moverConTeclado(e, i)}
            >
              {p.texto}
              {listo && <span className="badge bg-secondary ms-2">{cantidades[p.id]}</span>}
            </button>
          );
        })}
      </div>

      <div id={`panel-${pestana}`} role="tabpanel" aria-labelledby={`pestana-${pestana}`}>
        {cargando && <p className="text-muted" role="status">Cargando tu actividad...</p>}

        {!cargando && error && (
          <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
            <span className="me-auto">No se pudo cargar tu actividad: {error}</span>
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={reintentar}>
              Reintentar
            </button>
          </div>
        )}

        {/* Las dos pestañas de reservas usan la misma tabla, con distinta lista y textos */}
        {listo && pestana !== 'sesiones' && (
          <TablaReservas
            reservas={tablaReservas.reservas}
            esPersonal={false}
            onCancelar={cancelar}
            cancelandoId={cancelandoId}
            onConfirmar={confirmar}
            confirmandoLlegadaId={confirmandoLlegadaId}
            titulo={tablaReservas.titulo}
            mensajeVacio={tablaReservas.mensajeVacio}
          />
        )}

        {listo && pestana === 'sesiones' && <TablaMisSesiones sesiones={sesiones} />}
      </div>
    </main>
  );
}

export default MiActividad;
