import { useEffect, useState } from 'react';
import { crearSala, editarSala, listarSalas } from '../../servicios/admin';

// Pestaña Salas: crear y editar salas.
function AdminSalas({ recargar }) {
  // Lista de salas
    const [salas, setSalas] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [recarga, setRecarga] = useState(0);

  // Formulario (sirve para crear y para editar)
    const [nombre, setNombre] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [editandoId, setEditandoId] = useState(null);
    const [errorFormulario, setErrorFormulario] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [exito, setExito] = useState('');

  // Pide las salas al servidor al abrir la pestaña y cada vez que cambia "recarga"
    useEffect(() => {
    listarSalas()
        .then((lista) => {
        setSalas(lista);
        setError('');
        })
        .catch((err) => setError(err.message))
        .finally(() => setCargando(false));
    }, [recarga]);

    function volverACargar() {
    setRecarga(recarga + 1);
    }

    function limpiarFormulario() {
    setNombre('');
    setDescripcion('');
    setEditandoId(null);
    setErrorFormulario('');
    }

  // Copia los datos de la sala al formulario para editarla
    function empezarEdicion(sala) {
    setExito('');
    setErrorFormulario('');
    setEditandoId(sala._id);
    setNombre(sala.nombre);
    setDescripcion(sala.descripcion || '');
    }

    async function guardar(e) {
    e.preventDefault();
    setExito('');

    if (!nombre.trim()) {
        setErrorFormulario('Escribe el nombre de la sala.');
        return;
    }

    const datos = { nombre: nombre.trim(), descripcion: descripcion.trim() };
    setEnviando(true);
    setErrorFormulario('');
    try {
        if (editandoId) {
        const sala = await editarSala(editandoId, datos);
        setExito(`Sala "${sala.nombre}" actualizada.`);
        } else {
        const sala = await crearSala(datos);
        setExito(`Sala "${sala.nombre}" creada. Ya puedes asignarle equipos.`);
        }
        limpiarFormulario();
        volverACargar();
        if (recargar) recargar();
    } catch (err) {
      // 409 si ya existe una sala con ese nombre
        setErrorFormulario(err.message);
    } finally {
        setEnviando(false);
    }
    }

    return (
    <>
        {exito && (
        <div className="alert alert-success" role="status">
            {exito}
        </div>
        )}

        <div className="tarjeta-sesion">
        <div className="tarjeta-sesion-header">{editandoId ? `Editar sala ${nombre}` : 'Agregar nueva sala'}</div>
        <form className="p-3" onSubmit={guardar} noValidate>
            {errorFormulario && (
            <div className="alert alert-danger py-2 px-3 small fw-semibold" role="alert">
                {errorFormulario}
            </div>
            )}
            <div className="row g-3">
            <div className="col-12 col-md-4">
                <label htmlFor="sala-nombre" className="form-label small fw-bold mb-1">Nombre</label>
                <input
                id="sala-nombre"
                className="form-control form-control-sm"
                placeholder="Ej: Sala VIP"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                />
            </div>
            <div className="col-12 col-md-8">
                <label htmlFor="sala-descripcion" className="form-label small fw-bold mb-1">Descripción (opcional)</label>
                <input
                id="sala-descripcion"
                className="form-control form-control-sm"
                placeholder="Ej: Sala con equipos de alto rendimiento"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                />
            </div>
            <div className="col-12 d-flex flex-wrap justify-content-end gap-2">
                {editandoId && (
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={limpiarFormulario}>
                    Cancelar edición
                </button>
                )}
                <button type="submit" className="btn btn-primary btn-sm fw-bold px-4" disabled={enviando}>
                {enviando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Crear sala'}
                </button>
            </div>
            </div>
        </form>
        </div>

        <div className="tarjeta-sesion">
        <div className="tarjeta-sesion-header">Salas ({salas.length})</div>

        {cargando && <p className="p-3 mb-0 text-muted" role="status">Cargando salas...</p>}

        {!cargando && error && (
            <div className="p-3">
            <div className="alert alert-danger mb-2" role="alert">{error}</div>
            <button type="button" className="btn btn-sm btn-outline-danger" onClick={volverACargar}>
                Reintentar
            </button>
            </div>
        )}

        {!cargando && !error && salas.length === 0 && (
            <p className="p-3 mb-0 text-muted">No hay salas registradas. Crea la primera con el formulario.</p>
        )}

        {!cargando && !error && salas.length > 0 && (
            <ul className="list-group list-group-flush">
            {salas.map((sala) => (
                <li key={sala._id} className="list-group-item d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div className="me-auto">
                    <span className="fw-bold">{sala.nombre}</span>
                    {sala.descripcion && <div className="small text-secondary">{sala.descripcion}</div>}
                </div>
                <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => empezarEdicion(sala)}>
                    Editar
                </button>
                </li>
            ))}
            </ul>
        )}
        </div>
        <p className="small text-secondary">Las salas no se eliminan, para conservar sus equipos y su historial de uso.</p>
    </>
    );
}

export default AdminSalas;