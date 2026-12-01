import { useEffect, useState } from 'react';
import { cambiarTarifa, listarTarifas } from '../../servicios/admin';
import { formatearPesos } from '../../servicios/sesiones';

    const TIPOS = [
    { valor: 'general', texto: 'General' },
    { valor: 'gaming', texto: 'Gaming' },
    { valor: 'grupos', texto: 'Grupos' },
    ];

    // Pestaña Tarifas: precio por hora de cada tipo de puesto.
    function AdminTarifas({ recargar }) {
    // Lista de tarifas vigentes
    const [tarifas, setTarifas] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [recarga, setRecarga] = useState(0);

    // Cambio de precio
    const [editando, setEditando] = useState(null);
    const [precio, setPrecio] = useState('');
    const [confirmando, setConfirmando] = useState(false);
    const [errorCambio, setErrorCambio] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [exito, setExito] = useState('');

    // Pide las tarifas al servidor al abrir la pestaña y cada vez que cambia "recarga"
    useEffect(() => {
        listarTarifas()
        .then((lista) => {
            setTarifas(lista);
            setError('');
        })
        .catch((err) => setError(err.message))
        .finally(() => setCargando(false));
    }, [recarga]);

    function volverACargar() {
        setRecarga(recarga + 1);
    }

    // Busca la tarifa vigente de un tipo de puesto
    function tarifaDe(tipo) {
        return tarifas.find((t) => t.tipoPuesto === tipo);
    }

    function empezarCambio(tipo) {
        const actual = tarifaDe(tipo);
        setExito('');
        setErrorCambio('');
        setConfirmando(false);
        setEditando(tipo);
        setPrecio(actual ? String(actual.precioPorHora) : '');
    }

    function cancelarCambio() {
        setEditando(null);
        setConfirmando(false);
        setErrorCambio('');
    }

    // Revisar el precio escrito y pedir confirmación (es una acción crítica)
    function revisarPrecio(e) {
        e.preventDefault();
        const valor = Number(precio);
        if (!Number.isInteger(valor) || valor <= 0) {
        setErrorCambio('El precio debe ser un número entero mayor que 0.');
        return;
        }
        setErrorCambio('');
        setConfirmando(true);
    }

    // El administrador confirmó, se envía al servidor
    async function confirmarCambio() {
        setEnviando(true);
        try {
        const nueva = await cambiarTarifa(editando, Number(precio));
        setExito(`Tarifa ${editando} actualizada a ${formatearPesos(nueva.precioPorHora)} por hora. Aplica a las sesiones nuevas.`);
        cancelarCambio();
        volverACargar();
        if (recargar) recargar(); // los precios que muestra Salas también cambian
        } catch (err) {
        setErrorCambio(err.message);
        setConfirmando(false);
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
            <div className="tarjeta-sesion-header">Tarifas vigentes por tipo de puesto</div>

            {cargando && <p className="p-3 mb-0 text-muted" role="status">Cargando tarifas...</p>}

            {!cargando && error && (
            <div className="p-3">
                <div className="alert alert-danger mb-2" role="alert">{error}</div>
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={volverACargar}>
                Reintentar
                </button>
            </div>
            )}

            {!cargando && !error && (
            <ul className="list-group list-group-flush">
                {TIPOS.map((tipo) => {
                const tarifa = tarifaDe(tipo.valor);
                return (
                    <li key={tipo.valor} className="list-group-item">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                        <div className="me-auto">
                        <span className="fw-bold">{tipo.texto}</span>
                        <div className="small text-secondary">
                            {tarifa
                            ? `${formatearPesos(tarifa.precioPorHora)} por hora · vigente desde ${new Date(tarifa.vigenteDesde).toLocaleString('es-CL')}`
                            : 'Sin tarifa definida'}
                        </div>
                        </div>
                        {editando !== tipo.valor && (
                        <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => empezarCambio(tipo.valor)}>
                            Cambiar precio
                        </button>
                        )}
                    </div>

                    {/* Formulario del cambio, solo en el tipo que se está editando */}
                    {editando === tipo.valor && (
                        <form className="mt-3" onSubmit={revisarPrecio} noValidate>
                        {errorCambio && (
                            <div className="alert alert-danger py-1 px-2 small mb-2" role="alert">{errorCambio}</div>
                        )}
                        <div className="d-flex flex-wrap align-items-end gap-2">
                            <div>
                            <label htmlFor={`tarifa-${tipo.valor}`} className="form-label small fw-bold mb-1">
                                Nuevo precio por hora (CLP)
                            </label>
                            <input
                                id={`tarifa-${tipo.valor}`}
                                type="number"
                                min="1"
                                className="form-control form-control-sm"
                                value={precio}
                                onChange={(e) => setPrecio(e.target.value)}
                                disabled={confirmando}
                                required
                            />
                            </div>

                            {!confirmando && (
                            <>
                                <button type="submit" className="btn btn-primary btn-sm fw-bold">Guardar</button>
                                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={cancelarCambio}>
                                Cancelar
                                </button>
                            </>
                            )}

                            {confirmando && (
                            <>
                                <span className="small fw-semibold">¿Cambiar a {formatearPesos(Number(precio))} por hora?</span>
                                <button type="button" className="btn btn-danger btn-sm fw-bold" onClick={confirmarCambio} disabled={enviando}>
                                {enviando ? 'Guardando...' : 'Sí, cambiar'}
                                </button>
                                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setConfirmando(false)}>
                                No
                                </button>
                            </>
                            )}
                        </div>
                        </form>
                    )}
                    </li>
                );
                })}
            </ul>
            )}
        </div>
        <p className="small text-secondary">
            Al cambiar un precio se guarda una tarifa nueva y la anterior queda en el historial. Las sesiones ya iniciadas
            mantienen el precio con que empezaron.
        </p>
        </>
    );
}

export default AdminTarifas;