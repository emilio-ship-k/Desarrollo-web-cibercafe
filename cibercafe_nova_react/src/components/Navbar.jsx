import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import logoImg from '../images/logo.png';
import { useAuth } from '../context/authContexto';

function Navbar() {
  const { usuario, iniciarSesion, cerrarSesion } = useAuth();
  const { pathname } = useLocation();
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const manejarIngreso = async (e) => {
    e.preventDefault();

    try {
      await iniciarSesion(email, password);
      setMostrarLogin(false);
      setEmail('');
      setPassword('');
    } catch (error) {
      // 401 credenciales, 423 cuenta bloqueada, 0 sin conexión: el mensaje viene de la API
      alert(`Fallo al iniciar sesión: ${error.message}`);
    }
  };

  const manejarSalida = () => {
    cerrarSesion();
    setEmail('');
    setPassword('');
  };

  // En la página de registro no se muestra la barra: solo se ofrece volver al inicio
  if (pathname === '/registro') return null;

  return (
    <section>
      <header className="barra">
        <nav className="navbar navbar-expand-md container py-2">
          <Link className="navbar-brand" to="/">
            <img src={logoImg} alt="logo" className="logo" />
          </Link>

          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#menuNova"
            aria-controls="menuNova"
            aria-expanded="false"
            aria-label="Alternar navegación"
          >
            <span className="navbar-toggler-icon"></span>
          </button>

          <div className="collapse navbar-collapse" id="menuNova">
            <div className="navbar-nav mx-auto encab text-center my-2 my-md-0">
           
            <Link to="/" className="nav-link">Inicio</Link>
            <Link to="/salas" className="nav-link">Salas y Puestos</Link>

           
            {usuario && usuario.rol === 'cliente' && (
            <Link to="/reservas" className="nav-link">Reservar Puesto</Link>
            )}

            
            {usuario && (usuario.rol === 'operador' || usuario.rol === 'administrador') && (
            <>
            <Link to="/panel" className="nav-link">Panel Operativo</Link>
            <Link to="/detalles" className="nav-link">Detalle PC</Link>
            </>
            )}

            
            {usuario && usuario.rol === 'operador' && (
             <>
            <Link to="/sesiones" className="nav-link">Gestionar Sesión</Link>
            <Link to="/incidencias" className="nav-link">Reportar Incidencia</Link>
            </>
            )}
            </div>

            <div className="d-flex justify-content-center align-items-center">
              {usuario ? (
                <div className="d-flex align-items-center gap-2">
                  <span className="badge bg-primary text-uppercase">
                    {usuario.rol}
                  </span>
                  <span className="fw-bold">{usuario.nombre}</span>
                  <button
                    className="btn btn-sm btn-danger fw-bold ms-2"
                    onClick={manejarSalida}
                  >
                    Salir
                  </button>
                </div>
              ) : (
                <div className="d-flex gap-2">
                  <button
                    className="log btn"
                    onClick={() => setMostrarLogin(true)}
                  >
                    Login
                  </button>
                  <Link
                    to="/registro"
                    className="log btn"
                    style={{ backgroundColor: '#28a745' }}
                  >
                    Registrarse
                  </Link>
                </div>
              )}
            </div>
          </div>
        </nav>
      </header>

      {/* Popup de Login */}
      {mostrarLogin && (
        <div className="login_backdrop">
          <div className="login_1 shadow-lg">
            <form onSubmit={manejarIngreso}>
              <h4>Iniciar Sesión</h4>

              <div className="input-wrapper">
                <i className="fa-solid fa-envelope"></i>
                <input
                  type="email"
                  name="email"
                  placeholder="Correo"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="input-wrapper">
                <i className="fa-solid fa-lock"></i>
                <input
                  type="password"
                  name="password"
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="button">
                <button type="submit">Ingresar</button>
              </div>
            </form>

            <p className="text-center mt-3 mb-2 small">
              ¿No tienes cuenta?{' '}
              <Link to="/registro" onClick={() => setMostrarLogin(false)}>
                Regístrate aquí
              </Link>
            </p>

            <button
              type="button"
              className="w-100 mt-2"
              onClick={() => setMostrarLogin(false)}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default Navbar;