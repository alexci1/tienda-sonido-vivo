// src/components/RutaProtegida.jsx
import { Navigate } from "react-router-dom";
import { obtenerSesion } from "../auth/auth.js";
import { obtenerToken } from "../utils/api.js";

/**
 * Protege una ruta validando sesión activa respaldada por token JWT.
 * - Sin sesión o sin JWT válido -> redirige a /login.
 * - Con sesión pero rol no permitido -> redirige al catálogo.
 * La autorización definitiva se valida además en Spring Security por cada petición.
 */
export default function RutaProtegida({ children, rolesPermitidos }) {
  const sesion = obtenerSesion();
  const token = obtenerToken();

  if (!sesion || !token) {
    return <Navigate to="/login" replace />;
  }

  if (rolesPermitidos && !rolesPermitidos.includes(sesion.rol)) {
    return <Navigate to="/products" replace />;
  }

  return children;
}
