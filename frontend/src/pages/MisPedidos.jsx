// src/pages/MisPedidos.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiPedidos } from '../utils/api.js';

export default function MisPedidos() {
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    apiPedidos
      .obtenerMisPedidos()
      .then((data) => {
        if (!activo) return;
        setError('');
        setPedidos(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!activo) return;
        setError(err.message || 'No se pudieron cargar tus pedidos desde el servidor.');
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  return (
    <div className="container py-5 text-light" style={{ maxWidth: '960px' }}>
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <h2 className="text-white fw-bold m-0">MIS COMPRAS REGISTRADAS</h2>
        <Link to="/products" className="btn btn-outline-primary btn-sm">
          Volver al Catálogo
        </Link>
      </div>

      {cargando && (
        <div className="alert alert-info">Cargando historial real desde la base de datos...</div>
      )}

      {error && <div className="alert alert-danger">{error}</div>}

      {!cargando && !error && pedidos.length === 0 && (
        <div className="bg-dark p-4 rounded border border-secondary text-center">
          <p className="text-secondary mb-3">Aún no tienes compras registradas en tu cuenta.</p>
          <Link to="/products" className="btn btn-primary">
            Explorar Productos
          </Link>
        </div>
      )}

      {!cargando && !error && pedidos.length > 0 && (
        <div className="d-flex flex-column gap-3">
          {pedidos.map((p) => {
            let items = [];
            try {
              items = p.itemsJson ? JSON.parse(p.itemsJson) : [];
            } catch {
              items = [];
            }

            return (
              <div key={p.id} className="bg-dark p-4 rounded border border-secondary">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                  <div>
                    <span className="fw-bold text-primary fs-5">{p.id}</span>
                    <span className="text-secondary ms-3">{p.fecha}</span>
                  </div>
                  <span
                    className={`badge ${
                      p.estado === 'Entregado'
                        ? 'bg-success'
                        : p.estado === 'Despachado'
                        ? 'bg-info text-dark'
                        : 'bg-warning text-dark'
                    }`}
                  >
                    {p.estado}
                  </span>
                </div>

                <div className="text-secondary small mb-2">
                  Seguimiento: <strong className="text-warning">{p.seguimiento}</strong> · Entrega:{' '}
                  {p.metodoEntrega === 'despacho' ? 'Despacho a domicilio' : 'Retiro en tienda'} · Pago:{' '}
                  {p.metodoPago}
                </div>

                {items.length > 0 && (
                  <ul className="list-unstyled mb-2 small text-light">
                    {items.map((item, idx) => (
                      <li key={item.codigo || item.id || idx}>
                        {item.cantidad}x {item.nombre} — ${(Number(item.precio) * item.cantidad).toLocaleString('es-CL')}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="text-end fw-bold fs-5 text-white">
                  Total pagado: ${Number(p.total).toLocaleString('es-CL')}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
