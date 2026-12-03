import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Cart from '../pages/Cart.jsx';

const carritoEjemplo = [
  {
    codigo: 'GE001',
    nombre: 'Guitarra Eléctrica Stratocaster',
    marca: 'Squier',
    precio: 249990,
    cantidad: 1
  }
];

function completarFormularioCheckout() {
  fireEvent.click(screen.getByRole('button', { name: /Ir a Pagar/i }));
  fireEvent.change(document.querySelector('input[name="nombre"]'), { target: { value: 'Pedro Cliente' } });
  fireEvent.change(document.querySelector('input[name="rut"]'), { target: { value: '12.345.678-9' } });
  fireEvent.change(document.querySelector('input[name="email"]'), { target: { value: 'pedro@sonidovivo.cl' } });
  fireEvent.change(document.querySelector('input[name="telefono"]'), { target: { value: '+56912345678' } });
  fireEvent.change(document.querySelector('input[name="direccion"]'), { target: { value: 'Av. Libertad 123' } });
}

describe('Persistencia real de compras en Cart.jsx', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('no confirma el pedido ni vacía el carrito si el backend rechaza o falla', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ error: 'Stock insuficiente para Guitarra Eléctrica Stratocaster' })
      })
    );

    const onVaciar = vi.fn();

    render(
      <MemoryRouter>
        <Cart
          carrito={carritoEjemplo}
          total={249990}
          onEliminar={vi.fn()}
          onActualizarCantidad={vi.fn()}
          onVaciar={onVaciar}
        />
      </MemoryRouter>
    );

    completarFormularioCheckout();
    fireEvent.click(screen.getByRole('button', { name: /Confirmar y Pagar/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Stock insuficiente');
    });

    expect(onVaciar).not.toHaveBeenCalled();
    expect(screen.queryByText(/Pedido Confirmado/i)).not.toBeInTheDocument();
    expect(localStorage.getItem('pedidos_sonido_vivo')).toBeNull();
  });

  it('confirma el pedido, vacía el carrito y refresca catálogo solo cuando el backend persiste', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({
          id: 'SV-998877',
          seguimiento: 'STK-11223344',
          metodoEntrega: 'despacho',
          estado: 'En preparación',
          total: 254980
        })
      })
    );

    const onVaciar = vi.fn();
    const onCompraConfirmada = vi.fn().mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <Cart
          carrito={carritoEjemplo}
          total={249990}
          onEliminar={vi.fn()}
          onActualizarCantidad={vi.fn()}
          onVaciar={onVaciar}
          onCompraConfirmada={onCompraConfirmada}
        />
      </MemoryRouter>
    );

    completarFormularioCheckout();
    fireEvent.click(screen.getByRole('button', { name: /Confirmar y Pagar/i }));

    await waitFor(() => {
      expect(screen.getByText(/Pedido Confirmado/i)).toBeInTheDocument();
    });

    expect(screen.getByText('SV-998877')).toBeInTheDocument();
    expect(onVaciar).toHaveBeenCalledTimes(1);
    expect(onCompraConfirmada).toHaveBeenCalledTimes(1);
  });
});
