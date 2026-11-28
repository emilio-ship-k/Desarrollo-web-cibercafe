import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authContexto';
import '../css/Registro.css';

const LARGO_MIN_PASSWORD = 8;

function Registro() {
  const { usuario, cargando, registrar } = useAuth();
  const navegar = useNavigate();

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [acepta, setAcepta] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (!cargando && usuario) return <Navigate to="/" replace />;

  const manejarRegistro = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < LARGO_MIN_PASSWORD) {
      setError(`La contraseña debe tener al menos ${LARGO_MIN_PASSWORD} caracteres`);
      return;
    }
    if (password !== confirmacion) {
      setError('Las contraseñas no coinciden');
      return;
    }

    setEnviando(true);
    try {
      await registrar(nombre, email, password);
      navegar('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="container my-4 flex-grow-1">
      <nav className="registro-nav">
        <Link to="/">Inicio</Link>
      </nav>

      <section className="detalles">
        <h2>Crear cuenta</h2>
        <p>Regístrate como cliente para reservar puestos en Cibercafé Nova.</p>
      </section>

      <article className="box registro-caja mx-auto">
        <form onSubmit={manejarRegistro}>
          <div className="input-wrapper">
            <i className="fa-solid fa-user" aria-hidden="true"></i>
            <label htmlFor="registro-nombre" className="visually-hidden">Nombre</label>
            <input
              id="registro-nombre"
              type="text"
              placeholder="Nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </div>

          <div className="input-wrapper">
            <i className="fa-solid fa-envelope" aria-hidden="true"></i>
            <label htmlFor="registro-email" className="visually-hidden">Correo electrónico</label>
            <input
              id="registro-email"
              type="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="input-wrapper">
            <i className="fa-solid fa-lock" aria-hidden="true"></i>
            <label htmlFor="registro-password" className="visually-hidden">Contraseña</label>
            <input
              id="registro-password"
              type="password"
              placeholder={`Contraseña (mínimo ${LARGO_MIN_PASSWORD} caracteres)`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="input-wrapper">
            <i className="fa-solid fa-lock" aria-hidden="true"></i>
            <label htmlFor="registro-confirmacion" className="visually-hidden">Repetir contraseña</label>
            <input
              id="registro-confirmacion"
              type="password"
              placeholder="Repite la contraseña"
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
              required
            />
          </div>

          <div className="terminos">
            <label htmlFor="terminosRegistro">Acepto los términos y condiciones</label>
            <input
              type="checkbox"
              id="terminosRegistro"
              checked={acepta}
              onChange={(e) => setAcepta(e.target.checked)}
              required
            />
          </div>

          {error && (
            <div className="alert alert-danger py-2 mt-3 mb-0" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="registro-boton" disabled={enviando}>
            {enviando ? 'Creando cuenta...' : 'Crear cuenta'}
          </button>
        </form>

        <p className="registro-pie">
          <Link to="/">Volver a Inicio</Link>
        </p>
      </article>
    </main>
  );
}

export default Registro;
