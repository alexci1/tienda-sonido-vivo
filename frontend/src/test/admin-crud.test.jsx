import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Admin from '../pages/Admin.jsx';

function crearJwtPrueba(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, ...payload }));
  return `${header}.${body}.firma_prueba`;
}

describe('CRUD real en Admin.jsx (Editar producto y Eliminar pedido)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    localStorage.setItem('sonido_vivo_token', crearJwtPrueba({ sub: 'admin', rol: 'ADMINISTRADOR' }));
    localStorage.setItem(
      'sonido_vivo_sesion',
      JSON.stringify({ usuario: 'admin', nombre: 'Administrador General', rol: 'Administrador' })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('permite editar un producto existente desde la pestaña Productos y Stock', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => []
      })
    );

    const onActualizar = vi.fn().mockResolvedValue(undefined);
    const productos = [
      {
        codigo: 'TEST01',
        nombre: 'Guitarra Demo',
        marca: 'Fender',
        modelo: 'Player',
        categoria: 'Guitarras Eléctricas',
        precio: 150000,
        stock: 5,
        imagen: '',
        descripcion: 'Demo'
      }
    ];

    render(
      <MemoryRouter>
        <Admin
          productos={productos}
          onAgregar={vi.fn()}
          onActualizar={onActualizar}
          onEliminar={vi.fn()}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Productos y Stock/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));

    expect(screen.getByText(/Editar Producto \(TEST01\)/i)).toBeInTheDocument();

    const inputPrecio = document.querySelector('input[type="number"][required]');
    fireEvent.change(inputPrecio, { target: { value: '199990' } });

    fireEvent.click(screen.getByRole('button', { name: 'Actualizar Producto' }));

    await waitFor(() => {
      expect(onActualizar).toHaveBeenCalledWith(
        'TEST01',
        expect.objectContaining({
          codigo: 'TEST01',
          nombre: 'Guitarra Demo',
          precio: 199990,
          stock: 5
        })
      );
    });
  });

  it('permite eliminar un pedido desde la tabla de pedidos', async () => {
    const fetchMock = vi.fn((url, opts = {}) => {
      if (url.endsWith('/pedidos') && !opts.method) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 'SV-555111',
              clienteNombre: 'Pedro Cliente',
              clienteEmail: 'pedro@sonidovivo.cl',
              fecha: '2026-12-03 09:30',
              metodoEntrega: 'despacho',
              total: 54990,
              estado: 'En preparación'
            }
          ]
        });
      }
      if (url.endsWith('/usuarios')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => []
        });
      }
      if (url.endsWith('/pedidos/SV-555111') && opts.method === 'DELETE') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ mensaje: 'Pedido SV-555111 eliminado correctamente' })
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => [] });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <Admin productos={[]} onAgregar={vi.fn()} onActualizar={vi.fn()} onEliminar={vi.fn()} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('SV-555111')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => {
      expect(screen.queryByText('SV-555111')).not.toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/pedidos/SV-555111'),
      expect.objectContaining({ method: 'DELETE' })
    );
  });
});
