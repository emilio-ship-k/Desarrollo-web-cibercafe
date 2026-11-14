import { useState, useEffect, useMemo } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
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
  const [intento, setIntento] = useState(0); // sube cada vez que se pide recargar

  // Salas y computadores son públicos: se cargan al abrir la página, haya o no sesión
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

  // Botón "Reintentar" de la página de salas: vuelve a ejecutar la carga de arriba
  const recargarPuestos = () => {
    setCargandoPuestos(true);
    setIntento((n) => n + 1);
  };

  // Las tarifas se piden solo con sesión iniciada (el backend las exige)
  useEffect(() => {
    if (!usuario) return;
    obtenerTarifas()
      .then(setTarifas)
      .catch((error) => console.error('No se pudieron cargar las tarifas:', error.message));
  }, [usuario]);

  // A cada PC se le agrega su tarifa según el tipo de puesto
  const listaPcs = useMemo(() => {
    const precios = usuario ? tarifas : {}; // sin sesión no hay tarifas que mostrar
    return pcsApi.map((pc) => ({
      ...pc,
      tarifa:
        precios[pc.tipoPuesto] != null
          ? `$${precios[pc.tipoPuesto].toLocaleString('es-CL')} / hora`
          : 'No disponible',
    }));
  }, [pcsApi, tarifas, usuario]);

  // Pendiente de reemplazar: el estado real es automático (lo calcula el backend). Esto solo mantiene
  // funcionando las páginas viejas (Detalles e Incidencias) y NO guarda nada en la base de datos.
  const cambiarEstadoPc = (pcObjetivo, nuevoEstado, nuevoMotivo) => {
    setPcsApi((prev) =>
      prev.map((pc) =>
        pc.id === pcObjetivo.id && pc.sala === pcObjetivo.sala
          ? { ...pc, estado: nuevoEstado, motivo: nuevoMotivo || pc.motivo }
          : pc
      )
    );
  };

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

        {/*CLIENTE Y OPERADO*/}
        <Route path="/reservas" element={
          <ProtecionRutas rolesPermitidos={['cliente', 'operador']}>
            <Reservas listaPcs={listaPcs} cambiarEstadoPc={cambiarEstadoPc} />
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
            <Detalles equipo={equipoSeleccionado} cambiarEstadoPc={cambiarEstadoPc} />
          </ProtecionRutas>
        } />

        {/*ruta de OPERADOR */}
        <Route path="/sesiones" element={
          <ProtecionRutas rolesPermitidos={['operador']}>
            <Sesiones />
          </ProtecionRutas>
        } />

        <Route path="/incidencias" element={
          <ProtecionRutas rolesPermitidos={['operador']}>
            <Incidencias listaPcs={listaPcs} cambiarEstadoPc={cambiarEstadoPc} />
          </ProtecionRutas>
        } />

      </Routes>

      <Footer />
    </BrowserRouter>
  );
}

export default App;
