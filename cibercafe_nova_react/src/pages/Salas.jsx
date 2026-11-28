import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import '../css/Salas.css';
import '../css/Sesiones.css';
import Modal_Reserva from '../components/Modal_reserva';
import TablaReservas from '../components/TablaReservas';
import { useAuth } from '../context/authContexto';
import { aFechaIso, cancelarReserva, crearReserva, obtenerClientes, obtenerReservas } from '../servicios/reservas';

function Salas({ salas, listaPcs, cargando, error, recargar, setPcActual }) {
  const { usuario } = useAuth();
  const puedeVerDetalle = usuario?.rol === 'operador' || usuario?.rol === 'administrador';
  const esCliente = usuario?.rol === 'cliente';
  const [pcSeleccionado, setPcSeleccionado] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [misReservas, setMisReservas] = useState([]);
  const [cargandoMisReservas, setCargandoMisReservas] = useState(true);
  const [errorMisReservas, setErrorMisReservas] = useState('');
  const [recargaReservas, setRecargaReservas] = useState(0);
  const [cancelandoId, setCancelandoId] = useState(null);
  const [aviso, setAviso] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroSala, setFiltroSala] = useState('todas');

  const estadosDisponibles = [...new Set(listaPcs.map((pc) => pc.estado))];

  // Filtro simultaneo por buscador de texto, sala y estado
  const pcsFiltrados = listaPcs.filter((pc) => {
    const coincideTexto = pc.id.toLowerCase().includes(busqueda.trim().toLowerCase());
    const coincideEstado = filtroEstado === 'todos' || pc.estado === filtroEstado;
    const coincideSala = filtroSala === 'todas' || pc.sala === filtroSala;
    return coincideTexto && coincideEstado && coincideSala;
  });

  useEffect(() => {
    if (!puedeVerDetalle) return;
    let activo = true;
    obtenerClientes()
      .then((datos) => activo && setClientes(datos))
      .catch((err) => console.error('No se pudieron cargar los clientes:', err.message));
    return () => {
      activo = false;
    };
  }, [puedeVerDetalle]);

  useEffect(() => {
    if (!esCliente) return;
    let activo = true;
    obtenerReservas({ orden: 'asc' })
      .then((datos) => {
        if (!activo) return;
        setMisReservas(datos);
        setErrorMisReservas('');
      })
      .catch((err) => activo && setErrorMisReservas(err.message))
      .finally(() => activo && setCargandoMisReservas(false));
    return () => {
      activo = false;
    };
  }, [esCliente, recargaReservas]);

  const cancelarPropia = async (reserva) => {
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
      setRecargaReservas((n) => n + 1);
    }
  };

  // Al hacer clic en un puesto verde, amarillo o rojo abrimos el modal
  const manejarClickPuesto = (pc) => {
    setMensajeExito('');
    if (pc.estado === 'Fuera_de_servicio') {
      setAviso(`El ${pc.id} (${pc.sala}) se encuentra fuera de servicio por problemas técnicos.`);
      return;
    }
    if (!usuario) {
      setAviso('Inicia sesión para reservar un puesto.');
      return;
    }
    setAviso('');
    setPcSeleccionado(pc);
  };

  const guardarReserva = async (pc, fecha, horaInicio, horaFin, clienteId) => {
    await crearReserva({
      computador: pc._id,
      inicio: aFechaIso(fecha, horaInicio),
      fin: aFechaIso(fecha, horaFin),
      cliente: puedeVerDetalle ? clienteId : undefined,
    });
    setPcSeleccionado(null);
    setRecargaReservas((n) => n + 1);
    setMensajeExito(`Reserva creada para el ${pc.id} (${pc.sala}) el ${fecha} de ${horaInicio} a ${horaFin}.`);
  };

  // Abrir la ficha tecnica en detalles
  const abrirDetalles = (pc) => {
    if (setPcActual) {
      setPcActual({ id: pc.id, sala: pc.sala });
    }
  };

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

      {/* Grilla dividida por sala */}
      {cargando ? (
        <p>Cargando salas y puestos...</p>
      ) : error ? (
        <div className="alert alert-danger">
          {error}{' '}
          <button type="button" className="btn btn-sm btn-outline-danger ms-2" onClick={recargar}>
            Reintentar
          </button>
        </div>
      ) : pcsFiltrados.length === 0 ? (
        <p>No se encontraron PCs con esos criterios.</p>
      ) : (
        salas.map(({ _id, nombre: sala }) => {
          const pcsDeSala = pcsFiltrados.filter((pc) => pc.sala === sala);
          if (pcsDeSala.length === 0) return null;

          return (
            <section key={_id} className="sala-bloque">
              <h3>{sala}</h3>
              <div className="grilla-pcs">
                {pcsDeSala.map((pc) => (
                  <div key={`${pc.sala}-${pc.id}`} className="tarjeta-puesto-contenedor text-center">
                    <div
                      className={`puesto pc-${pc.estado}`}
                      title={`${pc.id} (${pc.sala}) | Estado: ${pc.estado.replace('_', ' ')} | Motivo: ${pc.motivo}`}
                      onClick={() => manejarClickPuesto(pc)}
                      style={{ cursor: pc.estado !== 'Fuera_de_servicio' ? 'pointer' : 'not-allowed' }}
                    >
                      {pc.id}
                    </div>

                    {puedeVerDetalle && (
                      <Link
                        to="/detalles"
                        className="link-detalle-puesto"
                        onClick={() => abrirDetalles(pc)}
                      >
                        Ver detalle
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        })
      )}

      {esCliente && (
        <div className="mt-4">
          {cargandoMisReservas ? (
            <p className="text-muted" role="status">Cargando tus reservas...</p>
          ) : errorMisReservas ? (
            <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
              <span className="me-auto">No se pudieron cargar tus reservas: {errorMisReservas}</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                onClick={() => {
                  setCargandoMisReservas(true);
                  setRecargaReservas((n) => n + 1);
                }}
              >
                Reintentar
              </button>
            </div>
          ) : (
            <TablaReservas
              reservas={misReservas}
              esPersonal={false}
              onCancelar={cancelarPropia}
              cancelandoId={cancelandoId}
            />
          )}
        </div>
      )}

      {/* Modal de reserva interactivo */}
      {pcSeleccionado && (
        <Modal_Reserva
          pc={pcSeleccionado}
          clientes={puedeVerDetalle ? clientes : undefined}
          funcionCerrar={() => setPcSeleccionado(null)}
          funcionConfirmar={guardarReserva}
        />
      )}
    </main>
  );
}

export default Salas;