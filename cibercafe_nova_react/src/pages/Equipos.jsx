import { useEffect, useRef, useState } from 'react';
import { obtenerSalas } from '../servicios/puestos';
import {
    TIPOS_PUESTO,
    listarEquipos,
    listarEquiposDeBaja,
    crearEquipo,
    editarEquipo,
    darDeBajaEquipo,
    } from '../servicios/equipos';
    import '../css/Sesiones.css';

    const FORMULARIO_VACIO = { codigo: '', nombre: '', sala: '', tipoPuesto: '', hardware: '' };

        function claseEstado(estado) {
        if (estado === 'Disponible') return 'badge bg-success';
        if (estado === 'En_uso') return 'badge bg-primary';
        if (estado === 'Reservado') return 'badge bg-warning text-dark';
        return 'badge bg-danger';
        }

        // Texto que se muestra para un tipo de puesto
        function textoTipo(valor) {
        const tipo = TIPOS_PUESTO.find((t) => t.valor === valor);
        if (tipo) return tipo.texto;
        return valor;
        }

        // Nombre de la sala del equipo
        function nombreSala(equipo) {
        if (equipo.sala && equipo.sala.nombre) return equipo.sala.nombre;
        return 'Sin sala';
        }

        // Fecha de baja en formato chileno
        function textoFechaBaja(equipo) {
        if (!equipo.fechaBaja) return '-';
        return new Date(equipo.fechaBaja).toLocaleString('es-CL');
        }

        // Administración de equipos (solo administrador): crear, editar y dar de baja computadores.
        function Equipos({ recargar }) {
        const [equipos, setEquipos] = useState([]);
        const [bajas, setBajas] = useState([]);
        const [salas, setSalas] = useState([]);
        const [cargando, setCargando] = useState(true);
        const [errorLista, setErrorLista] = useState('');
        const [recarga, setRecarga] = useState(0);
        const [verBajas, setVerBajas] = useState(false);

        const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
        const [editandoId, setEditandoId] = useState(null);
        const [errorFormulario, setErrorFormulario] = useState('');
        const [enviando, setEnviando] = useState(false);

        const [mensajeExito, setMensajeExito] = useState('');
        const [confirmandoId, setConfirmandoId] = useState(null);
        const [errorBaja, setErrorBaja] = useState({ id: null, mensaje: '' });
        const [dandoDeBaja, setDandoDeBaja] = useState(false);

        const campoNombreRef = useRef(null);
        const campoCodigoRef = useRef(null);

        // Pide las tres listas a la vez
        useEffect(() => {
            Promise.all([listarEquipos(), listarEquiposDeBaja(), obtenerSalas()])
            .then(([vigentes, deBaja, listaSalas]) => {
                setEquipos(vigentes);
                setBajas(deBaja);
                setSalas(listaSalas);
                setErrorLista('');
            })
            .catch((error) => setErrorLista(error.message))
            .finally(() => setCargando(false));
        }, [recarga]);

        // Vuelve a cargar las listas y también el mapa de Salas y el resto de la app
        function actualizarListas() {
            setRecarga(recarga + 1);
            if (recargar) recargar();
        }

        function reintentar() {
            setCargando(true);
            setRecarga(recarga + 1);
        }

        // Un solo manejador para todos los campos: usa el atributo name del input
        function cambiarCampo(e) {
            setFormulario({ ...formulario, [e.target.name]: e.target.value });
        }

        function limpiarFormulario() {
            setFormulario(FORMULARIO_VACIO);
            setEditandoId(null);
            setErrorFormulario('');
        }

        function empezarEdicion(equipo) {
            setMensajeExito('');
            setConfirmandoId(null);
            setErrorFormulario('');
            setEditandoId(equipo._id);

            let salaId = '';
            if (equipo.sala) salaId = equipo.sala._id;

            setFormulario({
            codigo: equipo.codigo,
            nombre: equipo.nombre,
            sala: salaId,
            tipoPuesto: equipo.tipoPuesto,
            hardware: equipo.hardware || '',
            });

            // Lleva el foco al campo Nombre para seguir con el teclado.
            // Se espera un instante (setTimeout 0) para que React termine de dibujar el formulario.
            setTimeout(() => {
            if (campoNombreRef.current) campoNombreRef.current.focus();
            }, 0);
        }

        async function guardar(e) {
            e.preventDefault();
            setMensajeExito('');

            const datos = {
            codigo: formulario.codigo.trim(),
            nombre: formulario.nombre.trim(),
            sala: formulario.sala,
            tipoPuesto: formulario.tipoPuesto,
            hardware: formulario.hardware.trim(),
            };

            if (!editandoId && !datos.codigo) return setErrorFormulario('Escribe el código del equipo (ej: PC-31).');
            if (!datos.nombre) return setErrorFormulario('Escribe el nombre del equipo.');
            if (!datos.sala) return setErrorFormulario('Selecciona la sala.');
            if (!datos.tipoPuesto) return setErrorFormulario('Selecciona el tipo de puesto.');

            setEnviando(true);
            setErrorFormulario('');
            try {
            if (editandoId) {
                const editado = await editarEquipo(editandoId, datos);
                setMensajeExito(`Equipo ${editado.codigo} actualizado.`);
            } else {
                const creado = await crearEquipo(datos);
                setMensajeExito(`Equipo ${creado.codigo} creado en estado Disponible.`);
            }
            limpiarFormulario();
            actualizarListas();
            } catch (error) {
            // El error del servidor se muestra tal cual y el formulario conserva lo escrito
            setErrorFormulario(error.message);
            } finally {
            setEnviando(false);
            }
        }

        function pedirConfirmacion(equipo) {
            setMensajeExito('');
            setErrorBaja({ id: null, mensaje: '' });
            setConfirmandoId(equipo._id);
        }

        async function confirmarBaja(equipo) {
            setDandoDeBaja(true);
            try {
            await darDeBajaEquipo(equipo._id);
            setConfirmandoId(null);
            if (editandoId === equipo._id) limpiarFormulario();
            setMensajeExito(`Equipo ${equipo.codigo} dado de baja. Ya no aparece para reservas ni sesiones.`);
            actualizarListas();
            } catch (error) {
            // Ej: 409 si tiene una sesión en curso o reservas pendientes
            setErrorBaja({ id: equipo._id, mensaje: error.message });
            setConfirmandoId(null);
            } finally {
            setDandoDeBaja(false);
            }
        }

        // Texto del botón del formulario
        let textoBoton = 'Crear equipo';
        if (editandoId) textoBoton = 'Guardar cambios';
        if (enviando) textoBoton = 'Guardando...';

        // Título del formulario
        let tituloFormulario = 'Agregar nuevo equipo';
        if (editandoId) tituloFormulario = `Editar equipo ${formulario.codigo}`;

        // Texto del botón que muestra u oculta los equipos dados de baja
        let accionBajas = 'Ver';
        if (verBajas) accionBajas = 'Ocultar';

        const listaCargada = !cargando && !errorLista;

        return (
            <div>

            {mensajeExito && (
                <div className="alert alert-success alert-dismissible fade show mb-4" role="status">
                {mensajeExito}
                <button type="button" className="btn-close" aria-label="Cerrar mensaje" onClick={() => setMensajeExito('')}></button>
                </div>
            )}

            {/* Formulario de creación / edición */}
            <div className="tarjeta-sesion">
                <div className="tarjeta-sesion-header">
                {tituloFormulario}
                </div>
                <div className="p-3">
                {errorFormulario && (
                    <div className="alert alert-danger py-2 px-3 small fw-semibold mb-3" role="alert">
                    {errorFormulario}
                    </div>
                )}
                <form onSubmit={guardar} noValidate>
                    <div className="row g-3">
                    <div className="col-12 col-md-3">
                        <label htmlFor="equipo-codigo" className="form-label small fw-bold mb-1">Código</label>
                        <input
                        id="equipo-codigo"
                        name="codigo"
                        ref={campoCodigoRef}
                        className="form-control form-control-sm"
                        placeholder="Ej: PC-31"
                        value={formulario.codigo}
                        onChange={cambiarCampo}
                        disabled={Boolean(editandoId)}
                        required
                        />
                        {editandoId && <div className="form-text">El código no se puede cambiar.</div>}
                    </div>

                    <div className="col-12 col-md-5">
                        <label htmlFor="equipo-nombre" className="form-label small fw-bold mb-1">Nombre</label>
                        <input
                        id="equipo-nombre"
                        name="nombre"
                        ref={campoNombreRef}
                        className="form-control form-control-sm"
                        placeholder="Ej: Pc 31 (General)"
                        value={formulario.nombre}
                        onChange={cambiarCampo}
                        required
                        />
                    </div>

                    <div className="col-6 col-md-2">
                        <label htmlFor="equipo-sala" className="form-label small fw-bold mb-1">Sala</label>
                        <select
                        id="equipo-sala"
                        name="sala"
                        className="form-select form-select-sm"
                        value={formulario.sala}
                        onChange={cambiarCampo}
                        required
                        >
                        <option value="">Selecciona</option>
                        {salas.map((s) => (
                            <option key={s._id} value={s._id}>{s.nombre}</option>
                        ))}
                        </select>
                    </div>

                    <div className="col-6 col-md-2">
                        <label htmlFor="equipo-tipo" className="form-label small fw-bold mb-1">Tipo de puesto</label>
                        <select
                        id="equipo-tipo"
                        name="tipoPuesto"
                        className="form-select form-select-sm"
                        value={formulario.tipoPuesto}
                        onChange={cambiarCampo}
                        required
                        >
                        <option value="">Selecciona</option>
                        {TIPOS_PUESTO.map((t) => (
                            <option key={t.valor} value={t.valor}>{t.texto}</option>
                        ))}
                        </select>
                    </div>

                    <div className="col-12">
                        <label htmlFor="equipo-hardware" className="form-label small fw-bold mb-1">Hardware (opcional)</label>
                        <input
                        id="equipo-hardware"
                        name="hardware"
                        className="form-control form-control-sm"
                        placeholder="Ej: Intel i5 12400, 16GB RAM, GTX 1660"
                        value={formulario.hardware}
                        onChange={cambiarCampo}
                        />
                    </div>

                    <div className="col-12 d-flex flex-wrap justify-content-end gap-2">
                        {editandoId && (
                        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={limpiarFormulario}>
                            Cancelar edición
                        </button>
                        )}
                        <button type="submit" className="btn btn-primary btn-sm fw-bold px-4" disabled={enviando}>
                        {textoBoton}
                        </button>
                    </div>
                    </div>
                </form>
                </div>
            </div>

            {/* Lista de equipos vigentes */}
            <div className="tarjeta-sesion">
                <div className="tarjeta-sesion-header">
                Equipos vigentes {listaCargada && `(${equipos.length})`}
                </div>

                {cargando && <p className="p-3 mb-0 text-muted" role="status">Cargando equipos...</p>}

                {!cargando && errorLista && (
                <div className="p-3">
                    <div className="alert alert-danger mb-2" role="alert">{errorLista}</div>
                    <button type="button" className="btn btn-outline-secondary btn-sm" onClick={reintentar}>
                    Reintentar
                    </button>
                </div>
                )}

                {listaCargada && equipos.length === 0 && (
                <p className="p-3 mb-0 text-muted">No hay equipos registrados. Crea el primero con el formulario.</p>
                )}

                {listaCargada && equipos.length > 0 && (
                <ul className="list-group list-group-flush">
                    {equipos.map((equipo) => (
                    <li key={equipo._id} className="list-group-item">
                        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                        <div className="me-auto">
                            <span className="fw-bold">{equipo.codigo}</span> · {equipo.nombre}
                            <div className="small text-secondary">
                            {nombreSala(equipo)} · {textoTipo(equipo.tipoPuesto)} ·{' '}
                            <span className={claseEstado(equipo.estado)}>{equipo.estado.replace('_', ' ')}</span>
                            </div>
                        </div>

                        {/* Pregunta de confirmación antes de dar de baja */}
                        {confirmandoId === equipo._id && (
                            <div className="d-flex flex-wrap align-items-center gap-2">
                            <span className="small fw-semibold">¿Dar de baja {equipo.codigo}?</span>
                            <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => confirmarBaja(equipo)}
                                disabled={dandoDeBaja}
                            >
                                {dandoDeBaja ? 'Dando de baja...' : 'Sí, dar de baja'}
                            </button>
                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setConfirmandoId(null)}>
                                No
                            </button>
                            </div>
                        )}

                        {confirmandoId !== equipo._id && (
                            <div className="d-flex gap-2">
                            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => empezarEdicion(equipo)}>
                                Editar
                            </button>
                            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => pedirConfirmacion(equipo)}>
                                Dar de baja
                            </button>
                            </div>
                        )}
                        </div>

                        {errorBaja.id === equipo._id && (
                        <div className="alert alert-danger py-1 px-2 small mt-2 mb-0" role="alert">
                            {errorBaja.mensaje}
                        </div>
                        )}
                    </li>
                    ))}
                </ul>
                )}
            </div>

            {/* Equipos dados de baja (solo consulta) */}
            {listaCargada && (
                <div className="mb-4">
                <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    aria-expanded={verBajas}
                    onClick={() => setVerBajas(!verBajas)}
                >
                    {accionBajas} equipos dados de baja ({bajas.length})
                </button>

                {verBajas && (
                    <div className="tarjeta-sesion mt-3">
                    <div className="tarjeta-sesion-header">Equipos dados de baja</div>
                    {bajas.length === 0 && <p className="p-3 mb-0 text-muted">No hay equipos dados de baja.</p>}

                    {bajas.length > 0 && (
                        <ul className="list-group list-group-flush">
                        {bajas.map((equipo) => (
                            <li key={equipo._id} className="list-group-item">
                            <span className="fw-bold">{equipo.codigo}</span> · {equipo.nombre}
                            <div className="small text-secondary">
                                {nombreSala(equipo)} · dado de baja el {textoFechaBaja(equipo)}
                            </div>
                            </li>
                        ))}
                        </ul>
                    )}
                    </div>
                )}
                </div>
            )}
            </div>
        );
        }

    export default Equipos;