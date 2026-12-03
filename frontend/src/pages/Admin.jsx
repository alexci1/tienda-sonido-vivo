// src/pages/Admin.jsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { cerrarSesion, obtenerSesion } from "../auth/auth.js";
import { apiPedidos, apiUsuarios } from "../utils/api.js";

const PRODUCTO_VACIO = {
  codigo: "",
  nombre: "",
  marca: "",
  modelo: "",
  precio: "",
  stock: "",
  categoria: "Guitarras Eléctricas",
  imagen: "",
  descripcion: ""
};

export default function Admin({ productos, onAgregar, onActualizar, onEliminar }) {
  const navigate = useNavigate();
  const sesion = obtenerSesion();
  const rolActual = sesion?.rol;

  // Estados locales
  const [pestaña, setPestaña] = useState("pedidos"); // 'pedidos' | 'productos' | 'usuarios'
  const [pedidos, setPedidos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [errorApi, setErrorApi] = useState("");
  const [editandoCodigo, setEditandoCodigo] = useState(null);

  // Formulario producto (crear / editar)
  const [nuevoProd, setNuevoProd] = useState(PRODUCTO_VACIO);

  useEffect(() => {
    // 1. Cargar pedidos reales desde el Backend Spring Boot
    apiPedidos.obtenerTodos()
      .then((data) => {
        setErrorApi("");
        if (Array.isArray(data)) {
          const pedidosNormalizados = data.map((p) => ({
            ...p,
            cliente: p.cliente || {
              nombre: p.clienteNombre,
              email: p.clienteEmail,
              telefono: p.clienteTelefono
            }
          }));
          setPedidos(pedidosNormalizados);
        } else {
          setPedidos([]);
        }
      })
      .catch((err) => {
        setPedidos([]);
        setErrorApi(err.message || "No se pudieron cargar los pedidos desde el servidor.");
      });

    // 2. Cargar usuarios reales desde el Backend si es Administrador
    if (rolActual === "Administrador") {
      apiUsuarios.obtenerTodos()
        .then((users) => {
          setUsuarios(Array.isArray(users) ? users : []);
        })
        .catch((err) => {
          setUsuarios([]);
          setErrorApi((prev) => prev || err.message || "No se pudieron cargar los usuarios.");
        });
    } else {
      setUsuarios([]);
    }
  }, [rolActual]);

  function salir() {
    cerrarSesion();
    navigate("/login");
  }

  const handleCambiarEstadoPedido = async (pedidoId, nuevoEstado) => {
    setErrorApi("");
    try {
      const actualizado = await apiPedidos.actualizarEstado(pedidoId, nuevoEstado);
      setPedidos((prev) =>
        prev.map((p) => (p.id === pedidoId ? { ...p, estado: actualizado?.estado || nuevoEstado } : p))
      );
    } catch (err) {
      setErrorApi(err.message || "No se pudo actualizar el estado del pedido en el servidor.");
    }
  };

  const handleEliminarPedido = async (pedidoId) => {
    setErrorApi("");
    try {
      await apiPedidos.eliminar(pedidoId);
      setPedidos((prev) => prev.filter((p) => p.id !== pedidoId));
    } catch (err) {
      setErrorApi(err.message || "No se pudo eliminar el pedido en el servidor.");
    }
  };

  const handleEditarProducto = (prod) => {
    setErrorApi("");
    setEditandoCodigo(prod.codigo);
    setNuevoProd({
      codigo: prod.codigo || "",
      nombre: prod.nombre || "",
      marca: prod.marca || "",
      modelo: prod.modelo || "",
      precio: prod.precio ?? "",
      stock: prod.stock ?? "",
      categoria: prod.categoria || "Guitarras Eléctricas",
      imagen: prod.imagen || "",
      descripcion: prod.descripcion || ""
    });
  };

  const handleCancelarEdicion = () => {
    setEditandoCodigo(null);
    setNuevoProd(PRODUCTO_VACIO);
  };

  const handleGuardarProducto = async (e) => {
    e.preventDefault();
    if (!nuevoProd.nombre || nuevoProd.precio === "" || !nuevoProd.codigo) return;
    setErrorApi("");

    const payload = {
      ...nuevoProd,
      codigo: nuevoProd.codigo.trim(),
      precio: Number(nuevoProd.precio),
      stock: Number(nuevoProd.stock) || 0
    };

    try {
      if (editandoCodigo && onActualizar) {
        await onActualizar(editandoCodigo, payload);
      } else {
        await onAgregar(payload);
      }
      setEditandoCodigo(null);
      setNuevoProd(PRODUCTO_VACIO);
    } catch (err) {
      setErrorApi(err.message || "No se pudo guardar el producto en el servidor.");
    }
  };

  const handleEliminarProducto = async (codigo) => {
    setErrorApi("");
    try {
      await onEliminar(codigo);
      if (editandoCodigo === codigo) {
        handleCancelarEdicion();
      }
    } catch (err) {
      setErrorApi(err.message || "No se pudo eliminar el producto en el servidor.");
    }
  };

  const esAdmin = sesion?.rol === "Administrador";
  const pedidosPendientes = pedidos.filter(
    (p) => p.estado === "En preparación"
  ).length;

  return (
    <div className="admin-dashboard-container">
      {/* Cabecera */}
      <div className="admin-header-section">
        <div>
          <h1>PANEL ADMINISTRATIVO</h1>
          <p className="m-0">
            Bienvenido, <strong className="text-white">{sesion?.usuario}</strong> | Rol:{" "}
            <span className="badge bg-info text-dark">{sesion?.rol}</span>
          </p>
        </div>
        <button className="btn btn-outline-danger fw-bold btn-sm px-3 py-2" onClick={salir}>
          🚪 Cerrar sesión
        </button>
      </div>

      {errorApi && (
        <div className="alert alert-danger mb-3" role="alert">
          {errorApi}
        </div>
      )}

      {/* Tarjetas KPI de Resumen */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card" onClick={() => setPestaña("productos")} style={{ cursor: "pointer" }}>
          <span className="kpi-label">Productos en Catálogo</span>
          <span className="kpi-number">{productos.length}</span>
        </div>
        <div className="admin-kpi-card" onClick={() => setPestaña("pedidos")} style={{ cursor: "pointer" }}>
          <span className="kpi-label">Pedidos Pendientes</span>
          <span className="kpi-number" style={{ color: pedidosPendientes > 0 ? "#ffc107" : "#0099ff" }}>
            {pedidosPendientes}
          </span>
        </div>
        <div className="admin-kpi-card" onClick={() => esAdmin && setPestaña("usuarios")} style={{ cursor: esAdmin ? "pointer" : "default" }}>
          <span className="kpi-label">Usuarios Registrados</span>
          <span className="kpi-number" style={{ color: "#22c55e" }}>{usuarios.length}</span>
        </div>
      </div>

      {/* Navegación por pestañas con diseño Tech */}
      <div className="btn-group mb-4 w-100 flex-wrap shadow-sm" role="group">
        <button
          className={`btn py-2.5 fw-bold ${
            pestaña === "pedidos"
              ? "btn-primary shadow"
              : "btn-dark text-light border-secondary"
          }`}
          onClick={() => setPestaña("pedidos")}
        >
          📦 Gestión de Pedidos ({pedidos.length})
        </button>

        <button
          className={`btn py-2.5 fw-bold ${
            pestaña === "productos"
              ? "btn-primary shadow"
              : "btn-dark text-light border-secondary"
          }`}
          onClick={() => setPestaña("productos")}
        >
          🎛️ Productos y Stock ({productos.length})
        </button>

        {esAdmin && (
          <button
            className={`btn py-2.5 fw-bold ${
              pestaña === "usuarios"
                ? "btn-primary shadow"
                : "btn-dark text-light border-secondary"
            }`}
            onClick={() => setPestaña("usuarios")}
          >
            👥 Usuarios y Roles ({usuarios.length})
          </button>
        )}
      </div>

      {/* PESTAÑA 1: GESTIÓN DE PEDIDOS */}
      {pestaña === "pedidos" && (
        <div className="admin-section-card">
          <h3 className="mb-3">Órdenes de Compra y Seguimiento</h3>
          {pedidos.length === 0 ? (
            <p className="text-secondary mb-0">No hay pedidos registrados en el sistema actualmente.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-dark table-hover align-middle border-secondary mb-0">
                <thead>
                  <tr>
                    <th>N° Pedido</th>
                    <th>Cliente</th>
                    <th>Fecha</th>
                    <th>Tipo Entrega</th>
                    <th>Total</th>
                    <th>Estado</th>
                    <th>Actualizar Estado</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidos.map((p) => (
                    <tr key={p.id}>
                      <td className="fw-bold text-primary">{p.id}</td>
                      <td>
                        <div><strong>{p.cliente?.nombre}</strong></div>
                        <small className="text-secondary">{p.cliente?.email}</small>
                      </td>
                      <td>{p.fecha}</td>
                      <td>{p.metodoEntrega === "despacho" ? "🚚 Despacho" : "🏪 Retiro"}</td>
                      <td className="fw-bold">${p.total?.toLocaleString("es-CL")}</td>
                      <td>
                        <span
                          className={`badge ${
                            p.estado === "Entregado"
                              ? "bg-success"
                              : p.estado === "Despachado"
                              ? "bg-info text-dark"
                              : "bg-warning text-dark"
                          }`}
                        >
                          {p.estado}
                        </span>
                      </td>
                      <td>
                        <select
                          className="form-select form-select-sm bg-dark text-light border-secondary"
                          value={p.estado}
                          onChange={(e) =>
                            handleCambiarEstadoPedido(p.id, e.target.value)
                          }
                        >
                          <option value="En preparación">En preparación</option>
                          <option value="Despachado">Despachado</option>
                          <option value="Entregado">Entregado</option>
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleEliminarPedido(p.id)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA 2: PRODUCTOS Y STOCK */}
      {pestaña === "productos" && (
        <div className="row g-4">
          {/* Formulario Agregar / Editar Producto */}
          <div className="col-lg-4">
            <div className="admin-section-card h-100">
              <h3 className="mb-3">
                {editandoCodigo ? `✏️ Editar Producto (${editandoCodigo})` : "+ Nuevo Producto"}
              </h3>
              <form onSubmit={handleGuardarProducto}>
                <div className="mb-2">
                  <label className="form-label text-light fs-6">Código *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editandoCodigo)}
                    placeholder="Ej: GA006"
                    className="form-control bg-dark text-light border-secondary"
                    value={nuevoProd.codigo}
                    onChange={(e) =>
                      setNuevoProd({ ...nuevoProd, codigo: e.target.value })
                    }
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label text-light fs-6">Nombre *</label>
                  <input
                    type="text"
                    required
                    className="form-control bg-dark text-light border-secondary"
                    value={nuevoProd.nombre}
                    onChange={(e) =>
                      setNuevoProd({ ...nuevoProd, nombre: e.target.value })
                    }
                  />
                </div>
                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <label className="form-label text-light fs-6">Marca</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-light border-secondary"
                      value={nuevoProd.marca}
                      onChange={(e) =>
                        setNuevoProd({ ...nuevoProd, marca: e.target.value })
                      }
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label text-light fs-6">Modelo</label>
                    <input
                      type="text"
                      className="form-control bg-dark text-light border-secondary"
                      value={nuevoProd.modelo}
                      onChange={(e) =>
                        setNuevoProd({ ...nuevoProd, modelo: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <label className="form-label text-light fs-6">Precio (CLP) *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      className="form-control bg-dark text-light border-secondary"
                      value={nuevoProd.precio}
                      onChange={(e) =>
                        setNuevoProd({ ...nuevoProd, precio: e.target.value })
                      }
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label text-light fs-6">Stock *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      className="form-control bg-dark text-light border-secondary"
                      value={nuevoProd.stock}
                      onChange={(e) =>
                        setNuevoProd({ ...nuevoProd, stock: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="mb-2">
                  <label className="form-label text-light fs-6">Categoría</label>
                  <input
                    type="text"
                    className="form-control bg-dark text-light border-secondary"
                    value={nuevoProd.categoria}
                    onChange={(e) =>
                      setNuevoProd({ ...nuevoProd, categoria: e.target.value })
                    }
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label text-light fs-6">URL Imagen</label>
                  <input
                    type="text"
                    placeholder="https://..."
                    className="form-control bg-dark text-light border-secondary"
                    value={nuevoProd.imagen}
                    onChange={(e) =>
                      setNuevoProd({ ...nuevoProd, imagen: e.target.value })
                    }
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label text-light fs-6">Descripción</label>
                  <textarea
                    rows="2"
                    className="form-control bg-dark text-light border-secondary"
                    value={nuevoProd.descripcion}
                    onChange={(e) =>
                      setNuevoProd({ ...nuevoProd, descripcion: e.target.value })
                    }
                  />
                </div>
                <div className="d-flex gap-2 mt-2">
                  <button type="submit" className="admin-btn-primary flex-fill fw-bold py-2">
                    {editandoCodigo ? "Actualizar Producto" : "Guardar Producto"}
                  </button>
                  {editandoCodigo && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary fw-bold"
                      onClick={handleCancelarEdicion}
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* Tabla de Productos */}
          <div className="col-lg-8">
            <div className="admin-section-card h-100">
              <h3 className="mb-3">Inventario en Bodega</h3>
              <div className="table-responsive" style={{ maxHeight: "480px", overflowY: "auto" }}>
                <table className="table table-dark table-striped align-middle border-secondary mb-0">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Producto</th>
                      <th>Precio</th>
                      <th>Stock</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productos.map((prod) => {
                      const keyProd = prod.codigo || prod.id;
                      return (
                        <tr key={keyProd}>
                          <td className="fw-bold text-primary">{prod.codigo}</td>
                          <td>
                            <div className="text-white fw-bold">{prod.nombre}</div>
                            <small className="text-secondary">{prod.marca}</small>
                          </td>
                          <td>${prod.precio?.toLocaleString("es-CL")}</td>
                          <td>
                            <span
                              className={`badge ${
                                (prod.stock || 0) > 0 ? "bg-success" : "bg-danger"
                              }`}
                            >
                              {prod.stock || 0} un.
                            </span>
                          </td>
                          <td>
                            <div className="d-flex gap-2">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-info"
                                onClick={() => handleEditarProducto(prod)}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => handleEliminarProducto(keyProd)}
                              >
                                Eliminar
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: USUARIOS (RBAC) */}
      {pestaña === "usuarios" && esAdmin && (
        <div className="admin-section-card">
          <h3 className="mb-3">Usuarios Registrados en el Sistema (RBAC)</h3>
          <div className="table-responsive">
            <table className="table table-dark table-hover align-middle border-secondary mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Usuario</th>
                  <th>Rol</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => {
                  const rolNorm = (u.rol || "").toUpperCase();
                  return (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td className="fw-bold text-white">{u.nombre}</td>
                      <td>{u.username || u.usuario}</td>
                      <td>
                        <span
                          className={`badge ${
                            rolNorm.includes("ADMIN")
                              ? "bg-danger"
                              : rolNorm.includes("VENDEDOR")
                              ? "bg-warning text-dark"
                              : "bg-secondary"
                          }`}
                        >
                          {u.rol}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}