import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/authContexto';

const ProtecionRutas = ({ rolesPermitidos, children }) => {
  const { usuario, cargando } = useAuth();

  if (cargando) return null;
  if (!usuario || !rolesPermitidos.includes(usuario.rol)) {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default ProtecionRutas;
