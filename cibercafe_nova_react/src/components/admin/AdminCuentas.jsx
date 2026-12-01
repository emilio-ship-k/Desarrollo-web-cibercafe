import { useEffect, useState } from 'react';
import { useAuth } from '../../context/authContexto';
    import {
    ROLES,
    cambiarEstadoCuenta,
    cambiarRolCuenta,
    crearCuenta,
    listarCuentas,
    restablecerPasswordCuenta,
    } from '../../servicios/admin';

    const LARGO_MIN = 8;

    // Devuelve el nombre del rol para mostrar
    function textoRol(valor) {
    const rol = ROLES.find((r) => r.valor === valor);
    return rol ? rol.texto : valor;
    }

    // Pestaña Cuentas: crear cuentas, cambiar rol, activar o desactivar y restablecer contraseña.
    function AdminCuentas() {
    const { usuario: yo } = useAuth();

    const [cuentas, setCuentas] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [recarga, setRecarga] = useState(0);

    // Filtros (se aplican en pantalla, sin volver a consultar al servidor)
    const [buscar, setBuscar] = useState('');
    const [filtroRol, setFiltroRol] = useState('');

    // Formulario para crear una cuenta
    const [nombre, setNombre] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [rol, setRol] = useState('operador');
    const [errorFormulario, setErrorFormulario] = useState('');
    const [enviando, setEnviando] = useState(false);

    // Acción abierta sobre una cuenta: cuál cuenta, qué acción y el valor escrito
    const [cuentaAbierta, setCuentaAbierta] = useState(null);
    const [tipoAccion, setTipoAccion] = useState('');
    const [valorAccion, setValorAccion] = useState('');
    const [errorAccion, setErrorAccion] = useState('');
    const [trabajando, setTrabajando] = useState(false);

    const [exito, setExito] = useState('');

    // Pide todas las cuentas al abrir la pestaña y cada vez que cambia "recarga"
    useEffect(() => {
        listarCuentas()
        .then((lista) => {
            setCuentas(lista);
            setError('');
        })
        .catch((err) => setError(err.message))
        .finally(() => setCargando(false));
    }, [recarga]);

    function volverACargar() {
        setRecarga(recarga + 1);
    }

    // Cuentas que se muestran según el buscador y el filtro de rol
    const texto = buscar.trim().toLowerCase();
    const cuentasFiltradas = cuentas.filter((cuenta) => {
        const coincideTexto =
        cuenta.nombre.toLowerCase().includes(texto) || cuenta.email.toLowerCase().includes(texto);
        const coincideRol = filtroRol === '' || cuenta.rol === filtroRol;
        return coincideTexto && coincideRol;
    });

    async function crear(e) {
        e.preventDefault();
        setExito('');

        if (!nombre.trim()) {
        setErrorFormulario('Escribe el nombre.');
        return;
        }
        if (!email.includes('@') || !email.includes('.')) {
        setErrorFormulario('Escribe un correo válido.');
        return;
        }
        if (password.length < LARGO_MIN) {
        setErrorFormulario(`La contraseña debe tener al menos ${LARGO_MIN} caracteres.`);
        return;
        }

        setEnviando(true);
        setErrorFormulario('');
        try {
        const nueva = await crearCuenta({ nombre: nombre.trim(), email: email.trim(), password, rol });
        setExito(`Cuenta de ${textoRol(nueva.rol).toLowerCase()} creada para ${nueva.email}.`);
        setNombre('');
        setEmail('');
        setPassword('');
        setRol('operador');
        volverACargar();
        } catch (err) {
        // 409 si el correo ya está registrado
        setErrorFormulario(err.message);
        } finally {
        setEnviando(false);
        }
    }

    // Abre el recuadro de una acción bajo la cuenta
    function abrirAccion(cuenta, tipo) {
        setExito('');
        setErrorAccion('');
        setCuentaAbierta(cuenta.id);
        setTipoAccion(tipo);
        setValorAccion(tipo === 'rol' ? cuenta.rol : '');
    }

    function cerrarAccion() {
        setCuentaAbierta(null);
        setTipoAccion('');
        setValorAccion('');
        setErrorAccion('');
    }

    // Ejecuta la acción abierta sobre la cuenta
    async function confirmarAccion(cuenta) {
        if (tipoAccion === 'password' && valorAccion.length < LARGO_MIN) {
        setErrorAccion(`La contraseña debe tener al menos ${LARGO_MIN} caracteres.`);
        return;
        }

        setTrabajando(true);
        setErrorAccion('');
        try {
        if (tipoAccion === 'rol') {
            await cambiarRolCuenta(cuenta.id, valorAccion);
            setExito(`${cuenta.nombre} ahora es ${textoRol(valorAccion).toLowerCase()}.`);
        }
        if (tipoAccion === 'estado') {
            await cambiarEstadoCuenta(cuenta.id, !cuenta.activo);
            setExito(`Cuenta de ${cuenta.nombre} ${cuenta.activo ? 'desactivada' : 'activada'}.`);
        }
        if (tipoAccion === 'password') {
            await restablecerPasswordCuenta(cuenta.id, valorAccion);
            setExito(`Contraseña de ${cuenta.nombre} restablecida. Si estaba bloqueada, ya puede iniciar sesión.`);
        }
        cerrarAccion();
        volverACargar();
        } catch (err) {
        setErrorAccion(err.message);
        } finally {
        setTrabajando(false);
        }
    }

    function estaBloqueada(cuenta) {
        return cuenta.bloqueadoHasta && new Date(cuenta.bloqueadoHasta) > new Date();
    }

    return (
        <>
        {exito && (
            <div className="alert alert-success" role="status">
            {exito}
            </div>
        )}

        {/* Crear cuenta */}
        <div className="tarjeta-sesion">
            <div className="tarjeta-sesion-header">Crear cuenta</div>
            <form className="p-3" onSubmit={crear} noValidate>
            {errorFormulario && (
                <div className="alert alert-danger py-2 px-3 small fw-semibold" role="alert">{errorFormulario}</div>
            )}
            <div className="row g-3">
                <div className="col-12 col-md-3">
                <label htmlFor="cuenta-nombre" className="form-label small fw-bold mb-1">Nombre</label>
                <input id="cuenta-nombre" className="form-control form-control-sm" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
                </div>
                <div className="col-12 col-md-3">
                <label htmlFor="cuenta-email" className="form-label small fw-bold mb-1">Correo</label>
                <input id="cuenta-email" type="email" className="form-control form-control-sm" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="col-12 col-md-3">
                <label htmlFor="cuenta-password" className="form-label small fw-bold mb-1">Contraseña inicial</label>
                <input
                    id="cuenta-password"
                    type="password"
                    autoComplete="new-password"
                    className="form-control form-control-sm"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                />
                <div className="form-text">Mínimo {LARGO_MIN} caracteres.</div>
                </div>
                <div className="col-12 col-md-3">
                <label htmlFor="cuenta-rol" className="form-label small fw-bold mb-1">Rol</label>
                <select id="cuenta-rol" className="form-select form-select-sm" value={rol} onChange={(e) => setRol(e.target.value)}>
                    {ROLES.map((r) => (
                    <option key={r.valor} value={r.valor}>{r.texto}</option>
                    ))}
                </select>
                </div>
                <div className="col-12 d-flex justify-content-end">
                <button type="submit" className="btn btn-primary btn-sm fw-bold px-4" disabled={enviando}>
                    {enviando ? 'Creando...' : 'Crear cuenta'}
                </button>
                </div>
            </div>
            </form>
        </div>

        {/* Lista de cuentas */}
        <div className="tarjeta-sesion">
            <div className="tarjeta-sesion-header">Cuentas ({cuentasFiltradas.length})</div>

            <div className="p-3 border-bottom">
            <div className="row g-2">
                <div className="col-12 col-md-6">
                <label htmlFor="cuentas-buscar" className="form-label small fw-bold mb-1">Buscar por nombre o correo</label>
                <input id="cuentas-buscar" className="form-control form-control-sm" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
                </div>
                <div className="col-12 col-md-3">
                <label htmlFor="cuentas-rol" className="form-label small fw-bold mb-1">Rol</label>
                <select id="cuentas-rol" className="form-select form-select-sm" value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)}>
                    <option value="">Todos</option>
                    {ROLES.map((r) => (
                    <option key={r.valor} value={r.valor}>{r.texto}</option>
                    ))}
                </select>
                </div>
            </div>
            </div>

            {cargando && <p className="p-3 mb-0 text-muted" role="status">Cargando cuentas...</p>}

            {!cargando && error && (
            <div className="p-3">
                <div className="alert alert-danger mb-2" role="alert">{error}</div>
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={volverACargar}>
                Reintentar
                </button>
            </div>
            )}

            {!cargando && !error && cuentasFiltradas.length === 0 && (
            <p className="p-3 mb-0 text-muted">No hay cuentas que coincidan con la búsqueda.</p>
            )}

            {!cargando && !error && cuentasFiltradas.length > 0 && (
            <ul className="list-group list-group-flush">
                {cuentasFiltradas.map((cuenta) => {
                const esYo = yo && cuenta.id === yo.id;
                const estaAbierta = cuentaAbierta === cuenta.id;

                return (
                    <li key={cuenta.id} className="list-group-item">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                        <div className="me-auto">
                        <span className="fw-bold">{cuenta.nombre}</span>
                        {esYo && <span className="badge bg-info text-dark ms-2">Tú</span>}
                        <div className="small text-secondary">
                            {cuenta.email} · {textoRol(cuenta.rol)} ·{' '}
                            <span className={cuenta.activo ? 'text-success fw-semibold' : 'text-danger fw-semibold'}>
                            {cuenta.activo ? 'Activa' : 'Desactivada'}
                            </span>
                            {estaBloqueada(cuenta) && <span className="text-warning fw-semibold"> · Bloqueada por intentos fallidos</span>}
                        </div>
                        </div>

                        {/* Botones. El administrador no puede cambiar su propio rol ni desactivarse (regla del backend) */}
                        {!estaAbierta && (
                        <div className="d-flex flex-wrap gap-2">
                            {!esYo && (
                            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => abrirAccion(cuenta, 'rol')}>
                                Cambiar rol
                            </button>
                            )}
                            {!esYo && (
                            <button
                                type="button"
                                className={`btn btn-sm ${cuenta.activo ? 'btn-outline-danger' : 'btn-outline-success'}`}
                                onClick={() => abrirAccion(cuenta, 'estado')}
                            >
                                {cuenta.activo ? 'Desactivar' : 'Activar'}
                            </button>
                            )}
                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => abrirAccion(cuenta, 'password')}>
                            Restablecer contraseña
                            </button>
                        </div>
                        )}
                    </div>

                    {/* Recuadro de la acción abierta */}
                    {estaAbierta && (
                        <div className="mt-3 p-2 border rounded-2 bg-light">
                        {errorAccion && <div className="alert alert-danger py-1 px-2 small mb-2" role="alert">{errorAccion}</div>}
                        <div className="d-flex flex-wrap align-items-end gap-2">
                            {tipoAccion === 'rol' && (
                            <div>
                                <label htmlFor={`rol-${cuenta.id}`} className="form-label small fw-bold mb-1">Nuevo rol</label>
                                <select
                                id={`rol-${cuenta.id}`}
                                className="form-select form-select-sm"
                                value={valorAccion}
                                onChange={(e) => setValorAccion(e.target.value)}
                                >
                                {ROLES.map((r) => (
                                    <option key={r.valor} value={r.valor}>{r.texto}</option>
                                ))}
                                </select>
                            </div>
                            )}

                            {tipoAccion === 'estado' && (
                            <span className="small fw-semibold">
                                {cuenta.activo
                                ? `¿Desactivar la cuenta de ${cuenta.nombre}? No podrá iniciar sesión.`
                                : `¿Activar la cuenta de ${cuenta.nombre}?`}
                            </span>
                            )}

                            {tipoAccion === 'password' && (
                            <div>
                                <label htmlFor={`pass-${cuenta.id}`} className="form-label small fw-bold mb-1">Nueva contraseña</label>
                                <input
                                id={`pass-${cuenta.id}`}
                                type="password"
                                autoComplete="new-password"
                                className="form-control form-control-sm"
                                value={valorAccion}
                                onChange={(e) => setValorAccion(e.target.value)}
                                />
                            </div>
                            )}

                            <button
                            type="button"
                            className={tipoAccion === 'estado' && cuenta.activo ? 'btn btn-sm fw-bold btn-danger' : 'btn btn-sm fw-bold btn-primary'}
                            onClick={() => confirmarAccion(cuenta)}
                            disabled={trabajando}
                            >
                            {trabajando ? 'Guardando...' : tipoAccion === 'estado' ? 'Sí, confirmar' : 'Guardar'}
                            </button>
                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={cerrarAccion}>
                            Cancelar
                            </button>
                        </div>
                        </div>
                    )}
                    </li>
                );
                })}
            </ul>
            )}
        </div>
        </>
    );
    }

export default AdminCuentas;