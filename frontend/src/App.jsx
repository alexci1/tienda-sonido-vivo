// src/App.jsx
import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import RutaProtegida from './components/RutaProtegida';

import { productosIniciales } from './data/productosSonidoVivo.js';
import { apiProductos } from './utils/api.js';

import Inicio from './pages/Index';
import Productos from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import CarritoPage from './pages/Cart';
import Login from './pages/Login';
import Nosotros from './pages/About';
import Contacto from './pages/Contact';
import AdminCrud from './pages/Admin';
import Categories from './pages/Categories.jsx';
import MisPedidos from './pages/MisPedidos.jsx';

function App() {
  const [productos, setProductos] = useState(productosIniciales);

  const cargarProductos = async () => {
    try {
      const data = await apiProductos.obtenerTodos();
      if (Array.isArray(data) && data.length > 0) {
        setProductos(data);
      }
    } catch (err) {
      console.warn('No se pudo actualizar el catálogo desde el backend:', err.message);
    }
  };

  // Cargar productos desde el Backend Spring Boot si está disponible
  useEffect(() => {
    cargarProductos();
  }, []);

  // 1. Cargar el carrito desde localStorage al iniciar la app
  const [carrito, setCarrito] = useState(() => {
    const carritoGuardado = localStorage.getItem('carrito_sonido_vivo');
    return carritoGuardado ? JSON.parse(carritoGuardado) : [];
  });

  const [notificacion, setNotificacion] = useState(null);

  // 2. Guardar automáticamente en localStorage cada vez que cambie el carrito
  useEffect(() => {
    localStorage.setItem('carrito_sonido_vivo', JSON.stringify(carrito));
  }, [carrito]);

  // Agregar al carrito con mensaje de éxito temporal
  const agregarAlCarrito = (producto, cantidad = 1) => {
    setCarrito((actual) => {
      const existe = actual.find((item) => (item.codigo || item.id) === (producto.codigo || producto.id));
      if (existe) {
        return actual.map((item) =>
          (item.codigo || item.id) === (producto.codigo || producto.id)
            ? { ...item, cantidad: item.cantidad + cantidad }
            : item
        );
      }
      return [...actual, { ...producto, cantidad }];
    });

    setNotificacion(`¡Se agregaron ${cantidad} unidad(es) de "${producto.nombre}" al carrito!`);

    setTimeout(() => {
      setNotificacion(null);
    }, 3000);
  };

  const actualizarCantidadCarrito = (identificador, nuevaCantidad) => {
    if (nuevaCantidad <= 0) {
      eliminarDelCarrito(identificador);
      return;
    }
    setCarrito((actual) =>
      actual.map((item) =>
        (item.codigo || item.id) === identificador
          ? { ...item, cantidad: nuevaCantidad }
          : item
      )
    );
  };

  const eliminarDelCarrito = (identificador) => {
    setCarrito((actual) => actual.filter((item) => (item.codigo || item.id) !== identificador));
  };

  const vaciarCarrito = () => {
    setCarrito([]);
  };

  const totalCarrito = carrito.reduce((suma, item) => suma + item.precio * item.cantidad, 0);

  const agregarProductoCatalogo = async (nuevoProd) => {
    const prodBackend = await apiProductos.crearOActualizar(nuevoProd);
    if (prodBackend) {
      setProductos((actuales) => {
        const existe = actuales.some((p) => (p.codigo || p.id) === prodBackend.codigo);
        return existe
          ? actuales.map((p) => ((p.codigo || p.id) === prodBackend.codigo ? prodBackend : p))
          : [...actuales, prodBackend];
      });
    }
  };

  const actualizarProductoCatalogo = async (codigo, prodEditado) => {
    const prodBackend = await apiProductos.actualizar(codigo, prodEditado);
    if (prodBackend) {
      setProductos((actuales) =>
        actuales.map((p) => ((p.codigo || p.id) === codigo ? prodBackend : p))
      );
    }
  };

  const eliminarProductoCatalogo = async (identificador) => {
    await apiProductos.eliminar(identificador);
    setProductos((actuales) => actuales.filter((p) => (p.codigo || p.id) !== identificador));
  };

  return (
    <div className="app-container">
      <Navbar cantidadCarrito={carrito.reduce((acc, item) => acc + item.cantidad, 0)} />

      {/* Banner flotante de notificación */}
      {notificacion && (
        <div
          className="alert alert-success alert-dismissible fade show text-center m-0 border-0 rounded-0"
          style={{ position: 'sticky', top: 0, zIndex: 1050 }}
          role="alert"
        >
          <strong>✓ {notificacion}</strong>
          <button
            type="button"
            className="btn-close"
            onClick={() => setNotificacion(null)}
            aria-label="Close"
          ></button>
        </div>
      )}

      <main>
        <Routes>
          {/* === RUTAS PÚBLICAS (sin autenticación) === */}
          <Route path="/login" element={<Login />} />

          {/* === RUTAS PROTEGIDAS (cualquier usuario autenticado) === */}
          <Route path="/" element={<RutaProtegida><Inicio /></RutaProtegida>} />
          <Route
            path="/products"
            element={<RutaProtegida><Productos productos={productos} onAgregar={agregarAlCarrito} /></RutaProtegida>}
          />
          <Route
            path="/categories"
            element={<RutaProtegida><Categories productos={productos} onAgregar={agregarAlCarrito} /></RutaProtegida>}
          />
          <Route
            path="/product/:id"
            element={<RutaProtegida><ProductDetail productos={productos} onAgregar={agregarAlCarrito} /></RutaProtegida>}
          />
          <Route path="/nosotros" element={<RutaProtegida><Nosotros /></RutaProtegida>} />
          <Route path="/contacto" element={<RutaProtegida><Contacto /></RutaProtegida>} />

          {/* === CARRITO: Solo Cliente y Administrador === */}
          <Route
            path="/carrito"
            element={
              <RutaProtegida rolesPermitidos={['Cliente', 'Administrador']}>
                <CarritoPage
                  carrito={carrito}
                  total={totalCarrito}
                  onEliminar={eliminarDelCarrito}
                  onActualizarCantidad={actualizarCantidadCarrito}
                  onVaciar={vaciarCarrito}
                  onCompraConfirmada={cargarProductos}
                />
              </RutaProtegida>
            }
          />
          <Route path="/cart" element={<Navigate to="/carrito" replace />} />
          <Route
            path="/mis-pedidos"
            element={
              <RutaProtegida rolesPermitidos={['Cliente', 'Administrador']}>
                <MisPedidos />
              </RutaProtegida>
            }
          />

          {/* === PANEL ADMIN: Solo Administrador y Vendedor === */}
          <Route
            path="/admin"
            element={
              <RutaProtegida rolesPermitidos={['Administrador', 'Vendedor']}>
                <AdminCrud
                  productos={productos}
                  onAgregar={agregarProductoCatalogo}
                  onActualizar={actualizarProductoCatalogo}
                  onEliminar={eliminarProductoCatalogo}
                />
              </RutaProtegida>
            }
          />
        </Routes>
      </main>

      <Footer />
    </div>
  );
}

export default App;