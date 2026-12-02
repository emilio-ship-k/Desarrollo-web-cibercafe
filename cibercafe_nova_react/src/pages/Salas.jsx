import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import '../css/Salas.css';
import '../css/Sesiones.css';
import Modal_Reserva from '../components/Modal_reserva';
import TablaReservas from '../components/TablaReservas';
import { useAuth } from '../context/authContexto';
import {
  EVENTO_RESERVAS_CAMBIARON,
  aFechaIso,
  avisarCambioDeReservas,
  cancelarReserva,
  confirmarLlegada,
  crearReserva,
  horaCorta,
  obtenerClientes,
  obtenerReservas,
} from '../servicios/reservas';

// Texto del aviso al hacer clic en un PC ocupado (rojo) o reservado ahora (amarillo).
// Le dice al cliente hasta qué hora está tomado, para que sepa desde cuándo puede reservarlo.
function textoOcupado(pc) {
  let situacion = 'está ocupado';
  if (pc.estado === 'Reservado') situacion = 'está reservado en este momento';

  if (!pc.ocupadoHasta) return `El ${pc.id} (${pc.sala}) ${situacion}.`;

  const hasta = horaCorta(pc.ocupadoHasta);
  if (new Date(pc.ocupadoHasta).getTime() < Date.now()) {
    // La sesión ya pasó su hora prevista y el operador aún no la cierra
    return `El ${pc.id} (${pc.sala}) ${situacion}; debía desocuparse a las ${hasta}. Consulta al operador o reserva un horario posterior.`;
  }
  return `El ${pc.id} (${pc.sala}) ${situacion} hasta las ${hasta}. Puedes reservarlo desde esa hora.`;
}

// Mapa de salas y puestos (público).
// - Visitante: solo mira.
// - Cliente: reserva un puesto para sí y ve/cancela sus reservas abajo.
// - Operador y administrador: reservan para un cliente y pueden abrir el detalle de cada PC.
function Salas({ salas, listaPcs, cargando, error, recargar, setPcActual }) {
  const { usuario } = useAuth();
  let rol = null;
  if (usuario) rol = usuario.rol;
  const puedeVerDetalle = rol === 'operador' || rol === 'administrador';
  const esCliente = rol === 'cliente';

  const [pcSeleccionado, setPcSeleccionado] = useState(null); // PC con el modal de reserva abierto
  const [clientes, setClientes] = useState([]); // para que el operador elija a quién reservar

  // Reservas del cliente (se muestran abajo del mapa)
  const [misReservas, setMisReservas] = useState([]);
  const [cargandoMisReservas, setCargandoMisReservas] = useState(true);
  const [errorMisReservas, setErrorMisReservas] = useState('');
  const [recargaReservas, setRecargaReservas] = useState(0); // al sumarle 1 se vuelven a pedir
  const [cancelandoId, setCancelandoId] = useState(null);
  const [confirmandoLlegadaId, setConfirmandoLlegadaId] = useState(null);

  // Mensajes
  const [aviso, setAviso] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  // Filtros
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroSala, setFiltroSala] = useState('todas');

  // Estados que existen en la lista (sin repetir), para el filtro de estado
  const estadosDisponibles = [];
  for (const pc of listaPcs) {
    if (!estadosDisponibles.includes(pc.estado)) estadosDisponibles.push(pc.estado);
  }

  // Filtro simultáneo por texto, sala y estado
  const texto = busqueda.trim().toLowerCase();
  const pcsFiltrados = listaPcs.filter((pc) => {
    const coincideTexto = pc.id.toLowerCase().includes(texto);
    const coincideEstado = filtroEstado === 'todos' || pc.estado === filtroEstado;
    const coincideSala = filtroSala === 'todas' || pc.sala === filtroSala;
    return coincideTexto && coincideEstado && coincideSala;
  });

  // Operador y administrador: lista de clientes para el modal de reserva
  useEffect(() => {
    if (!puedeVerDetalle) return;
    obtenerClientes()
      .then(setClientes)
      .catch((err) => console.error('No se pudieron cargar los clientes:', err.message));
  }, [puedeVerDetalle]);

  // Cliente: sus reservas (al abrir la página y cada vez que cambia "recargaReservas")
  useEffect(() => {
    if (!esCliente) return;
    obtenerReservas({ orden: 'asc' })
      .then((datos) => {
        setMisReservas(datos);
        setErrorMisReservas('');
      })
      .catch((err) => setErrorMisReservas(err.message))
      .finally(() => setCargandoMisReservas(false));
  }, [esCliente, recargaReservas]);

  // Si se confirma una llegada desde otra parte (ej: el aviso de arriba), se vuelven a pedir las reservas
  useEffect(() => {
    const recargarLista = () => setRecargaReservas((n) => n + 1);
    window.addEventListener(EVENTO_RESERVAS_CAMBIARON, recargarLista);
    return () => window.removeEventListener(EVENTO_RESERVAS_CAMBIARON, recargarLista);
  }, []);

  function volverACargarReservas() {
    setRecargaReservas(recargaReservas + 1);
  }

  // Confirmar la llegada: empieza la sesión y el PC pasa a "En uso" (rojo)
  async function confirmarPropia(reserva) {
    setMensajeExito('');
    setAviso('');
    setConfirmandoLlegadaId(reserva._id);
    try {
      const resultado = await confirmarLlegada(reserva._id);
      setMensajeExito(`Llegada confirmada. Tu sesión ya comenzó y termina a las ${horaCorta(resultado.sesion.finPrevisto)}.`);
      avisarCambioDeReservas(); // el mapa de PCs y el aviso de arriba se actualizan
    } catch (err) {
      setAviso(err.message);
      volverACargarReservas();
    } finally {
      setConfirmandoLlegadaId(null);
    }
  }

  async function cancelarPropia(reserva) {
    setMensajeExito('');
    setAviso('');
    setCancelandoId(reserva._id);
    try {
      await cancelarReserva(reserva._id);
      setMensajeExito('Reserva cancelada correctamente.');
    } catch (err) {
      setAviso(err.message);
    } finally {
      setCancelandoId(null);
      volverACargarReservas();
    }
  }

  // Al hacer clic en un puesto se abre el modal de reserva (salvo que esté fuera de servicio).
  // Si está ocupado o reservado ahora, primero se avisa hasta qué hora, y el modal propone un horario desde esa hora.
  function manejarClickPuesto(pc) {
    setMensajeExito('');
    if (pc.estado === 'Fuera_de_servicio') {
      setAviso(`El ${pc.id} (${pc.sala}) se encuentra fuera de servicio por problemas técnicos.`);
      return;
    }

    let avisoOcupado = '';
    if (pc.estado === 'En_uso' || pc.estado === 'Reservado') avisoOcupado = textoOcupado(pc);

    if (!usuario) {
      setAviso(`${avisoOcupado} Inicia sesión para reservar un puesto.`.trim());
      return;
    }
    setAviso(avisoOcupado);
    setPcSeleccionado(pc);
  }

  // La llama el modal al confirmar. Si falla, el error lo muestra el propio modal.
  async function guardarReserva(pc, fecha, horaInicio, horaFin, clienteId) {
    // El cliente reserva para sí mismo; solo el operador o el administrador indican el cliente
    let cliente;
    if (puedeVerDetalle) cliente = clienteId;

    await crearReserva({
      computador: pc._id,
      inicio: aFechaIso(fecha, horaInicio),
      fin: aFechaIso(fecha, horaFin),
      cliente,
    });
    setPcSeleccionado(null);
    volverACargarReservas();
    setMensajeExito(`Reserva creada para el ${pc.id} (${pc.sala}) el ${fecha} de ${horaInicio} a ${horaFin}.`);
  }

  // Guarda qué PC se eligió, para que la página Detalles muestre su ficha
  function abrirDetalles(pc) {
    if (setPcActual) {
      setPcActual({ id: pc.id, sala: pc.sala });
    }
  }

  // El modal solo recibe clientes si quien reserva es operador o administrador
  let clientesDelModal;
  if (puedeVerDetalle) clientesDelModal = clientes;

  return (
    <main className="salas-container">
      <h2>Salas y computadores</h2>

      {aviso && (
        <div className="alert alert-warning alert-dismissible fade show">
          {aviso}
          <button type="button" className="btn-close" onClick={() => setAviso('')}></button>
        </div>
      )}
      {mensajeExito && (
        <div className="alert alert-success alert-dismissible fade show">
          {mensajeExito}
          <button type="button" className="btn-close" onClick={() => setMensajeExito('')}></button>
        </div>
      )}

      {/* Caja de filtros */}
      <div className="caja-filtros">
        <div className="barra-filtros">
          <input
            type="text"
            aria-label="Buscar PC por código"
            placeholder="Buscar PC (ej: PC-03)"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />

          <select aria-label="Filtrar por sala" value={filtroSala} onChange={(e) => setFiltroSala(e.target.value)}>
            <option value="todas">Todas las salas</option>
            {salas.map((sala) => (
              <option key={sala._id} value={sala.nombre}>{sala.nombre}</option>
            ))}
          </select>

          <select aria-label="Filtrar por estado" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="todos">Todos los estados</option>
            {estadosDisponibles.map((estado) => (
              <option key={estado} value={estado}>{estado.replace('_', ' ')}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Mapa de puestos: carga, error, sin resultados o las salas */}
      {cargando && <p>Cargando salas y puestos...</p>}

      {!cargando && error && (
        <div className="alert alert-danger">
          {error}{' '}
          <button type="button" className="btn btn-sm btn-outline-danger ms-2" onClick={recargar}>
            Reintentar
          </button>
        </div>
      )}

      {!cargando && !error && pcsFiltrados.length === 0 && <p>No se encontraron PCs con esos criterios.</p>}

      {!cargando && !error && pcsFiltrados.length > 0 &&
        salas.map((sala) => {
          const pcsDeSala = pcsFiltrados.filter((pc) => pc.sala === sala.nombre);
          if (pcsDeSala.length === 0) return null; // sala sin PCs que coincidan: no se muestra

          return (
            <section key={sala._id} className="sala-bloque">
              <h3>{sala.nombre}</h3>
              <div className="grilla-pcs">
                {pcsDeSala.map((pc) => (
                  <div key={`${pc.sala}-${pc.id}`} className="tarjeta-puesto-contenedor text-center">
                    {/* El color del puesto sale de su estado (clase pc-Disponible, pc-En_uso, etc.) */}
                    <div
                      className={`puesto pc-${pc.estado}`}
                      title={`${pc.id} (${pc.sala}) | Estado: ${pc.estado.replace('_', ' ')} | Motivo: ${pc.motivo}`}
                      onClick={() => manejarClickPuesto(pc)}
                      style={{ cursor: pc.estado === 'Fuera_de_servicio' ? 'not-allowed' : 'pointer' }}
                    >
                      {pc.id}
                    </div>

                    {puedeVerDetalle && (
                      <Link to="/detalles" className="link-detalle-puesto" onClick={() => abrirDetalles(pc)}>
                        Ver detalle
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        })}

      {/* Reservas del cliente */}
      {esCliente && (
        <div className="mt-4">
          {cargandoMisReservas && <p className="text-muted" role="status">Cargando tus reservas...</p>}

          {!cargandoMisReservas && errorMisReservas && (
            <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
              <span className="me-auto">No se pudieron cargar tus reservas: {errorMisReservas}</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                onClick={() => {
                  setCargandoMisReservas(true);
                  volverACargarReservas();
                }}
              >
                Reintentar
              </button>
            </div>
          )}

          {!cargandoMisReservas && !errorMisReservas && (
            <TablaReservas
              reservas={misReservas}
              esPersonal={false}
              onCancelar={cancelarPropia}
              cancelandoId={cancelandoId}
              onConfirmar={confirmarPropia}
              confirmandoLlegadaId={confirmandoLlegadaId}
            />
          )}
        </div>
      )}

      {/* Modal de reserva */}
      {pcSeleccionado && (
        <Modal_Reserva
          pc={pcSeleccionado}
          clientes={clientesDelModal}
          funcionCerrar={() => setPcSeleccionado(null)}
          funcionConfirmar={guardarReserva}
        />
      )}
    </main>
  );
}

export default Salas;
