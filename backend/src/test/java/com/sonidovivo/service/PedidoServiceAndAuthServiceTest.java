package com.sonidovivo.service;

import com.sonidovivo.dto.LoginResponse;
import com.sonidovivo.dto.RegisterRequest;
import com.sonidovivo.model.Pedido;
import com.sonidovivo.model.Producto;
import com.sonidovivo.model.Rol;
import com.sonidovivo.repository.PedidoRepository;
import com.sonidovivo.repository.ProductoRepository;
import com.sonidovivo.repository.UsuarioRepository;
import com.sonidovivo.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PedidoServiceAndAuthServiceTest {

    @Mock
    private PedidoRepository pedidoRepository;
    @Mock
    private ProductoRepository productoRepository;
    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private AuthenticationManager authenticationManager;

    private PedidoService pedidoService;
    private AuthService authService;
    private JwtUtil jwtUtil;

    @BeforeEach
    void setUp() {
        pedidoService = new PedidoService(pedidoRepository, productoRepository);
        jwtUtil = new JwtUtil();
        ReflectionTestUtils.setField(
                jwtUtil,
                "jwtSecret",
                "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970"
        );
        ReflectionTestUtils.setField(jwtUtil, "jwtExpirationMs", 86400000L);
        authService = new AuthService(
                usuarioRepository,
                new BCryptPasswordEncoder(),
                jwtUtil,
                authenticationManager
        );
    }

    @Test
    void registroPublicoSiempreAsignaRolCliente() {
        RegisterRequest req = new RegisterRequest();
        req.setUsername("atacante");
        req.setPassword("123456");
        req.setNombre("Usuario Prueba");
        req.setRol("ADMINISTRADOR");

        when(usuarioRepository.existsByUsername("atacante")).thenReturn(false);

        LoginResponse res = authService.register(req);

        assertEquals("CLIENTE", res.getRol());
        assertTrue(jwtUtil.validarToken(res.getToken()));
        assertEquals("CLIENTE", jwtUtil.obtenerRolDelToken(res.getToken()));
        verify(usuarioRepository).save(argThat(u -> u.getRol() == Rol.CLIENTE));
    }

    @Test
    void crearPedidoRechazaCuandoNoHayStockSuficiente() {
        Producto guitarra = Producto.builder()
                .codigo("GE001")
                .nombre("Guitarra Strat")
                .precio(250000.0)
                .stock(1)
                .build();

        when(productoRepository.findById("GE001")).thenReturn(Optional.of(guitarra));

        Pedido pedido = Pedido.builder()
                .clienteNombre("Pedro Cliente")
                .clienteEmail("pedro@sonidovivo.cl")
                .metodoEntrega("despacho")
                .metodoPago("webpay")
                .itemsJson("[{\"codigo\":\"GE001\",\"cantidad\":3}]")
                .build();

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> pedidoService.crearPedido(pedido, "cliente")
        );

        assertTrue(ex.getMessage().contains("Stock insuficiente"));
        verify(pedidoRepository, never()).save(any());
    }

    @Test
    void crearPedidoRecalculaTotalEnServidorYDescuentaStock() {
        Producto mic = Producto.builder()
                .codigo("MI001")
                .nombre("Micrófono SM58")
                .precio(100000.0)
                .stock(5)
                .build();

        when(productoRepository.findById("MI001")).thenReturn(Optional.of(mic));
        when(pedidoRepository.save(any(Pedido.class))).thenAnswer(inv -> inv.getArgument(0));

        Pedido pedido = Pedido.builder()
                .clienteNombre("Pedro Cliente")
                .clienteEmail("pedro@sonidovivo.cl")
                .metodoEntrega("despacho")
                .metodoPago("webpay")
                .total(1.0) // Total manipulado en cliente debe ser ignorado
                .itemsJson("[{\"codigo\":\"MI001\",\"cantidad\":2}]")
                .build();

        Pedido guardado = pedidoService.crearPedido(pedido, "cliente");

        assertEquals(204990.0, guardado.getTotal());
        assertEquals("cliente", guardado.getUsuarioUsername());
        assertEquals("En preparación", guardado.getEstado());
        assertEquals(3, mic.getStock());
        verify(productoRepository).save(mic);
        verify(pedidoRepository).save(pedido);
    }

    @Test
    void eliminarPedidoDelegadoAlRepositorio() {
        pedidoService.eliminar("SV-123456");
        verify(pedidoRepository).deleteById("SV-123456");
    }
}
