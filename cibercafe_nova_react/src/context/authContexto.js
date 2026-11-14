import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

// Uso en cualquier componente: const { usuario, iniciarSesion, cerrarSesion } = useAuth();
export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return contexto;
}
