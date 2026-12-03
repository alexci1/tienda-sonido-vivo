// src/test/auth.test.js
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { iniciarSesion, obtenerSesion, cerrarSesion, estaAutenticado } from '../auth/auth.js';

function crearJwtPrueba(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, ...payload }));
  return `${header}.${body}.firma_prueba`;
}

describe('Servicio de Autenticación Real JWT (auth.js)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('debe retornar null con credenciales incorrectas (HTTP 401)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: 'Credenciales incorrectas' })
      })
    );

    const resultado = await iniciarSesion('usuario_falso', '1234');
    expect(resultado).toBeNull();
    expect(estaAutenticado()).toBe(false);
  });

  it('no debe permitir login simulado cuando el backend está desconectado', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Failed to fetch')));

    await expect(iniciarSesion('admin', 'admin123')).rejects.toThrow();
    expect(estaAutenticado()).toBe(false);
    expect(obtenerSesion()).toBeNull();
  });

  it('debe guardar token JWT y sesión cuando el backend autentica correctamente', async () => {
    const token = crearJwtPrueba({ sub: 'admin', rol: 'ADMINISTRADOR' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          token,
          username: 'admin',
          nombre: 'Administrador General',
          rol: 'ADMINISTRADOR'
        })
      })
    );

    const resultado = await iniciarSesion('admin', 'admin123');
    expect(resultado).toEqual({
      usuario: 'admin',
      nombre: 'Administrador General',
      rol: 'Administrador'
    });
    expect(estaAutenticado()).toBe(true);
    expect(localStorage.getItem('sonido_vivo_token')).toBe(token);
    expect(obtenerSesion().usuario).toBe('admin');
  });

  it('debe cerrar sesión y limpiar tanto el token JWT como la sesión', async () => {
    const token = crearJwtPrueba({ sub: 'admin', rol: 'ADMINISTRADOR' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          token,
          username: 'admin',
          nombre: 'Administrador General',
          rol: 'ADMINISTRADOR'
        })
      })
    );

    await iniciarSesion('admin', 'admin123');
    expect(estaAutenticado()).toBe(true);

    cerrarSesion();
    expect(estaAutenticado()).toBe(false);
    expect(obtenerSesion()).toBeNull();
    expect(localStorage.getItem('sonido_vivo_token')).toBeNull();
  });
});
