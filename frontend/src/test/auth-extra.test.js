import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  registrarUsuario,
  iniciarSesion,
  obtenerSesion,
  estaAutenticado
} from '../auth/auth.js';

function crearJwtPrueba(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, ...payload }));
  return `${header}.${body}.firma_prueba`;
}

describe('Autenticación y Registro contra Backend Real', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('registra un usuario nuevo en el backend y guarda su JWT', async () => {
    const token = crearJwtPrueba({ sub: 'maria', rol: 'CLIENTE' });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        token,
        username: 'maria',
        nombre: 'María González',
        rol: 'CLIENTE'
      })
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await registrarUsuario({
      usuario: '  maria  ',
      nombre: 'María González',
      password: 'abc123'
    });

    expect(res.exito).toBe(true);
    expect(res.usuario).toEqual({
      usuario: 'maria',
      nombre: 'María González',
      rol: 'Cliente'
    });
    expect(estaAutenticado()).toBe(true);

    const bodyEnviado = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(bodyEnviado.username).toBe('maria');
    expect(bodyEnviado.rol).toBeUndefined();
  });

  it('rechaza registro cuando el usuario ya existe en el backend', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: "El nombre de usuario 'maria' ya está registrado." })
      })
    );

    const res = await registrarUsuario({
      usuario: 'maria',
      password: 'abc123'
    });

    expect(res.exito).toBe(false);
    expect(res.mensaje).toContain('ya está registrado');
    expect(estaAutenticado()).toBe(false);
  });

  it('rechaza registro si el servidor está caído (sin fallback local)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('NetworkError')));

    const res = await registrarUsuario({
      usuario: 'ana',
      password: 'pass'
    });

    expect(res.exito).toBe(false);
    expect(estaAutenticado()).toBe(false);
  });

  it('invalida la sesión si falta el token JWT o está expirado', () => {
    localStorage.setItem(
      'sonido_vivo_sesion',
      JSON.stringify({ usuario: 'admin', nombre: 'Admin', rol: 'Administrador' })
    );
    expect(obtenerSesion()).toBeNull();
    expect(estaAutenticado()).toBe(false);

    const tokenExpirado = crearJwtPrueba({
      sub: 'admin',
      exp: Math.floor(Date.now() / 1000) - 60
    });
    localStorage.setItem('sonido_vivo_token', tokenExpirado);
    localStorage.setItem(
      'sonido_vivo_sesion',
      JSON.stringify({ usuario: 'admin', nombre: 'Admin', rol: 'Administrador' })
    );
    expect(obtenerSesion()).toBeNull();
    expect(estaAutenticado()).toBe(false);
  });

  it('rechaza una contraseña incorrecta', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: 'Credenciales incorrectas' })
      })
    );

    const res = await iniciarSesion('admin', 'incorrecta');
    expect(res).toBeNull();
    expect(estaAutenticado()).toBe(false);
  });
});
