import { useState, useEffect, useMemo } from 'react';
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
import { useAuth } from './context/authContexto';
import { obtenerSalas, obtenerComputadores, obtenerTarifas } from './servicios/puestos';

function App() {
  const { usuario } = useAuth();
  const [pcActual, setPcActual] = useState(null);
  const [salas, setSalas] = useState([]);
  const [pcsApi, setPcsApi] = useState([]);
  const [tarifas, setTarifas] = useState({});
  const [cargandoPuestos, setCargandoPuestos] = useState(true);
  const [errorPuestos, setErrorPuestos] = useState('');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    Promise.all([obtenerSalas(), obtenerComputadores()])
      .then(([salasApi, pcs]) => {
        if (!activo) return;
        setSalas(salasApi);
        setPcsApi(pcs);
        setErrorPuestos('');
      })
      .catch((error) => {
        if (activo) setErrorPuestos(error.message);
      })
      .finally(() => {
        if (activo) setCargandoPuestos(false);
      });
    return () => {
      activo = false;
    };
  }, [intento]);

  const recargarPuestos = () => {
    setCargandoPuestos(true);
    setIntento((n) => n + 1);
  };

  useEffect(() => {
    if (!usuario) return;
    obtenerTarifas()
      .then(setTarifas)
      .catch((error) => console.error('No se pudieron cargar las tarifas:', error.message));
  }, [usuario]);

  const listaPcs = useMemo(() => {
    const precios = usuario ? tarifas : {};
    return pcsApi.map((pc) => ({
      ...pc,
      tarifa:
        precios[pc.tipoPuesto] != null
          ? `$${precios[pc.tipoPuesto].toLocaleString('es-CL')} / hora`
          : 'No disponible',
    }));
  }, [pcsApi, tarifas, usuario]);

  const equipoSeleccionado =
    (pcActual && listaPcs.find((pc) => pc.id === pcActual.id && pc.sala === pcActual.sala)) || listaPcs[0];

  return (
    <BrowserRouter>
      <Navbar />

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