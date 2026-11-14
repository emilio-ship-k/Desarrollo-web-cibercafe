import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import logoImg from '../images/logo.png';

function Navbar({ usuario, setUsuario }) {
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [mostrarRegistro, setMostrarRegistro] = useState(false);

  const [user, setUser] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState('cliente');
  const [terms, setTerms] = useState(false);

  const manejarRegistro = async (e) => {
    e.preventDefault();
    
    try {
      const respuesta = await fetch('http://localhost:4000/api/auth/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
       
        body: JSON.stringify({ nombre: user, email, password, rol }) 
      });

      const data = await respuesta.json();

      if (respuesta.ok) {
        alert(' Registro exitoso Por favor, inicia sesión.');
        setMostrarRegistro(false);
        setPassword('');
        setMostrarLogin(true);
      } else {
        alert(`Error al registrar: ${data.error || data.mensaje}`);
      }
    } catch (error) {
      console.error("Error de conexión:", error);
      alert("Error de conexión con el servidor. Intenta de nuevo.");
    }
  };

  const manejarIngreso = async (e) => {
    e.preventDefault();
    
    try {
      const respuesta = await fetch('http://localhost:4000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await respuesta.json();

      if (respuesta.ok) {
        
        localStorage.setItem('token', data.token);
        
        setUsuario({ ...data.usuario, user: data.usuario.nombre });
        
        setMostrarLogin(false);
        setPassword(''); 
      } else {
        alert(`Fallo al iniciar sesión: ${data.error || data.mensaje}`);
      }
    } catch (error) {
      console.error("Error de conexión:", error);
      alert("Error de conexión con el servidor. Verifica que el backend esté encendido.");
    }
  };

  const cerrarSesion = () => {
    
    localStorage.removeItem('token');
    
    setUsuario(null);
    setUser('');
    setEmail('');
    setPassword('');
    setRol('cliente');
    setTerms(false);
  };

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
                  <span className="fw-bold">{usuario.user}</span>
                  <button
                    className="btn btn-sm btn-danger fw-bold ms-2"
                    onClick={cerrarSesion}
                  >
                    Salir
                  </button>
                </div>
              ) : (
                <div className="d-flex gap-2">
                  <button
                    className="log btn"
                    onClick={() => { setMostrarLogin(true); setMostrarRegistro(false); }}
                  >
                    Login
                  </button>
                  <button
                    className="log btn"
                    style={{ backgroundColor: '#28a745' }}
                    onClick={() => { setMostrarRegistro(true); setMostrarLogin(false); }}
                  >
                    Registrarse
                  </button>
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

              <div className="mb-3">
                <label className="form-label fw-bold small mb-1">
                  Rol de acceso:
                </label>
                <select
                  className="form-select form-select-sm"
                  value={rol}
                  onChange={(e) => setRol(e.target.value)}
                >
                  <option value="cliente">Cliente</option>
                  <option value="operador">Operador de turno</option>
                  <option value="administrador">Administrador</option>
                </select>
              </div>

              <div className="terminos">
                <label htmlFor="terms">¿Acepta los términos?</label>
                <input
                  type="checkbox"
                  id="terms"
                  name="terms"
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                  required
                />
              </div>

              <div className="button">
                <button type="submit">Ingresar</button>
              </div>
            </form>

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

      {/* Popup de Registro */}
      {mostrarRegistro && (
        <div className="login_backdrop">
          <div className="login_1 shadow-lg">
            <form onSubmit={manejarRegistro}>
              <h4>Registrarse</h4>

              <div className="input-wrapper">
                <i className="fa-solid fa-user"></i>
                <input
                  type="text"
                  placeholder="Nombre de usuario"
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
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
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-bold small mb-1">
                  Rol de la cuenta:
                </label>
                <select
                  className="form-select form-select-sm"
                  value={rol}
                  onChange={(e) => setRol(e.target.value)}
                >
                  <option value="cliente">Cliente</option>
                  <option value="operador">Operador de turno</option>
                  <option value="administrador">Administrador</option>
                </select>
              </div>

              <div className="terminos">
                <label htmlFor="termsRegistro">Acepto los términos y condiciones</label>
                <input
                  type="checkbox"
                  id="termsRegistro"
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                  required
                />
              </div>

              <div className="button">
                <button type="submit">Crear cuenta</button>
              </div>
            </form>

            <button
              type="button"
              className="w-100 mt-2"
              onClick={() => setMostrarRegistro(false)}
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