import { useState } from 'react';
import AdminCuentas from '../components/admin/AdminCuentas';
import AdminSalas from '../components/admin/AdminSalas';
import AdminTarifas from '../components/admin/AdminTarifas';
import Equipos from './Equipos';
import '../css/Sesiones.css';

// Pestañas de la página: id interno, texto del botón y descripción que se muestra arriba
const SECCIONES = [
    { id: 'equipos', texto: 'Equipos', descripcion: 'Crea, edita y da de baja los computadores del local.' },
    { id: 'salas', texto: 'Salas', descripcion: 'Crea y edita las salas donde se ubican los equipos.' },
    { id: 'tarifas', texto: 'Tarifas', descripcion: 'Define el precio por hora de cada tipo de puesto.' },
    { id: 'cuentas', texto: 'Cuentas', descripcion: 'Crea cuentas y gestiona roles, estado y contraseñas.' },
];

// Administración: equipos, salas, tarifas y cuentas en una sola página.
function Administracion({ recargar }) {
    const [seccion, setSeccion] = useState('equipos');
    const actual = SECCIONES.find((s) => s.id === seccion);

    return (
    <main className="sesiones-container">
        <div className="mb-3">
        <h2 className="fw-bold mb-1">Administración</h2>
        <p className="text-secondary mb-0">{actual.descripcion}</p>
        </div>

      {/* Botones de las pestañas */}
        <div className="nav nav-tabs mb-4 flex-nowrap overflow-auto">
        {SECCIONES.map((s) => (
            <button
            key={s.id}
            type="button"
            className={`nav-link text-nowrap ${seccion === s.id ? 'active fw-bold' : ''}`}
            aria-current={seccion === s.id ? 'page' : undefined}
            onClick={() => setSeccion(s.id)}
            >
            {s.texto}
            </button>
        ))}
        </div>

      {/* Contenido de la pestaña abierta */}
        {seccion === 'equipos' && <Equipos recargar={recargar} incrustado />}
        {seccion === 'salas' && <AdminSalas recargar={recargar} />}
        {seccion === 'tarifas' && <AdminTarifas recargar={recargar} />}
        {seccion === 'cuentas' && <AdminCuentas />}
    </main>
  );
}

export default Administracion;