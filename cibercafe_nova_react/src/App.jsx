import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Salas from './pages/Salas';
import Panel from './pages/Panel';
import Detalles from './pages/Detalles';
import Sesiones from './pages/Sesiones';
import Incidencias from './pages/Incidencias';
import Reservas from './pages/Reservas';
import Registro from './pages/Registro';
import Administracion from './pages/Administracion';
import Historial from './pages/Historial';
import MiActividad from './pages/MiActividad';
import ProtecionRutas from './components/ProtecionRutas';
import AvisoConfirmacion from './components/AvisoConfirmacion';
import { useAuth } from './context/authContexto';
import { obtenerSalas, obtenerComputadores, obtenerTarifas } from './servicios/puestos';
import { EVENTO_RESERVAS_CAMBIARON } from './servicios/reservas';

// Texto del precio de un PC según su tipo de puesto (ej: "$2.500 / hora")
function textoTarifa(precios, tipoPuesto) {
  const precio = precios[tipoPuesto];
  if (precio === undefined || precio === null) return 'No disponible';
  return `$${precio.toLocaleString('es-CL')} / hora`;
}

function App() {
  const { usuario } = useAuth();
  const [pcActual, setPcActual] = useState(null); // PC elegido para ver su detalle

  // Salas y PCs: los usan varias páginas, por eso se cargan aquí una sola vez
  const [salas, setSalas] = useState([]);
  const [pcsApi, setPcsApi] = useState([]);
  const [tarifas, setTarifas] = useState({});
  const [cargandoPuestos, setCargandoPuestos] = useState(true);
  const [errorPuestos, setErrorPuestos] = useState('');
  const [recarga, setRecarga] = useState(0); // al sumarle 1 se vuelven a pedir salas y PCs

  // Pide salas y PCs al mismo tiempo (Promise.all espera a que lleguen las dos respuestas)
  useEffect(() => {
    Promise.all([obtenerSalas(), obtenerComputadores()])
      .then(([salasApi, pcs]) => {
        setSalas(salasApi);
        setPcsApi(pcs);
        setErrorPuestos('');
      })
      .catch((error) => setErrorPuestos(error.message))
      .finally(() => setCargandoPuestos(false));
  }, [recarga]);

  // Cuando alguien confirma una llegada, el PC pasa a "En uso": se vuelve a pedir el mapa
  useEffect(() => {
    const recargarMapa = () => setRecarga((n) => n + 1);
    window.addEventListener(EVENTO_RESERVAS_CAMBIARON, recargarMapa);
    return () => window.removeEventListener(EVENTO_RESERVAS_CAMBIARON, recargarMapa);
  }, []);

  // Las demás páginas llaman a esta función después de un cambio (crear PC, finalizar sesión, etc.)
  function recargarPuestos() {
    setCargandoPuestos(true);
    setRecarga(recarga + 1);
  }

  // Las tarifas solo se muestran a quien inició sesión
  useEffect(() => {
    if (!usuario) return;
    obtenerTarifas()
      .then(setTarifas)
      .catch((error) => console.error('No se pudieron cargar las tarifas:', error.message));
  }, [usuario]);

  // Cada PC con el texto de su precio
  let precios = {};
  if (usuario) precios = tarifas;
  const listaPcs = pcsApi.map((pc) => ({ ...pc, tarifa: textoTarifa(precios, pc.tipoPuesto) }));

  // PC que se muestra en Detalles: el elegido, o el primero de la lista si no se eligió ninguno
  let equipoSeleccionado = listaPcs[0];
  if (pcActual) {
    const elegido = listaPcs.find((pc) => pc.id === pcActual.id && pc.sala === pcActual.sala);
    if (elegido) equipoSeleccionado = elegido;
  }

  return (
    <BrowserRouter>
      <Navbar />

      {/* Al cliente se le pide confirmar su llegada cuando su reserva está por empezar */}
      {usuario && usuario.rol === 'cliente' && <AvisoConfirmacion />}

      <Routes>
        {/* Ruta publicas*/}
        <Route path="/" element={<Home />} />
        <Route path="/registro" element={<Registro />} />

        <Route path="/salas" element={
          <Salas
            salas={salas}
            listaPcs={listaPcs}
            cargando={cargandoPuestos}
            error={errorPuestos}
            recargar={recargarPuestos}
            setPcActual={setPcActual}
          />
        } />

        <Route path="/reservas" element={
          <ProtecionRutas rolesPermitidos={['operador', 'administrador']}>
            <Reservas />
          </ProtecionRutas>
        } />

        {/* operador Y administrador */}
        <Route path="/panel" element={
          <ProtecionRutas rolesPermitidos={['operador', 'administrador']}>
             <Panel setPcActual={setPcActual} />
          </ProtecionRutas>
        } />

        <Route path="/detalles" element={
          <ProtecionRutas rolesPermitidos={['operador', 'administrador']}>
            <Detalles equipo={equipoSeleccionado} recargar={recargarPuestos} />
          </ProtecionRutas>
        } />

        {/*ruta de OPERADOR */}
        <Route path="/sesiones" element={
          <ProtecionRutas rolesPermitidos={['operador', 'administrador']}>
            <Sesiones listaPcs={listaPcs} recargar={recargarPuestos} />
          </ProtecionRutas>
        } />

        <Route path="/incidencias" element={
          <ProtecionRutas rolesPermitidos={['operador', 'administrador']}>
            <Incidencias listaPcs={listaPcs} recargar={recargarPuestos} />
          </ProtecionRutas>
        } />

        {/* solo ADMINISTRADOR */}
        <Route path="/administracion" element={
          <ProtecionRutas rolesPermitidos={['administrador']}>
            <Administracion recargar={recargarPuestos} />
          </ProtecionRutas>
        } />
        {/* La antigua página de equipos ahora es una pestaña de Administración */}
        <Route path="/equipos" element={<Navigate to="/administracion" replace />} />
        {/* solo CLIENTE */}
        <Route path="/mi-actividad" element={
          <ProtecionRutas rolesPermitidos={['cliente']}>
            <MiActividad />
          </ProtecionRutas>
        } />

        <Route path="/historial" element={
          <ProtecionRutas rolesPermitidos={['administrador']}>
            <Historial />
          </ProtecionRutas>
        } />

      </Routes>

      <Footer />
    </BrowserRouter>
  );
}

export default App;
