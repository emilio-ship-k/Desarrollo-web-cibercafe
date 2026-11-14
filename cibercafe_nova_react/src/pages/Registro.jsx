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

  // Quien ya tiene sesión no necesita registrarse
  if (!cargando && usuario) return <Navigate to="/" replace />;

  const manejarRegistro = async (e) => {
    e.preventDefault();
    setError('');

    // Validaciones que no necesitan ir al servidor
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
      await registrar(nombre, email, password); // crea cuenta de cliente y deja la sesión iniciada
      navegar('/', { replace: true });
    } catch (err) {
      setError(err.message); // 400 datos inválidos, 409 correo ya registrado, 0 sin conexión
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
            <i className="fa-solid fa-user"></i>
            <input
              type="text"
              placeholder="Nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </div>

          <div className="input-wrapper">
            <i className="fa-solid fa-envelope"></i>
            <input
              type="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="input-wrapper">
            <i className="fa-solid fa-lock"></i>
            <input
              type="password"
              placeholder={`Contraseña (mínimo ${LARGO_MIN_PASSWORD} caracteres)`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="input-wrapper">
            <i className="fa-solid fa-lock"></i>
            <input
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
