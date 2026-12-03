// src/auth/auth.js
// Autenticación real contra el Backend Spring Boot mediante JWT (sin usuarios ni sesiones simuladas locales)

import { apiFetch, guardarToken, eliminarToken, obtenerToken } from '../utils/api.js';

const SESSION_KEY = 'sonido_vivo_sesion';

function normalizarRol(rol) {
  if (!rol) return 'Cliente';
  const r = rol.toLowerCase();
  if (r.includes('admin')) return 'Administrador';
  if (r.includes('vendedor')) return 'Vendedor';
  return 'Cliente';
}

function tokenJwtVigente(token) {
  if (!token || typeof token !== 'string') return false;
  const partes = token.split('.');
  if (partes.length !== 3) return false;
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return Boolean(payload.sub);
  } catch {
    return false;
  }
}

/**
 * Registro real de usuario consumiendo Spring Boot POST /api/auth/register.
 * Siempre requiere respuesta válida del servidor con JWT.
 */
export async function registrarUsuario(nuevoUsuario) {
  const usuarioLimpio = nuevoUsuario?.usuario ? nuevoUsuario.usuario.trim() : '';
  const nombreLimpio = nuevoUsuario?.nombre ? nuevoUsuario.nombre.trim() : usuarioLimpio;
  const password = nuevoUsuario?.password ?? '';

  if (!usuarioLimpio || !password) {
    return { exito: false, mensaje: 'El nombre de usuario y la contraseña son obligatorios.' };
  }

  try {
    const res = await apiFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: usuarioLimpio,
        password,
        nombre: nombreLimpio
      })
    });

    if (res && res.token && tokenJwtVigente(res.token)) {
      guardarToken(res.token);
      const sesion = {
        usuario: res.username,
        nombre: res.nombre,
        rol: normalizarRol(res.rol)
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(sesion));
      return { exito: true, usuario: sesion, mensaje: 'Usuario registrado exitosamente en el servidor.' };
    }

    return { exito: false, mensaje: 'El servidor no devolvió un token de autenticación válido.' };
  } catch (err) {
    return {
      exito: false,
      mensaje: err.message || 'No se pudo conectar con el servidor de autenticación.'
    };
  }
}

/**
 * Inicio de sesión real consumiendo Spring Boot POST /api/auth/login.
 * Devuelve la sesión con JWT si las credenciales son válidas, null si son incorrectas,
 * o lanza error si el backend no está disponible.
 */
export async function iniciarSesion(usuario, password) {
  const usuarioLimpio = usuario ? usuario.trim() : '';

  try {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username: usuarioLimpio,
        password
      })
    });

    if (res && res.token && tokenJwtVigente(res.token)) {
      guardarToken(res.token);
      const sesion = {
        usuario: res.username,
        nombre: res.nombre,
        rol: normalizarRol(res.rol)
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(sesion));
      return sesion;
    }

    return null;
  } catch (err) {
    const msg = (err.message || '').toLowerCase();
    if (msg.includes('401') || msg.includes('credenciales') || msg.includes('bad credentials')) {
      return null;
    }
    throw new Error(err.message || 'No se pudo conectar con el servidor de autenticación.');
  }
}

export function obtenerSesion() {
  const token = obtenerToken();
  if (!tokenJwtVigente(token)) {
    eliminarToken();
    return null;
  }

  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function obtenerSesionActual() {
  return obtenerSesion();
}

export function estaAutenticado() {
  return obtenerSesion() !== null && Boolean(obtenerToken());
}

export function cerrarSesion() {
  eliminarToken();
}
