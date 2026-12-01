import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import logoImg from '../images/logo.png';
import { useAuth } from '../context/authContexto';

function Navbar() {
  const { usuario, iniciarSesion, cerrarSesion } = useAuth();
  const { pathname } = useLocation();
  const [mostrarLogin, setMostrarLogin] = useState(false);
  // Se guarda la ruta en la que se abrió el menú: al navegar a otra, el menú queda cerrado solo
  const [menuAbiertoEn, setMenuAbiertoEn] = useState(null);
  const menuAbierto = menuAbiertoEn === pathname;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorLogin, setErrorLogin] = useState('');
  const [ingresando, setIngresando] = useState(false);

  const cerrarMenu = () => setMenuAbiertoEn(null);

  const manejarIngreso = async (e) => {
    e.preventDefault();

    setErrorLogin('');
    setIngresando(true);
    try {
      await iniciarSesion(email, password);
      setMostrarLogin(false);
      setEmail('');
      setPassword('');
    } catch (error) {
      // Se muestra dentro del popup (ej: credenciales incorrectas o cuenta bloqueada)
      setErrorLogin(error.message);
    } finally {
      setIngresando(false);
    }
  };

  // Mientras el popup de login está abierto, la tecla Escape lo cierra (sin importar dónde esté el foco)
  useEffect(() => {
    if (!mostrarLogin) return;
    const alPresionar = (e) => {
      if (e.key === 'Escape') setMostrarLogin(false);
    };
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [mostrarLogin]);

  const abrirLogin = () => {
    setErrorLogin('');
    setMostrarLogin(true);
  };

  const manejarSalida = async () => {
    await cerrarSesion();
    setEmail('');
    setPassword('');
  };

  if (pathname === '/registro') return null;

  return (
    <section>
      <header className="barra">
        <nav className="navbar navbar-expand-xl container-fluid px-3 px-xl-4 py-2">
          <Link className="navbar-brand me-2 me-xl-4" to="/" onClick={cerrarMenu}>
            <img src={logoImg} alt="logo" className="logo" />
          </Link>

          <button
            className={`navbar-toggler ${menuAbierto ? '' : 'collapsed'}`}
            type="button"
            onClick={() => setMenuAbiertoEn(menuAbierto ? null : pathname)}
            aria-controls="menuNova"
            aria-expanded={menuAbierto}
            aria-label="Alternar navegación"
          >
            <span className="navbar-toggler-icon"></span>
          </button>

          <div className={`collapse navbar-collapse ${menuAbierto ? 'show' : ''}`} id="menuNova">
            <div className="navbar-nav mx-auto encab text-center my-2 my-xl-0">
              <NavLink to="/" className="nav-link" onClick={cerrarMenu} end>
                Inicio
              </NavLink>
              <NavLink to="/salas" className="nav-link" onClick={cerrarMenu}>
                Salas y Puestos
              </NavLink>

              {usuario && (usuario.rol === 'operador' || usuario.rol === 'administrador') && (
                <>
                  <NavLink to="/panel" className="nav-link" onClick={cerrarMenu}>
                    Panel Operativo
                  </NavLink>
                </>
              )}

              {usuario && usuario.rol === 'cliente' && (
                <NavLink to="/mi-actividad" className="nav-link" onClick={cerrarMenu}>
                  Mi Actividad
                </NavLink>
              )}

              {/* Funciones de atención: operador y administrador */}
              {usuario && (usuario.rol === 'operador' || usuario.rol === 'administrador') && (
                <>
                  <NavLink to="/reservas" className="nav-link" onClick={cerrarMenu}>
                    Reservar Puesto
                  </NavLink>
                  <NavLink to="/sesiones" className="nav-link" onClick={cerrarMenu}>
                    Gestionar Sesión
                  </NavLink>
                  <NavLink to="/incidencias" className="nav-link" onClick={cerrarMenu}>
                    Reportar Incidencia
                  </NavLink>
                </>
              )}

              {/* Solo administrador */}
              {usuario && usuario.rol === 'administrador' && (
                <>
                  <NavLink to="/administracion" className="nav-link" onClick={cerrarMenu}>
                    Administración
                  </NavLink>
                  <NavLink to="/historial" className="nav-link" onClick={cerrarMenu}>
                    Historial
                  </NavLink>
                </>
              )}
            </div>

            <div className="navbar-auth d-flex justify-content-center align-items-center">
              {usuario ? (
                <div className="d-flex align-items-center gap-2 flex-wrap justify-content-center">
                  <span className="badge bg-primary text-uppercase">
                    {usuario.rol}
                  </span>
                  <span
                    className="fw-bold navbar-usuario-nombre text-truncate"
                    title={usuario.nombre}
                  >
                    {usuario.nombre}
                  </span>
                  <button
                    className="btn btn-sm btn-danger fw-bold ms-1"
                    onClick={() => {
                      manejarSalida();
                      cerrarMenu();
                    }}
                  >
                    Salir
                  </button>
                </div>
              ) : (
                <div className="d-flex gap-2">
                  <button
                    className="log btn"
                    onClick={() => {
                      abrirLogin();
                      cerrarMenu();
                    }}
                  >
                    Login
                  </button>
                  <Link
                    to="/registro"
                    className="log btn"
                    style={{ backgroundColor: '#28a745' }}
                    onClick={cerrarMenu}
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
          <div className="login_1 shadow-lg" role="dialog" aria-modal="true" aria-labelledby="login-titulo">
            <form onSubmit={manejarIngreso}>
              <h4 id="login-titulo">Iniciar Sesión</h4>

              {errorLogin && (
                <div className="alert alert-danger py-2 px-3 small mb-3" role="alert">
                  {errorLogin}
                </div>
              )}

              <div className="input-wrapper">
                <i className="fa-solid fa-envelope" aria-hidden="true"></i>
                <label htmlFor="login-email" className="visually-hidden">Correo</label>
                <input
                  id="login-email"
                  autoFocus
                  type="email"
                  name="email"
                  placeholder="Correo"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="input-wrapper">
                <i className="fa-solid fa-lock" aria-hidden="true"></i>
                <label htmlFor="login-password" className="visually-hidden">Contraseña</label>
                <input
                  id="login-password"
                  type="password"
                  name="password"
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="button">
                <button type="submit" disabled={ingresando}>
                  {ingresando ? 'Ingresando...' : 'Ingresar'}
                </button>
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