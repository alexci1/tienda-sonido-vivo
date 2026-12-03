package com.sonidovivo.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sonidovivo.model.Pedido;
import com.sonidovivo.model.Producto;
import com.sonidovivo.repository.PedidoRepository;
import com.sonidovivo.repository.ProductoRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
@Slf4j
public class PedidoService {

    private static final double COSTO_DESPACHO = 4990.0;
    private static final DateTimeFormatter FECHA_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final Set<String> ESTADOS_VALIDOS = Set.of("En preparación", "Despachado", "Entregado");

    private final PedidoRepository pedidoRepository;
    private final ProductoRepository productoRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public List<Pedido> listarTodos() {
        return pedidoRepository.findAllByOrderByFechaDesc();
    }

    public List<Pedido> listarPorUsuario(String username) {
        return pedidoRepository.findByUsuarioUsernameOrderByFechaDesc(username);
    }

    public Optional<Pedido> buscarPorId(String id) {
        return pedidoRepository.findById(id);
    }

    /**
     * Registra un pedido validando existencia y stock real de productos en BD,
     * recalculando el total en el servidor y descontando el stock de forma atómica.
     */
    @Transactional
    public Pedido crearPedido(Pedido pedido, String usuarioUsername) {
        if (pedido.getClienteNombre() == null || pedido.getClienteNombre().isBlank()
                || pedido.getClienteEmail() == null || pedido.getClienteEmail().isBlank()) {
            throw new IllegalArgumentException("Los datos del cliente (nombre y email) son obligatorios.");
        }

        double subtotalProductos = validarYDescontarStock(pedido.getItemsJson());
        double costoEnvio = "despacho".equalsIgnoreCase(pedido.getMetodoEntrega()) ? COSTO_DESPACHO : 0.0;

        pedido.setId("SV-" + ThreadLocalRandom.current().nextInt(100000, 1000000));
        pedido.setFecha(LocalDateTime.now().format(FECHA_FORMATTER));
        pedido.setEstado("En preparación");
        pedido.setSeguimiento("STK-" + ThreadLocalRandom.current().nextInt(10000000, 100000000));
        pedido.setUsuarioUsername(usuarioUsername);
        pedido.setTotal(subtotalProductos + costoEnvio);

        return pedidoRepository.save(pedido);
    }

    private double validarYDescontarStock(String itemsJson) {
        if (itemsJson == null || itemsJson.isBlank()) {
            throw new IllegalArgumentException("El pedido debe incluir al menos un producto.");
        }

        final List<Map<String, Object>> items;
        try {
            items = objectMapper.readValue(itemsJson, new TypeReference<List<Map<String, Object>>>() {});
        } catch (Exception e) {
            throw new IllegalArgumentException("Formato de items inválido en el pedido.", e);
        }

        if (items == null || items.isEmpty()) {
            throw new IllegalArgumentException("El carrito no contiene productos válidos.");
        }

        double subtotal = 0.0;
        for (Map<String, Object> item : items) {
            String codigo = item.get("codigo") != null
                    ? String.valueOf(item.get("codigo"))
                    : (item.get("id") != null ? String.valueOf(item.get("id")) : null);

            if (codigo == null || codigo.isBlank()) {
                throw new IllegalArgumentException("Cada item del pedido debe indicar el código del producto.");
            }

            Object cantidadObj = item.get("cantidad");
            if (!(cantidadObj instanceof Number)) {
                throw new IllegalArgumentException("Cantidad inválida para el producto " + codigo);
            }
            int cantidadComprada = ((Number) cantidadObj).intValue();
            if (cantidadComprada <= 0) {
                throw new IllegalArgumentException("La cantidad comprada debe ser mayor a cero para " + codigo);
            }

            Producto prod = productoRepository.findById(codigo)
                    .orElseThrow(() -> new IllegalArgumentException("Producto no encontrado en catálogo: " + codigo));

            int stockActual = prod.getStock() != null ? prod.getStock() : 0;
            if (stockActual < cantidadComprada) {
                throw new IllegalArgumentException(
                        "Stock insuficiente para '" + prod.getNombre() + "' (disponible: " + stockActual + ", solicitado: " + cantidadComprada + ")."
                );
            }

            int nuevoStock = stockActual - cantidadComprada;
            prod.setStock(nuevoStock);
            productoRepository.save(prod);
            log.info("Stock actualizado para producto {}: de {} a {}", codigo, stockActual, nuevoStock);

            subtotal += prod.getPrecio() * cantidadComprada;
        }

        return subtotal;
    }

    public Optional<Pedido> actualizarEstado(String id, String nuevoEstado) {
        if (nuevoEstado == null || !ESTADOS_VALIDOS.contains(nuevoEstado)) {
            throw new IllegalArgumentException("Estado de pedido inválido: " + nuevoEstado);
        }
        return pedidoRepository.findById(id).map(pedido -> {
            pedido.setEstado(nuevoEstado);
            return pedidoRepository.save(pedido);
        });
    }

    public boolean existe(String id) {
        return pedidoRepository.existsById(id);
    }

    public void eliminar(String id) {
        pedidoRepository.deleteById(id);
    }
}
