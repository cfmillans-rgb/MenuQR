/* =====================================================================
   app.js — LÓGICA DEL MENÚ DIGITAL
   Empanadas Tía Paola
   ---------------------------------------------------------------------
   Este archivo NO necesita editarse para el día a día.
   Todo lo que cambia (precios, agotados, horario, pagos, límites)
   está en menu.js.

   Contenido:
    1. Comprobación inicial y constantes
    2. Utilidades (formato, fechas, enlaces, DOM seguro)
    3. Catálogo normalizado desde MENU
    4. Estado del pedido y persistencia (localStorage)
    5. Carrito (sumar, restar, límites, totales)
    6. Interfaz general (encabezado, filtros, catálogo, barra)
    7. Checkout (resumen, retiro, notas, pagos)
    8. Validación, mensaje y envío por WhatsApp
    9. Portapapeles, compartir, avisos
   10. Eventos e inicio

   Nota de seguridad: todo el código y la configuración de una web
   estática son públicos y pueden modificarse desde el navegador.
   Por eso el local siempre verifica precios, stock y pagos por WhatsApp.
   ===================================================================== */

(function () {
    'use strict';

    /* =================================================================
       1. COMPROBACIÓN INICIAL Y CONSTANTES
       ================================================================= */

    const catalogoEl = document.getElementById('catalogo');

    // Si menu.js no cargó, avisamos sin romper la página.
    if (typeof CONFIG === 'undefined' || typeof MENU === 'undefined' || !Array.isArray(MENU)) {
        if (catalogoEl) {
            catalogoEl.textContent = 'No pudimos cargar el menú. Revisa que el archivo menu.js esté publicado junto a esta página.';
        }
        return;
    }

    // Modo de prueba: requiere MODO_PRUEBA.ACTIVO en menu.js Y ?prueba=1 en la URL
    const MODO_PRUEBA = Boolean(CONFIG.MODO_PRUEBA && CONFIG.MODO_PRUEBA.ACTIVO === true &&
        new URLSearchParams(window.location.search).get('prueba') === '1');

    // En modo prueba el pedido se guarda aparte para no mezclarlo con uno real
    const CLAVE_STORAGE = 'tiaPaola.pedido.v1' + (MODO_PRUEBA ? '.prueba' : '');
    const MS_POR_HORA = 60 * 60 * 1000;
    const HORAS_EXPIRACION = enteroPositivo(CONFIG.EXPIRACION_CARRITO_HORAS) || 24;
    const TIENDA_ABIERTA = CONFIG.TIENDA_ABIERTA !== false;
    const NOMBRE_LOCAL = textoSeguro(CONFIG.NOMBRE_LOCAL) || 'Empanadas Tía Paola';
    const NUMERO_WHATSAPP = String(CONFIG.WHATSAPP_NUMERO || '').replace(/\D/g, '');
    const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const BLOQUEO_WHATSAPP_MS = 4000;

    /* =================================================================
       2. UTILIDADES
       ================================================================= */

    /** Atajo para buscar elementos por id. */
    function $(id) { return document.getElementById(id); }

    /** Devuelve un entero positivo o 0 (0 significa «sin límite» en la configuración). */
    function enteroPositivo(valor) {
        const n = Number(valor);
        return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    }

    /** Convierte cualquier valor en texto limpio. */
    function textoSeguro(valor) {
        return typeof valor === 'string' ? valor.trim() : '';
    }

    /** Formato chileno: 2700 -> "$2.700". */
    function formatearCLP(monto) {
        const entero = Math.round(Number(monto) || 0);
        const conPuntos = String(Math.abs(entero)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return (entero < 0 ? '-$' : '$') + conPuntos;
    }

    /** Quita tildes y pasa a minúsculas para comparar textos. */
    function normalizar(texto) {
        return String(texto || '')
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .toLowerCase()
            .trim();
    }

    /** Fecha local de hoy en formato AAAA-MM-DD (para inputs de fecha). */
    function fechaISO(fecha) {
        const a = fecha.getFullYear();
        const m = String(fecha.getMonth() + 1).padStart(2, '0');
        const d = String(fecha.getDate()).padStart(2, '0');
        return a + '-' + m + '-' + d;
    }

    /** Construye una fecha local a partir de "AAAA-MM-DD" y "HH:MM". */
    function construirFecha(fecha, hora) {
        const partesF = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha || '');
        const partesH = /^(\d{2}):(\d{2})/.exec(hora || '');
        if (!partesF || !partesH) return null;
        const resultado = new Date(
            Number(partesF[1]), Number(partesF[2]) - 1, Number(partesF[3]),
            Number(partesH[1]), Number(partesH[2]), 0, 0
        );
        return isNaN(resultado.getTime()) ? null : resultado;
    }

    /** "sábado 12/12/2026 a las 13:30" */
    function fechaLegible(fecha) {
        const d = String(fecha.getDate()).padStart(2, '0');
        const m = String(fecha.getMonth() + 1).padStart(2, '0');
        const h = String(fecha.getHours()).padStart(2, '0');
        const min = String(fecha.getMinutes()).padStart(2, '0');
        return DIAS_SEMANA[fecha.getDay()] + ' ' + d + '/' + m + '/' + fecha.getFullYear() + ' a las ' + h + ':' + min;
    }

    /**
     * Valida un enlace externo: solo HTTPS, con dominio real y sin
     * textos de ejemplo. Bloquea http:, javascript:, data:, etc.
     */
    function esUrlHttpsValida(valor) {
        if (typeof valor !== 'string' || !valor.trim()) return false;
        let url;
        try { url = new URL(valor.trim()); } catch (e) { return false; }
        if (url.protocol !== 'https:') return false;
        const host = url.hostname.toLowerCase();
        if (!host.includes('.')) return false;
        const textosDeEjemplo = ['tu-link', 'tu-dominio', 'url-definitiva', 'ejemplo', 'example', 'localhost'];
        return !textosDeEjemplo.some(function (t) { return host.includes(t); });
    }

    /**
     * Enlace de pago que se usará, o '' si no hay uno válido.
     * En modo prueba se usa LINK_PAGO_PRUEBA (debe ser HTTPS).
     */
    function linkPagoActivo() {
        if (MODO_PRUEBA) {
            const prueba = textoSeguro(CONFIG.MODO_PRUEBA.LINK_PAGO_PRUEBA);
            try {
                if (prueba && new URL(prueba).protocol === 'https:') return prueba;
            } catch (e) { /* enlace de prueba mal escrito */ }
            return '';
        }
        return esUrlHttpsValida(CONFIG.LINK_PAGO_TARJETA) ? CONFIG.LINK_PAGO_TARJETA.trim() : '';
    }

    /** Enlace a Google Maps: usa LINK_MAPS si es válido o busca la dirección. */
    function enlaceMaps() {
        if (esUrlHttpsValida(CONFIG.LINK_MAPS)) return CONFIG.LINK_MAPS.trim();
        const direccion = textoSeguro(CONFIG.DIRECCION);
        // Se agrega "Chile" solo para orientar la búsqueda; no se inventan coordenadas.
        return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(direccion + ', Chile');
    }

    /** Número de WhatsApp legible: 56983678078 -> "+56 9 8367 8078". */
    function numeroLegible() {
        const n = NUMERO_WHATSAPP;
        if (/^569\d{8}$/.test(n)) return '+56 9 ' + n.slice(3, 7) + ' ' + n.slice(7);
        return n ? '+' + n : '';
    }

    /**
     * Crea un elemento del DOM de forma segura (sin innerHTML).
     * opciones: { clase, texto, attrs: {nombre: valor} }
     */
    function crear(etiqueta, opciones, hijos) {
        const el = document.createElement(etiqueta);
        const op = opciones || {};
        if (op.clase) el.className = op.clase;
        if (op.texto !== undefined) el.textContent = op.texto;
        if (op.attrs) {
            Object.keys(op.attrs).forEach(function (nombre) {
                el.setAttribute(nombre, op.attrs[nombre]);
            });
        }
        (hijos || []).forEach(function (hijo) { if (hijo) el.appendChild(hijo); });
        return el;
    }

    /** Código corto de referencia, por ejemplo "#TP-4821". */
    function generarReferencia() {
        let n;
        if (window.crypto && window.crypto.getRandomValues) {
            const arr = new Uint32Array(1);
            window.crypto.getRandomValues(arr);
            n = arr[0] % 9000 + 1000;
        } else {
            n = Math.floor(Math.random() * 9000) + 1000;
        }
        return '#TP-' + n;
    }

    /* =================================================================
       3. CATÁLOGO NORMALIZADO DESDE MENU
       ================================================================= */

    // Se copian y limpian los productos de menu.js. Un producto solo se
    // considera disponible si su campo «disponible» es exactamente true.
    const productos = [];
    const productosPorId = new Map();

    MENU.forEach(function (p) {
        if (!p || p.id === undefined || p.id === null || typeof p.nombre !== 'string') return;
        const precio = Number(p.precio);
        if (!Number.isFinite(precio) || precio < 0) return;
        const id = String(p.id);
        if (productosPorId.has(id)) {
            console.warn('menu.js: el id ' + id + ' está repetido. Se usa solo el primero.');
            return;
        }
        const producto = {
            id: id,
            nombre: p.nombre.trim(),
            precio: Math.round(precio),
            categoria: textoSeguro(p.categoria) || 'Otras',
            preparacion: textoSeguro(p.preparacion) || 'Frita',
            disponible: p.disponible === true
        };
        productos.push(producto);
        productosPorId.set(id, producto);
    });

    // Categorías en el mismo orden en que aparecen en menu.js
    const categorias = [];
    productos.forEach(function (p) {
        if (categorias.indexOf(p.categoria) === -1) categorias.push(p.categoria);
    });

    function esAlHorno(p) { return normalizar(p.preparacion).indexOf('horno') !== -1; }

    /* =================================================================
       4. ESTADO DEL PEDIDO Y PERSISTENCIA
       ================================================================= */

    /** Estado vacío. El carrito guarda solo id -> cantidad (nunca precios). */
    function estadoInicial() {
        const ahora = Date.now();
        return {
            version: 1,
            carrito: {},
            nombre: '',
            retiroTipo: '',
            retiroFecha: '',
            retiroHora: '',
            notas: '',
            pago: '',
            pagoTienda: '',
            pagaCon: '',
            referencia: '',
            pagoOnlineAbierto: false,
            whatsappAbierto: false,
            creado: ahora,
            actualizado: ahora
        };
    }

    let estado = estadoInicial();
    let storageDisponible = true;
    let avisoStorageMostrado = false;

    /** ¿El pedido tiene algo que valga la pena guardar? */
    function hayDatosGuardables() {
        return Object.keys(estado.carrito).length > 0 ||
            estado.nombre || estado.notas || estado.pago || estado.retiroFecha;
    }

    /** Guarda el pedido en este navegador. Si falla, la página sigue funcionando. */
    function guardar() {
        estado.actualizado = Date.now();
        if (!storageDisponible) return;
        try {
            if (hayDatosGuardables()) {
                window.localStorage.setItem(CLAVE_STORAGE, JSON.stringify(estado));
            } else {
                window.localStorage.removeItem(CLAVE_STORAGE);
            }
        } catch (e) {
            storageDisponible = false;
            if (!avisoStorageMostrado) {
                avisoStorageMostrado = true;
                mostrarToast('Tu navegador no permite guardar el pedido. Puedes seguir usando el menú normalmente.');
            }
        }
    }

    /** Elimina todos los datos guardados del pedido. */
    function borrarAlmacenamiento() {
        try { window.localStorage.removeItem(CLAVE_STORAGE); } catch (e) { /* sin acceso: nada que borrar */ }
    }

    /** ¿Pasó el plazo de expiración desde la última actualización? */
    function estaExpirado(datos) {
        const marca = Number(datos && datos.actualizado) || 0;
        return !marca || (Date.now() - marca) > HORAS_EXPIRACION * MS_POR_HORA;
    }

    /** Recorta textos guardados para no confiar en datos manipulados. */
    function limitarTexto(valor, max) {
        return typeof valor === 'string' ? valor.slice(0, max) : '';
    }

    /**
     * Recupera el pedido guardado.
     * Devuelve { recuperado, expirado, quitados: [nombres] }.
     */
    function cargar() {
        const resultado = { recuperado: false, expirado: false, quitados: [], ajustados: [] };
        let crudo = null;
        try {
            crudo = window.localStorage.getItem(CLAVE_STORAGE);
        } catch (e) {
            storageDisponible = false;
            return resultado;
        }
        if (!crudo) return resultado;

        let datos;
        try { datos = JSON.parse(crudo); } catch (e) { borrarAlmacenamiento(); return resultado; }
        if (!datos || typeof datos !== 'object') { borrarAlmacenamiento(); return resultado; }

        // Expiración: se borran carrito, nombre y datos del checkout
        if (estaExpirado(datos)) {
            borrarAlmacenamiento();
            resultado.expirado = true;
            return resultado;
        }

        const nuevo = estadoInicial();
        nuevo.creado = Number(datos.creado) || nuevo.creado;
        nuevo.actualizado = Number(datos.actualizado) || nuevo.actualizado;
        nuevo.nombre = limitarTexto(datos.nombre, 60);
        nuevo.retiroTipo = ['asap', 'programado'].indexOf(datos.retiroTipo) !== -1 ? datos.retiroTipo : '';
        nuevo.retiroFecha = /^\d{4}-\d{2}-\d{2}$/.test(datos.retiroFecha || '') ? datos.retiroFecha : '';
        nuevo.retiroHora = /^\d{2}:\d{2}$/.test(datos.retiroHora || '') ? datos.retiroHora : '';
        nuevo.notas = limitarTexto(datos.notas, 300);
        nuevo.pago = ['tienda', 'transferencia', 'online'].indexOf(datos.pago) !== -1 ? datos.pago : '';
        nuevo.pagoTienda = ['efectivo', 'tarjeta'].indexOf(datos.pagoTienda) !== -1 ? datos.pagoTienda : '';
        nuevo.pagaCon = String(datos.pagaCon || '').replace(/\D/g, '').slice(0, 9);
        nuevo.referencia = /^#TP-\d{3,6}$/.test(datos.referencia || '') ? datos.referencia : '';
        nuevo.pagoOnlineAbierto = datos.pagoOnlineAbierto === true;
        nuevo.whatsappAbierto = datos.whatsappAbierto === true;

        // Revalidación del carrito contra el MENU actual
        const maxProducto = enteroPositivo(CONFIG.MAX_CANTIDAD_PRODUCTO);
        const carritoGuardado = datos.carrito && typeof datos.carrito === 'object' ? datos.carrito : {};
        Object.keys(carritoGuardado).forEach(function (id) {
            const cantidad = enteroPositivo(carritoGuardado[id]);
            if (!cantidad) return;
            const producto = productosPorId.get(String(id));
            if (!producto || !producto.disponible) {
                resultado.quitados.push(producto ? producto.nombre : 'Un producto que ya no está en el menú');
                return;
            }
            let final = Math.min(cantidad, 999);
            if (maxProducto && final > maxProducto) {
                final = maxProducto;
                resultado.ajustados.push(producto.nombre);
            }
            nuevo.carrito[producto.id] = final;
        });

        estado = nuevo;
        resultado.recuperado = Object.keys(estado.carrito).length > 0;
        if (resultado.quitados.length || resultado.ajustados.length) {
            estado.referencia = '';
            guardar();
        }
        return resultado;
    }

    /* =================================================================
       5. CARRITO
       ================================================================= */

    function cantidadDe(id) { return estado.carrito[id] || 0; }

    /** Líneas del carrito con precios SIEMPRE tomados del MENU actual. */
    function lineasCarrito() {
        return productos
            .filter(function (p) { return p.disponible && cantidadDe(p.id) > 0; })
            .map(function (p) {
                const cantidad = cantidadDe(p.id);
                return { producto: p, cantidad: cantidad, subtotal: cantidad * p.precio };
            });
    }

    function totalUnidades() {
        return lineasCarrito().reduce(function (s, l) { return s + l.cantidad; }, 0);
    }

    function totalPesos() {
        return lineasCarrito().reduce(function (s, l) { return s + l.subtotal; }, 0);
    }

    /** Mensajes de límites superados (vacío si todo está bien). */
    function erroresLimites() {
        const errores = [];
        const maxProducto = enteroPositivo(CONFIG.MAX_CANTIDAD_PRODUCTO);
        const maxPedido = enteroPositivo(CONFIG.MAX_CANTIDAD_PEDIDO);
        if (maxProducto) {
            lineasCarrito().forEach(function (l) {
                if (l.cantidad > maxProducto) {
                    errores.push('Máximo ' + maxProducto + ' unidades de ' + l.producto.nombre + ' por pedido.');
                }
            });
        }
        if (maxPedido && totalUnidades() > maxPedido) {
            errores.push('El máximo por pedido es de ' + maxPedido + ' empanadas. Ajusta las cantidades para continuar.');
        }
        return errores;
    }

    /** Suma o resta unidades respetando disponibilidad y límites. */
    function cambiarCantidad(id, delta) {
        const producto = productosPorId.get(String(id));
        if (!producto) return;

        if (delta > 0) {
            if (!producto.disponible) {
                mostrarToast(producto.nombre + ' está agotada por ahora.');
                return;
            }
            const maxProducto = enteroPositivo(CONFIG.MAX_CANTIDAD_PRODUCTO);
            const maxPedido = enteroPositivo(CONFIG.MAX_CANTIDAD_PEDIDO);
            if (maxProducto && cantidadDe(producto.id) + delta > maxProducto) {
                mostrarToast('Puedes pedir hasta ' + maxProducto + ' unidades de ' + producto.nombre + '.');
                return;
            }
            if (maxPedido && totalUnidades() + delta > maxPedido) {
                mostrarToast('El máximo por pedido es de ' + maxPedido + ' empanadas.');
                return;
            }
        }

        const nueva = Math.max(0, cantidadDe(producto.id) + delta);
        if (nueva === 0) delete estado.carrito[producto.id];
        else estado.carrito[producto.id] = nueva;

        reiniciarSolicitud();
        guardar();
        actualizarTodo();
        anunciar(producto.nombre + ': ' + nueva + (nueva === 1 ? ' unidad' : ' unidades') + ' en tu pedido. Total ' + formatearCLP(totalPesos()) + '.');
    }

    /** Quita un producto completo del carrito. */
    function quitarProducto(id) {
        const producto = productosPorId.get(String(id));
        delete estado.carrito[String(id)];
        reiniciarSolicitud();
        guardar();
        actualizarTodo();
        if (producto) anunciar(producto.nombre + ' quitada del pedido.');
    }

    /** Vacía el carrito (mantiene nombre y preferencias). */
    function vaciarCarrito() {
        estado.carrito = {};
        reiniciarSolicitud();
        guardar();
        actualizarTodo();
        mostrarToast('Carrito vaciado.');
    }

    /** Si el pedido cambia, la solicitud anterior deja de valer. */
    function reiniciarSolicitud() {
        estado.referencia = '';
        estado.whatsappAbierto = false;
    }

    /* =================================================================
       6. INTERFAZ GENERAL
       ================================================================= */

    let filtroActivo = 'todas';
    let textoBusqueda = '';
    const tarjetas = new Map(); // id -> { li, valor, menos, mas }

    /** Completa encabezado, banner, dirección y textos según CONFIG. */
    function aplicarConfiguracion() {
        const direccion = textoSeguro(CONFIG.DIRECCION);
        const maps = enlaceMaps();

        $('dir-header').textContent = direccion;
        $('footer-dir').textContent = direccion;
        $('dir-checkout').textContent = direccion;
        ['btn-como-llegar', 'footer-maps', 'maps-checkout'].forEach(function (idEl) {
            const a = $(idEl);
            a.href = maps;
            a.setAttribute('aria-label', 'Cómo llegar a ' + direccion + ' (se abre en Google Maps)');
        });

        // Horario: se muestra la etiqueta y se evita repetir "(por confirmar)"
        let horario = textoSeguro(CONFIG.HORARIO_ATENCION);
        const porConfirmar = CONFIG.HORARIO_POR_CONFIRMAR !== false;
        if (porConfirmar) horario = horario.replace(/\s*\(por confirmar\)\s*$/i, '');
        $('horario-texto').textContent = horario;
        $('horario-tag').hidden = !porConfirmar;

        // Estado del local (control manual con TIENDA_ABIERTA)
        const estadoLocal = $('estado-local');
        estadoLocal.textContent = TIENDA_ABIERTA ? 'Recibiendo pedidos' : 'Cerrado · solo reservas';
        estadoLocal.classList.toggle('estado-local--cerrado', !TIENDA_ABIERTA);

        if (!TIENDA_ABIERTA) {
            let texto = textoSeguro(CONFIG.MENSAJE_CIERRE) || 'Actualmente estamos cerrados. Puedes dejar tu reserva para el próximo horario de atención.';
            const proxima = textoSeguro(CONFIG.FECHA_PROXIMA_APERTURA);
            if (proxima) texto += ' Próxima apertura (referencial): ' + proxima + '.';
            $('banner-cerrado-texto').textContent = texto;
            $('banner-cerrado').hidden = false;
            $('btn-enviar-texto').textContent = 'Reservar para próximo horario';
        }

        // Tiempo de preparación (nunca se garantiza)
        const minutos = enteroPositivo(CONFIG.TIEMPO_PREPARACION_MIN);
        $('tiempo-prep').textContent = minutos
            ? 'Tiempo estimado de preparación: ' + minutos + ' minutos (referencial).'
            : 'El tiempo de preparación será confirmado por WhatsApp.';

        // Aviso visible del modo de prueba
        if (MODO_PRUEBA) {
            $('banner-prueba').hidden = false;
            document.title = '[PRUEBA] ' + document.title;
        }

        // Mensajes configurables
        const mensajePedido = textoSeguro(CONFIG.MENSAJE_PEDIDO);
        if (mensajePedido) {
            $('texto-confirmacion').textContent = mensajePedido + ' La disponibilidad, el tiempo de preparación y los pagos serán verificados por WhatsApp.';
        }
        $('horas-expiracion').textContent = String(HORAS_EXPIRACION);
        $('numero-visible').textContent = numeroLegible();
    }

    /** Crea los botones de filtro: Todas, Al Horno y cada categoría. */
    function construirFiltros() {
        const contenedor = $('filtros');
        const opciones = [{ valor: 'todas', texto: 'Todas' }];
        if (productos.some(esAlHorno)) opciones.push({ valor: 'horno', texto: 'Al Horno' });
        categorias.forEach(function (c) { opciones.push({ valor: 'cat:' + c, texto: c }); });

        opciones.forEach(function (op) {
            const b = crear('button', {
                clase: 'filtro',
                texto: op.texto,
                attrs: { type: 'button', 'data-filtro': op.valor, 'aria-pressed': op.valor === filtroActivo ? 'true' : 'false' }
            });
            contenedor.appendChild(b);
        });
    }

    function pasaFiltro(p) {
        if (filtroActivo === 'todas') return true;
        if (filtroActivo === 'horno') return esAlHorno(p);
        return 'cat:' + p.categoria === filtroActivo;
    }

    function pasaBusqueda(p, consulta) {
        if (!consulta) return true;
        const texto = normalizar(p.nombre + ' ' + p.categoria + ' ' + p.preparacion);
        return consulta.split(/\s+/).every(function (palabra) { return texto.indexOf(palabra) !== -1; });
    }

    /** Dibuja el catálogo agrupado por categoría. */
    function renderCatalogo() {
        const consulta = normalizar(textoBusqueda);
        catalogoEl.replaceChildren();
        tarjetas.clear();
        let visibles = 0;

        categorias.forEach(function (categoria) {
            const items = productos.filter(function (p) {
                return p.categoria === categoria && pasaFiltro(p) && pasaBusqueda(p, consulta);
            });
            if (!items.length) return;
            visibles += items.length;

            const idTitulo = 'cat-' + normalizar(categoria).replace(/[^a-z0-9]+/g, '-');
            const lista = crear('ul', { clase: 'grilla' });
            items.forEach(function (p) { lista.appendChild(crearTarjeta(p)); });

            catalogoEl.appendChild(crear('section', { clase: 'categoria', attrs: { 'aria-labelledby': idTitulo } }, [
                crear('h3', { clase: 'categoria__titulo', texto: categoria, attrs: { id: idTitulo } }),
                lista
            ]));
        });

        $('sin-resultados').hidden = visibles > 0;
        $('resultado-conteo').textContent = visibles
            ? 'Mostrando ' + visibles + (visibles === 1 ? ' empanada.' : ' empanadas.')
            : 'No hay empanadas que coincidan con tu búsqueda.';
        actualizarTarjetas();
    }

    /** Tarjeta de producto con selector - 0 +. */
    function crearTarjeta(p) {
        const horno = esAlHorno(p);
        const meta = crear('div', { clase: 'tarjeta__meta' }, [
            crear('span', { clase: 'badge ' + (horno ? 'badge--horno' : 'badge--frita'), texto: horno ? 'Al horno' : 'Frita' }),
            p.disponible ? null : crear('span', { clase: 'badge badge--agotada', texto: 'Agotada' })
        ]);

        const menos = crear('button', {
            clase: 'cantidad__btn',
            texto: '−',
            attrs: { type: 'button', 'data-accion': 'restar', 'data-id': p.id, 'aria-label': 'Quitar 1 ' + p.nombre }
        });
        const valor = crear('span', { clase: 'cantidad__valor', texto: '0', attrs: { 'aria-hidden': 'true' } });
        const mas = crear('button', {
            clase: 'cantidad__btn cantidad__btn--mas',
            texto: '+',
            attrs: { type: 'button', 'data-accion': 'sumar', 'data-id': p.id, 'aria-label': 'Agregar 1 ' + p.nombre }
        });
        const textoLector = crear('span', { clase: 'solo-lector' });

        if (!p.disponible) {
            menos.disabled = true;
            mas.disabled = true;
            mas.setAttribute('aria-label', p.nombre + ' agotada, no se puede agregar');
        }

        const li = crear('li', { clase: 'tarjeta' + (p.disponible ? '' : ' tarjeta--agotada') }, [
            crear('div', { clase: 'tarjeta__info' }, [
                crear('h4', { clase: 'tarjeta__nombre', texto: p.nombre }),
                meta
            ]),
            crear('div', { clase: 'tarjeta__pie' }, [
                crear('p', { clase: 'tarjeta__precio', texto: formatearCLP(p.precio) })
            ]),
            crear('div', {
                clase: 'cantidad',
                attrs: { role: 'group', 'aria-label': 'Cantidad de ' + p.nombre }
            }, [menos, valor, textoLector, mas])
        ]);

        tarjetas.set(p.id, { li: li, valor: valor, menos: menos, mas: mas, lector: textoLector });
        return li;
    }

    /** Actualiza contadores de las tarjetas sin volver a dibujar el catálogo. */
    function actualizarTarjetas() {
        tarjetas.forEach(function (t, id) {
            const p = productosPorId.get(id);
            const cantidad = cantidadDe(id);
            t.valor.textContent = String(cantidad);
            t.lector.textContent = cantidad + ' en el pedido';
            t.li.classList.toggle('tarjeta--en-carrito', cantidad > 0);
            if (p && p.disponible) t.menos.disabled = cantidad === 0;
        });
    }

    /** Barra inferior con cantidad, total y botón «Revisar pedido». */
    function actualizarBarra() {
        const unidades = totalUnidades();
        const barra = $('barra-carrito');
        barra.hidden = unidades === 0;
        document.body.classList.toggle('con-barra', unidades > 0);
        $('barra-cantidad').textContent = unidades + (unidades === 1 ? ' empanada' : ' empanadas');
        $('barra-total').textContent = formatearCLP(totalPesos());
    }

    function actualizarTodo() {
        actualizarTarjetas();
        actualizarBarra();
        if (checkoutAbierto()) renderCheckout();
    }

    /* =================================================================
       7. CHECKOUT
       ================================================================= */

    const dialogo = $('checkout');
    const dialogoNativo = typeof dialogo.showModal === 'function';
    let elementoPrevio = null;
    let scrollGuardado = 0;

    function checkoutAbierto() {
        return dialogo.hasAttribute('open');
    }

    function bloquearScroll() {
        scrollGuardado = window.scrollY || window.pageYOffset || 0;
        document.body.classList.add('sin-scroll');
        document.body.style.position = 'fixed';
        document.body.style.top = '-' + scrollGuardado + 'px';
        document.body.style.left = '0';
        document.body.style.right = '0';
    }

    function desbloquearScroll() {
        document.body.classList.remove('sin-scroll');
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        try { window.scrollTo({ top: scrollGuardado, behavior: 'instant' }); }
        catch (e) { window.scrollTo(0, scrollGuardado); }
    }

    function abrirCheckout() {
        if (checkoutAbierto()) return;
        elementoPrevio = document.activeElement;
        mostrarVista('formulario');
        poblarFormulario();
        renderCheckout();
        limpiarErrores();
        bloquearScroll();
        if (dialogoNativo) {
            dialogo.showModal();
        } else {
            dialogo.setAttribute('open', '');
            dialogo.classList.add('checkout--respaldo');
        }
        $('checkout-cuerpo').scrollTop = 0;
        $('btn-cerrar-checkout').focus();
    }

    function cerrarCheckout() {
        if (!checkoutAbierto()) return;
        if (dialogoNativo) {
            dialogo.close(); // dispara el evento «close» -> alCerrarCheckout
        } else {
            dialogo.removeAttribute('open');
            dialogo.classList.remove('checkout--respaldo');
            alCerrarCheckout();
        }
    }

    /** Limpieza al cerrar: desbloquea el scroll y devuelve el foco. */
    function alCerrarCheckout() {
        desbloquearScroll();
        $('confirmar-vaciar').hidden = true;
        const destino = elementoPrevio && document.body.contains(elementoPrevio) && !elementoPrevio.closest('#barra-carrito[hidden]')
            ? elementoPrevio
            : catalogoEl;
        if (destino && typeof destino.focus === 'function') destino.focus();
    }

    function mostrarVista(vista) {
        $('form-pedido').hidden = vista !== 'formulario';
        $('vista-envio').hidden = vista !== 'envio';
        $('checkout-titulo').textContent = vista === 'envio' ? 'Enviar pedido' : 'Tu pedido';
    }

    /** Vuelve a dibujar todas las secciones dinámicas del checkout. */
    function renderCheckout() {
        renderResumen();
        renderRetiro();
        renderPagos();
    }

    /** A. Resumen editable */
    function renderResumen() {
        const lista = $('lista-resumen');
        const activo = document.activeElement;
        const focoPrevio = activo && lista.contains(activo)
            ? { id: activo.getAttribute('data-id'), accion: activo.getAttribute('data-accion') }
            : null;

        lista.replaceChildren();
        const lineas = lineasCarrito();

        lineas.forEach(function (l) {
            const p = l.producto;
            const menos = crear('button', {
                clase: 'cantidad__btn', texto: '−',
                attrs: { type: 'button', 'data-accion': 'restar', 'data-id': p.id, 'aria-label': 'Quitar 1 ' + p.nombre }
            });
            const mas = crear('button', {
                clase: 'cantidad__btn cantidad__btn--mas', texto: '+',
                attrs: { type: 'button', 'data-accion': 'sumar', 'data-id': p.id, 'aria-label': 'Agregar 1 ' + p.nombre }
            });
            lista.appendChild(crear('li', { clase: 'linea' }, [
                crear('div', {}, [
                    crear('p', { clase: 'linea__nombre', texto: p.nombre }),
                    crear('p', { clase: 'linea__unitario', texto: formatearCLP(p.precio) + ' c/u · ' + (esAlHorno(p) ? 'Al horno' : 'Frita') })
                ]),
                crear('p', { clase: 'linea__subtotal', texto: formatearCLP(l.subtotal), attrs: { 'aria-label': 'Subtotal ' + formatearCLP(l.subtotal) } }),
                crear('div', { clase: 'linea__acciones' }, [
                    crear('div', { clase: 'cantidad', attrs: { role: 'group', 'aria-label': 'Cantidad de ' + p.nombre } }, [
                        menos,
                        crear('span', { clase: 'cantidad__valor', texto: String(l.cantidad) }),
                        mas
                    ]),
                    crear('button', {
                        clase: 'btn-enlace linea__quitar', texto: 'Quitar',
                        attrs: { type: 'button', 'data-accion': 'eliminar', 'data-id': p.id, 'aria-label': 'Quitar ' + p.nombre + ' del pedido' }
                    })
                ])
            ]));
        });

        const vacio = lineas.length === 0;
        $('carrito-vacio').hidden = !vacio;
        $('btn-vaciar').hidden = vacio;
        if (vacio) $('confirmar-vaciar').hidden = true;
        $('total-checkout').textContent = formatearCLP(totalPesos());

        const limites = erroresLimites();
        const alerta = $('alerta-limites');
        alerta.hidden = limites.length === 0;
        alerta.textContent = limites.join(' ');

        // Devuelve el foco al mismo botón tras redibujar
        if (focoPrevio && focoPrevio.id) {
            const mismo = lista.querySelector('[data-id="' + CSS.escape(focoPrevio.id) + '"][data-accion="' + focoPrevio.accion + '"]');
            if (mismo) {
                mismo.focus();
            } else {
                // El producto desapareció del resumen: el foco va al título
                const titulo = $('t-resumen');
                titulo.setAttribute('tabindex', '-1');
                titulo.focus();
            }
        }
    }

    /** B. Retiro: inmediato o programado (solo programado si está cerrado). */
    function renderRetiro() {
        const hoy = fechaISO(new Date());
        $('campo-fecha').min = hoy;

        if (!TIENDA_ABIERTA) {
            estado.retiroTipo = 'programado';
            $('opciones-retiro').hidden = true;
            $('legend-retiro').textContent = 'Fecha y hora de tu reserva';
            let nota = 'Estamos cerrados en este momento. Indica la fecha y hora en que quieres retirar tu reserva.';
            const proxima = textoSeguro(CONFIG.FECHA_PROXIMA_APERTURA);
            if (proxima) nota += ' Próxima apertura (referencial): ' + proxima + '.';
            const horario = textoSeguro(CONFIG.HORARIO_ATENCION);
            if (horario) nota += ' Horario: ' + horario + '.';
            $('nota-reserva').textContent = nota;
            $('nota-reserva').hidden = false;
            $('campos-fecha').hidden = false;
        } else {
            $('opciones-retiro').hidden = false;
            $('nota-reserva').hidden = true;
            $('campos-fecha').hidden = estado.retiroTipo !== 'programado';
        }
    }

    /** Datos de transferencia completos (sin contar el correo, que es opcional). */
    function datosTransferencia() {
        const d = CONFIG.DATOS_TRANSFERENCIA || {};
        return {
            banco: textoSeguro(d.banco),
            tipoCuenta: textoSeguro(d.tipoCuenta),
            numeroCuenta: textoSeguro(d.numeroCuenta),
            rut: textoSeguro(d.rut),
            titular: textoSeguro(d.titular),
            correo: textoSeguro(d.correo)
        };
    }

    function transferenciaCompleta() {
        const d = datosTransferencia();
        return Boolean(d.banco && d.tipoCuenta && d.numeroCuenta && d.rut && d.titular);
    }

    /** ¿Qué medios de pago están habilitados para este total? */
    function disponibilidadPagos(total) {
        const maxTienda = enteroPositivo(CONFIG.MONTO_MAX_PAGO_TIENDA);
        const tiendaExcedida = maxTienda > 0 && total > maxTienda;
        // Por seguridad, cualquier valor distinto de false se trata como «demo».
        const esDemo = CONFIG.DATOS_TRANSFERENCIA_ES_DEMO !== false;
        // En modo prueba la transferencia ficticia se habilita, con aviso visible
        const transferenciaOk = (MODO_PRUEBA || !esDemo) && transferenciaCompleta();
        const onlineOk = Boolean(linkPagoActivo());

        return {
            maxTienda: maxTienda,
            esDemo: esDemo,
            tienda: {
                ok: !tiendaExcedida,
                motivo: tiendaExcedida ? 'Disponible para pedidos de hasta ' + formatearCLP(maxTienda) + '.' : ''
            },
            transferencia: {
                ok: transferenciaOk,
                motivo: transferenciaOk ? '' : 'No disponible por ahora.'
            },
            online: {
                ok: onlineOk,
                motivo: onlineOk ? '' : 'No disponible por ahora.'
            }
        };
    }

    /** Dibuja filas de datos bancarios en un <dl> usando textContent. */
    function llenarDatosBanco(dl) {
        const d = datosTransferencia();
        const filas = [
            ['Banco', d.banco], ['Tipo de cuenta', d.tipoCuenta], ['N° de cuenta', d.numeroCuenta],
            ['RUT', d.rut], ['Titular', d.titular], ['Correo', d.correo]
        ];
        dl.replaceChildren();
        filas.forEach(function (f) {
            if (!f[1]) return;
            dl.appendChild(crear('div', {}, [crear('dt', { texto: f[0] }), crear('dd', { texto: f[1] })]));
        });
    }

    function textoDatosBanco() {
        const d = datosTransferencia();
        return [
            'Banco: ' + d.banco,
            'Tipo de cuenta: ' + d.tipoCuenta,
            'N° de cuenta: ' + d.numeroCuenta,
            'RUT: ' + d.rut,
            'Titular: ' + d.titular,
            d.correo ? 'Correo: ' + d.correo : ''
        ].filter(Boolean).join('\n');
    }

    /** Monto con que paga en efectivo (0 si está vacío). */
    function montoPagaCon() {
        return parseInt(String(estado.pagaCon || '').replace(/\D/g, ''), 10) || 0;
    }

    /** Medios de pago: habilita/deshabilita opciones y muestra el panel elegido. */
    function renderPagos() {
        const total = totalPesos();
        const disp = disponibilidadPagos(total);

        // Si el medio elegido dejó de estar disponible, se desmarca
        if (estado.pago && !disp[estado.pago].ok) {
            const eraTienda = estado.pago === 'tienda';
            estado.pago = '';
            guardar();
            mostrarErrorCampo('error-pago', eraTienda
                ? 'El pago en tienda no está disponible para este total. Elige otro medio de pago.'
                : 'El medio de pago que habías elegido no está disponible. Elige otro.');
        }

        ['tienda', 'transferencia', 'online'].forEach(function (metodo) {
            const label = document.querySelector('.metodo[data-metodo="' + metodo + '"]');
            const input = label.querySelector('input');
            const ok = disp[metodo].ok;
            input.disabled = !ok;
            input.checked = estado.pago === metodo;
            label.classList.toggle('metodo--deshabilitado', !ok);
            label.classList.toggle('metodo--activo', estado.pago === metodo);
            $('motivo-' + metodo).textContent = disp[metodo].motivo;
        });

        // Aviso amable cuando el total supera el máximo para pagar en tienda
        const aviso = $('aviso-limite-tienda');
        if (!disp.tienda.ok) {
            const alternativas = [];
            if (disp.transferencia.ok) alternativas.push('transferencia');
            if (disp.online.ok) alternativas.push('pago online con tarjeta');
            aviso.textContent = 'Los pedidos sobre ' + formatearCLP(disp.maxTienda) + ' no pueden pagarse en el local. ' +
                (alternativas.length
                    ? 'Para pedidos grandes puedes usar ' + alternativas.join(' o ') + '.'
                    : 'Por ahora no hay otro medio de pago habilitado: puedes reducir la cantidad o escribirnos por WhatsApp para coordinar.');
            aviso.hidden = false;
        } else {
            aviso.hidden = true;
        }

        // Panel: pago en tienda
        $('panel-tienda').hidden = estado.pago !== 'tienda';
        document.querySelectorAll('input[name="pagoTienda"]').forEach(function (r) {
            r.checked = r.value === estado.pagoTienda;
        });
        $('panel-efectivo').hidden = estado.pagoTienda !== 'efectivo';
        $('nota-tarjeta-local').hidden = estado.pagoTienda !== 'tarjeta';
        renderVuelto(total);

        // Panel: transferencia real
        $('panel-transferencia').hidden = estado.pago !== 'transferencia';
        if (estado.pago === 'transferencia') llenarDatosBanco($('datos-transferencia'));

        // Datos de prueba: visibles solo como información, con aviso destacado
        const demo = $('demo-transferencia');
        demo.hidden = MODO_PRUEBA || !(disp.esDemo && transferenciaCompleta());
        $('aviso-prueba-transferencia').hidden = !(MODO_PRUEBA && disp.esDemo);
        $('aviso-prueba-online').hidden = !MODO_PRUEBA;
        if (!demo.hidden) llenarDatosBanco($('datos-demo'));

        // Panel: tarjeta online (dos pasos)
        $('panel-online').hidden = estado.pago !== 'online';
        $('online-total').textContent = formatearCLP(total);
        const link = $('link-pagar');
        if (disp.online.ok) {
            link.href = linkPagoActivo();
            link.removeAttribute('aria-disabled');
            link.removeAttribute('tabindex');
        } else {
            link.removeAttribute('href');
            link.setAttribute('aria-disabled', 'true');
            link.setAttribute('tabindex', '-1');
        }
        $('paso2-online').classList.toggle('paso--activo', estado.pagoOnlineAbierto);
    }

    /** Cálculo de vuelto para pago en efectivo. */
    function renderVuelto(total) {
        const pagaCon = montoPagaCon();
        $('calc-total').textContent = formatearCLP(total);
        if (!pagaCon) {
            $('calc-paga').textContent = 'Monto justo';
            $('calc-vuelto').textContent = '—';
            mostrarErrorCampo('error-paga-con', '', $('campo-paga-con'));
            $('campo-paga-con').closest('.input-pesos').classList.remove('invalido');
            return;
        }
        $('calc-paga').textContent = formatearCLP(pagaCon);
        if (pagaCon < total) {
            $('calc-vuelto').textContent = '—';
            mostrarErrorCampo('error-paga-con', 'El monto debe ser igual o mayor al total (' + formatearCLP(total) + ').', $('campo-paga-con'));
            $('campo-paga-con').closest('.input-pesos').classList.add('invalido');
        } else {
            $('calc-vuelto').textContent = formatearCLP(pagaCon - total);
            mostrarErrorCampo('error-paga-con', '', $('campo-paga-con'));
            $('campo-paga-con').closest('.input-pesos').classList.remove('invalido');
        }
    }

    /** Copia el estado guardado a los campos del formulario. */
    function poblarFormulario() {
        $('campo-nombre').value = estado.nombre;
        $('campo-notas').value = estado.notas;
        $('campo-fecha').value = estado.retiroFecha;
        $('campo-hora').value = estado.retiroHora;
        $('campo-paga-con').value = estado.pagaCon;
        document.querySelectorAll('input[name="retiro"]').forEach(function (r) {
            r.checked = r.value === estado.retiroTipo;
        });
    }

    /* =================================================================
       8. VALIDACIÓN, MENSAJE Y ENVÍO POR WHATSAPP
       ================================================================= */

    function mostrarErrorCampo(idError, mensaje, campo) {
        const p = $(idError);
        p.textContent = mensaje || '';
        p.hidden = !mensaje;
        if (campo) {
            if (mensaje) campo.setAttribute('aria-invalid', 'true');
            else campo.removeAttribute('aria-invalid');
        }
    }

    function limpiarErrores() {
        mostrarErrorCampo('error-nombre', '', $('campo-nombre'));
        mostrarErrorCampo('error-retiro', '', $('campo-fecha'));
        $('campo-hora').removeAttribute('aria-invalid');
        mostrarErrorCampo('error-pago', '');
        mostrarErrorCampo('error-pago-tienda', '');
        $('error-general').hidden = true;
    }

    /**
     * Revalida el carrito contra MENU justo antes de enviar.
     * Devuelve los nombres de productos que se quitaron.
     */
    function revalidarCarrito() {
        const quitados = [];
        Object.keys(estado.carrito).forEach(function (id) {
            const p = productosPorId.get(id);
            const cantidad = enteroPositivo(estado.carrito[id]);
            if (!p || !p.disponible || !cantidad) {
                if (p) quitados.push(p.nombre);
                delete estado.carrito[id];
            } else {
                estado.carrito[id] = cantidad;
            }
        });
        if (quitados.length) {
            reiniciarSolicitud();
            guardar();
        }
        return quitados;
    }

    /** Valida todo el formulario. Devuelve el primer elemento con error o null. */
    function validarFormulario() {
        limpiarErrores();
        let primero = null;
        const marcar = function (el) { if (!primero) primero = el; };
        const total = totalPesos();

        // Carrito
        if (!lineasCarrito().length) {
            marcar($('btn-cerrar-checkout'));
            $('error-general').textContent = 'Tu carrito está vacío. Agrega al menos una empanada.';
            $('error-general').hidden = false;
            return primero;
        }
        if (erroresLimites().length) marcar($('lista-resumen').querySelector('button') || $('alerta-limites'));

        // Nombre
        const nombre = estado.nombre.trim();
        if (nombre.length < 2) {
            mostrarErrorCampo('error-nombre', 'Escribe el nombre de quien retira.', $('campo-nombre'));
            marcar($('campo-nombre'));
        }

        // Retiro
        if (!estado.retiroTipo) {
            mostrarErrorCampo('error-retiro', 'Elige cuándo retiras tu pedido.');
            marcar(document.querySelector('input[name="retiro"]'));
        } else if (estado.retiroTipo === 'programado') {
            const fecha = construirFecha(estado.retiroFecha, estado.retiroHora);
            if (!fecha) {
                mostrarErrorCampo('error-retiro', TIENDA_ABIERTA
                    ? 'Indica la fecha y la hora de retiro.'
                    : 'Indica la fecha y la hora de tu reserva.', $('campo-fecha'));
                marcar(!estado.retiroFecha ? $('campo-fecha') : $('campo-hora'));
            } else if (fecha.getTime() <= Date.now()) {
                mostrarErrorCampo('error-retiro', 'La fecha y hora deben ser posteriores a este momento.', $('campo-fecha'));
                $('campo-hora').setAttribute('aria-invalid', 'true');
                marcar($('campo-fecha'));
            }
        }

        // Pago
        const disp = disponibilidadPagos(total);
        if (!estado.pago) {
            mostrarErrorCampo('error-pago', 'Elige un medio de pago.');
            marcar(document.querySelector('input[name="pago"]:not(:disabled)') || $('error-pago'));
        } else if (!disp[estado.pago].ok) {
            mostrarErrorCampo('error-pago', 'Ese medio de pago no está disponible. Elige otro.');
            marcar(document.querySelector('input[name="pago"]:not(:disabled)') || $('error-pago'));
        } else if (estado.pago === 'tienda') {
            if (!estado.pagoTienda) {
                mostrarErrorCampo('error-pago-tienda', 'Indica si pagarás en efectivo o con tarjeta en el local.');
                marcar(document.querySelector('input[name="pagoTienda"]'));
            } else if (estado.pagoTienda === 'efectivo') {
                const pagaCon = montoPagaCon();
                if (pagaCon && pagaCon < total) marcar($('campo-paga-con'));
            }
        }

        if (primero) {
            $('error-general').textContent = 'Revisa los datos marcados para continuar.';
            $('error-general').hidden = false;
        }
        return primero;
    }

    function textoRetiro() {
        if (estado.retiroTipo === 'asap' && TIENDA_ABIERTA) return 'Lo antes posible';
        const fecha = construirFecha(estado.retiroFecha, estado.retiroHora);
        if (!fecha) return 'Por coordinar';
        return (TIENDA_ABIERTA ? '' : 'Reserva para el ') + fechaLegible(fecha);
    }

    function textoPago(total) {
        switch (estado.pago) {
            case 'tienda':
                if (estado.pagoTienda === 'tarjeta') return 'Tarjeta en local';
                if (montoPagaCon()) {
                    return 'Efectivo (paga con ' + formatearCLP(montoPagaCon()) + ', vuelto estimado ' + formatearCLP(montoPagaCon() - total) + ')';
                }
                return 'Efectivo (paga justo o sin monto especificado)';
            case 'transferencia':
                return 'Transferencia (enviaré el comprobante por este chat)';
            case 'online':
                return 'Link de pago con tarjeta (enviaré el comprobante por este chat)';
            default:
                return 'Por definir';
        }
    }

    /** Limpia saltos de línea excesivos en textos del cliente. */
    function limpiarParaMensaje(texto, unaLinea) {
        let t = String(texto || '').replace(/\r/g, '').trim();
        t = unaLinea ? t.replace(/\s*\n\s*/g, ' ') : t.replace(/\n{3,}/g, '\n\n');
        return t;
    }

    /** Arma el mensaje de WhatsApp con el formato acordado. */
    function construirMensaje() {
        const lineas = lineasCarrito();
        const total = totalPesos();
        const partes = [
            (MODO_PRUEBA ? '[PRUEBA - NO PREPARAR] ' : '') + 'Hola ' + NOMBRE_LOCAL + ', quiero hacer este pedido:',
            '',
            'Pedido: ' + estado.referencia,
            'Nombre: ' + limpiarParaMensaje(estado.nombre, true),
            'Retiro: ' + textoRetiro(),
            '',
            'Detalle:'
        ];
        lineas.forEach(function (l) {
            partes.push('- ' + l.cantidad + 'x ' + l.producto.nombre + ' (' + formatearCLP(l.subtotal) + ')');
        });
        partes.push('', 'Total: ' + formatearCLP(total), '', 'Medio de pago: ' + textoPago(total));
        const notas = limpiarParaMensaje(estado.notas, false);
        if (notas) partes.push('', 'Notas: ' + notas);
        return partes.join('\n');
    }

    function enlaceWhatsApp(mensaje) {
        return 'https://wa.me/' + NUMERO_WHATSAPP + '?text=' + encodeURIComponent(mensaje);
    }

    let mensajeActual = '';
    let procesando = false;
    let ultimoClicWhatsApp = 0;

    /** Paso previo a WhatsApp: valida y muestra la solicitud preparada. */
    function prepararSolicitud() {
        if (procesando) return;
        procesando = true;
        const boton = $('btn-enviar');
        boton.disabled = true;

        try {
            // Revalida productos, disponibilidad y precios con el MENU actual
            const quitados = revalidarCarrito();
            if (quitados.length) {
                actualizarTodo();
                mostrarAvisoRecuperado('Algunas empanadas ya no están disponibles y las quitamos de tu pedido: ' + quitados.join(', ') + '. Revisa tu pedido antes de continuar.');
                $('aviso-recuperado').scrollIntoView({ block: 'start' });
                return;
            }

            renderPagos(); // recalcula total y disponibilidad de pagos
            const conError = validarFormulario();
            if (conError) {
                conError.focus();
                if (conError.scrollIntoView) conError.scrollIntoView({ block: 'center' });
                return;
            }

            if (!NUMERO_WHATSAPP || NUMERO_WHATSAPP.length < 8) {
                $('error-general').textContent = 'El número de WhatsApp del local no está configurado. Por favor intenta más tarde.';
                $('error-general').hidden = false;
                return;
            }

            if (!estado.referencia) estado.referencia = generarReferencia();
            guardar();

            mensajeActual = construirMensaje();
            $('mensaje-preview').textContent = mensajeActual;
            $('btn-abrir-whatsapp').href = enlaceWhatsApp(mensajeActual);
            $('codigo-envio').textContent = estado.referencia;
            $('recordatorio-comprobante').hidden = !(estado.pago === 'transferencia' || estado.pago === 'online');
            actualizarEstadoEnvio(estado.whatsappAbierto);

            mostrarVista('envio');
            $('checkout-cuerpo').scrollTop = 0;
            $('t-envio').focus();
        } finally {
            procesando = false;
            boton.disabled = false;
        }
    }

    /** Mensajes de estado honestos: nunca «Pedido confirmado». */
    function actualizarEstadoEnvio(abierto) {
        const caja = $('estado-envio');
        caja.classList.toggle('estado-envio--abierto', abierto);
        // Paso 1 (abrir WhatsApp) -> Paso 2 (tocar Enviar en WhatsApp)
        $('paso-envio-1').classList.toggle('paso-envio--actual', !abierto);
        $('paso-envio-1').classList.toggle('paso-envio--hecho', abierto);
        $('paso-envio-2').classList.toggle('paso-envio--actual', abierto);
        $('paso-envio-1').querySelector('.paso-envio__num').textContent = abierto ? '✓' : '1';
        if (abierto) {
            $('estado-envio-etiqueta').textContent = 'Falta tocar Enviar en WhatsApp';
            $('t-envio').textContent = 'Se abrió el enlace para continuar tu pedido';
            $('estado-envio-texto').textContent = 'Recuerda tocar Enviar en WhatsApp y esperar la confirmación del local. Si no se abrió WhatsApp, copia el mensaje y envíalo manualmente.';
            $('btn-abrir-whatsapp-texto').textContent = 'Volver a abrir WhatsApp';
        } else {
            $('estado-envio-etiqueta').textContent = 'Último paso · tu pedido aún no se envía';
            $('t-envio').textContent = '¡Casi listo! Falta enviar tu pedido';
            $('estado-envio-texto').textContent = 'Solicitud preparada. Revisa tu pedido y continúa por WhatsApp.';
            $('btn-abrir-whatsapp-texto').textContent = 'Abrir WhatsApp con mi pedido';
        }
    }

    /** Clic en «Abrir WhatsApp con mi pedido» con protección ante clics repetidos. */
    function alAbrirWhatsApp(evento) {
        const ahora = Date.now();
        const enlace = $('btn-abrir-whatsapp');
        if (ahora - ultimoClicWhatsApp < BLOQUEO_WHATSAPP_MS || !mensajeActual) {
            evento.preventDefault();
            if (mensajeActual) mostrarToast('Ya abrimos WhatsApp. Revisa la otra pestaña o aplicación.');
            return;
        }
        ultimoClicWhatsApp = ahora;
        enlace.setAttribute('aria-disabled', 'true');
        setTimeout(function () { enlace.removeAttribute('aria-disabled'); }, BLOQUEO_WHATSAPP_MS);

        // El carrito NO se vacía: el cliente puede volver y reenviar
        estado.whatsappAbierto = true;
        guardar();
        actualizarEstadoEnvio(true);
    }

    function mostrarAvisoRecuperado(texto) {
        const aviso = $('aviso-recuperado');
        aviso.textContent = texto;
        aviso.hidden = !texto;
    }

    /** Borra todo lo guardado y deja la página como nueva. */
    function borrarDatos() {
        borrarAlmacenamiento();
        estado = estadoInicial();
        mensajeActual = '';
        poblarFormulario();
        mostrarAvisoRecuperado('');
        mostrarVista('formulario');
        actualizarTodo();
        if (checkoutAbierto()) cerrarCheckout();
        mostrarToast('Listo. Borramos los datos de tu pedido de este navegador.');
    }

    /** Confirmación de dos toques para acciones destructivas pequeñas. */
    function confirmarConDosToques(boton, accion) {
        if (boton.dataset.confirmando === '1') {
            clearTimeout(Number(boton.dataset.temporizador));
            boton.textContent = boton.dataset.textoOriginal;
            boton.dataset.confirmando = '';
            accion();
            return;
        }
        boton.dataset.textoOriginal = boton.textContent;
        boton.dataset.confirmando = '1';
        boton.textContent = 'Toca de nuevo para confirmar';
        boton.dataset.temporizador = String(setTimeout(function () {
            boton.textContent = boton.dataset.textoOriginal;
            boton.dataset.confirmando = '';
        }, 4000));
    }

    /* =================================================================
       9. PORTAPAPELES, COMPARTIR Y AVISOS
       ================================================================= */

    /** Intenta copiar texto. Devuelve true si funcionó. */
    async function copiarTexto(texto) {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(texto);
                return true;
            }
        } catch (e) { /* se intenta el método alternativo */ }

        try {
            // Dentro de un modal, el textarea temporal debe ir en el modal abierto
            const contenedor = document.querySelector('dialog[open]') || document.body;
            const area = document.createElement('textarea');
            area.value = texto;
            area.setAttribute('readonly', '');
            area.style.position = 'fixed';
            area.style.top = '0';
            area.style.left = '0';
            area.style.opacity = '0';
            contenedor.appendChild(area);
            area.focus();
            area.select();
            area.setSelectionRange(0, texto.length);
            const ok = document.execCommand('copy');
            area.remove();
            return ok;
        } catch (e) {
            return false;
        }
    }

    /** Si el portapapeles falla, muestra el texto para copiarlo a mano. */
    function mostrarCopiaManual(texto) {
        const dlg = $('dialogo-copia');
        const area = $('copia-texto');
        area.value = texto;
        if (typeof dlg.showModal === 'function') dlg.showModal();
        else { dlg.setAttribute('open', ''); dlg.classList.add('dialogo-copia--respaldo'); }
        area.focus();
        area.select();
    }

    function cerrarCopiaManual() {
        const dlg = $('dialogo-copia');
        if (typeof dlg.close === 'function' && dlg.open) dlg.close();
        else { dlg.removeAttribute('open'); dlg.classList.remove('dialogo-copia--respaldo'); }
    }

    /** Copia y muestra la confirmación visual en el mismo botón. */
    async function copiarConAviso(boton, texto, textoExito) {
        const ok = await copiarTexto(texto);
        if (!ok) { mostrarCopiaManual(texto); return; }
        if (!boton.dataset.textoOriginal) boton.dataset.textoOriginal = boton.textContent;
        boton.textContent = textoExito;
        anunciar(textoExito);
        clearTimeout(Number(boton.dataset.temporizadorCopia));
        boton.dataset.temporizadorCopia = String(setTimeout(function () {
            boton.textContent = boton.dataset.textoOriginal;
        }, 2000));
    }

    /** Compartir: navigator.share o copiar el enlace. */
    async function compartirMenu() {
        const url = window.location.origin && window.location.origin !== 'null'
            ? window.location.origin + window.location.pathname
            : window.location.href;
        const datos = {
            title: 'Empanadas Tía Paola | Menú Digital',
            text: 'Mira el menú de Empanadas Tía Paola y pide por WhatsApp:',
            url: url
        };
        if (navigator.share) {
            try {
                await navigator.share(datos);
                return;
            } catch (e) {
                if (e && e.name === 'AbortError') return; // el cliente canceló
            }
        }
        const ok = await copiarTexto(url);
        if (ok) mostrarToast('Enlace del menú copiado. ¡Compártelo!');
        else mostrarCopiaManual(url);
    }

    let temporizadorToast = 0;
    function mostrarToast(texto) {
        const toast = $('toast');
        toast.textContent = texto;
        toast.hidden = false;
        clearTimeout(temporizadorToast);
        temporizadorToast = setTimeout(function () { toast.hidden = true; }, 3800);
    }

    /** Anuncio para lectores de pantalla. */
    function anunciar(texto) {
        const zona = $('anunciador');
        zona.textContent = '';
        setTimeout(function () { zona.textContent = texto; }, 60);
    }

    /** Revisa la expiración (por ejemplo, al volver a la pestaña). */
    function revisarExpiracion() {
        if (hayDatosGuardables() && estaExpirado(estado)) {
            borrarAlmacenamiento();
            estado = estadoInicial();
            poblarFormulario();
            if (checkoutAbierto()) cerrarCheckout();
            actualizarTodo();
            mostrarToast('Tu pedido guardado expiró y fue eliminado.');
        }
    }

    /* =================================================================
       10. EVENTOS E INICIO
       ================================================================= */

    function registrarEventos() {
        // Botones + / - del catálogo (delegación)
        catalogoEl.addEventListener('click', function (e) {
            const boton = e.target.closest('button[data-accion]');
            if (!boton || boton.disabled) return;
            cambiarCantidad(boton.getAttribute('data-id'), boton.getAttribute('data-accion') === 'sumar' ? 1 : -1);
        });

        // Filtros
        $('filtros').addEventListener('click', function (e) {
            const boton = e.target.closest('button[data-filtro]');
            if (!boton) return;
            filtroActivo = boton.getAttribute('data-filtro');
            document.querySelectorAll('#filtros .filtro').forEach(function (b) {
                b.setAttribute('aria-pressed', b === boton ? 'true' : 'false');
            });
            if (boton.scrollIntoView) boton.scrollIntoView({ block: 'nearest', inline: 'center' });
            renderCatalogo();
        });

        // Buscador
        const buscador = $('buscador');
        buscador.addEventListener('input', function () {
            textoBusqueda = buscador.value;
            $('btn-limpiar-busqueda').hidden = !textoBusqueda;
            renderCatalogo();
        });
        buscador.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); buscador.blur(); }
        });
        const limpiarBusqueda = function (enfocar) {
            buscador.value = '';
            textoBusqueda = '';
            $('btn-limpiar-busqueda').hidden = true;
            renderCatalogo();
            if (enfocar) buscador.focus();
        };
        $('btn-limpiar-busqueda').addEventListener('click', function () { limpiarBusqueda(true); });
        $('btn-sin-resultados-limpiar').addEventListener('click', function () {
            filtroActivo = 'todas';
            document.querySelectorAll('#filtros .filtro').forEach(function (b) {
                b.setAttribute('aria-pressed', b.getAttribute('data-filtro') === 'todas' ? 'true' : 'false');
            });
            limpiarBusqueda(true);
        });

        // Compartir
        $('btn-compartir').addEventListener('click', compartirMenu);

        // Abrir y cerrar checkout
        $('btn-revisar').addEventListener('click', abrirCheckout);
        $('btn-cerrar-checkout').addEventListener('click', cerrarCheckout);
        dialogo.addEventListener('click', function (e) {
            if (e.target === dialogo) cerrarCheckout(); // clic en el fondo oscuro
            if (e.target.closest('[data-cerrar-checkout]')) cerrarCheckout();
        });
        dialogo.addEventListener('close', function () { if (dialogoNativo) alCerrarCheckout(); });
        // Si algún navegador desplaza el contenedor del diálogo, se devuelve a su lugar
        dialogo.addEventListener('scroll', function () {
            if (dialogo.scrollTop || dialogo.scrollLeft) { dialogo.scrollTop = 0; dialogo.scrollLeft = 0; }
        });
        document.addEventListener('keydown', function (e) {
            // Escape para el respaldo sin <dialog> nativo
            if (e.key === 'Escape' && !dialogoNativo && checkoutAbierto()) cerrarCheckout();
        });

        // Resumen editable
        $('lista-resumen').addEventListener('click', function (e) {
            const boton = e.target.closest('button[data-accion]');
            if (!boton) return;
            const id = boton.getAttribute('data-id');
            const accion = boton.getAttribute('data-accion');
            if (accion === 'sumar') cambiarCantidad(id, 1);
            else if (accion === 'restar') cambiarCantidad(id, -1);
            else if (accion === 'eliminar') quitarProducto(id);
        });

        // Vaciar carrito con confirmación
        $('btn-vaciar').addEventListener('click', function () {
            $('confirmar-vaciar').hidden = false;
            $('btn-vaciar-no').focus();
        });
        $('btn-vaciar-no').addEventListener('click', function () {
            $('confirmar-vaciar').hidden = true;
            $('btn-vaciar').focus();
        });
        $('btn-vaciar-si').addEventListener('click', function () {
            $('confirmar-vaciar').hidden = true;
            vaciarCarrito();
            const volver = $('carrito-vacio').querySelector('button');
            if (volver) volver.focus();
        });

        // Datos del cliente
        $('campo-nombre').addEventListener('input', function (e) {
            estado.nombre = e.target.value.slice(0, 60);
            if (estado.nombre.trim().length >= 2) mostrarErrorCampo('error-nombre', '', e.target);
            guardar();
        });

        document.querySelectorAll('input[name="retiro"]').forEach(function (r) {
            r.addEventListener('change', function () {
                estado.retiroTipo = r.value;
                mostrarErrorCampo('error-retiro', '', $('campo-fecha'));
                guardar();
                renderRetiro();
                if (r.value === 'programado') $('campo-fecha').focus();
            });
        });

        $('campo-fecha').addEventListener('change', function (e) {
            estado.retiroFecha = e.target.value;
            mostrarErrorCampo('error-retiro', '', e.target);
            guardar();
        });
        $('campo-hora').addEventListener('change', function (e) {
            estado.retiroHora = e.target.value;
            e.target.removeAttribute('aria-invalid');
            mostrarErrorCampo('error-retiro', '', $('campo-fecha'));
            guardar();
        });

        $('campo-notas').addEventListener('input', function (e) {
            estado.notas = e.target.value.slice(0, 300);
            guardar();
        });

        // Sugerencias de notas
        document.querySelectorAll('.sugerencia').forEach(function (b) {
            b.addEventListener('click', function () {
                const nota = b.getAttribute('data-nota');
                const area = $('campo-notas');
                if (area.value.indexOf(nota) !== -1) return;
                area.value = (area.value.trim() ? area.value.trim() + '. ' : '') + nota;
                estado.notas = area.value.slice(0, 300);
                guardar();
            });
        });

        // Medios de pago
        document.querySelectorAll('input[name="pago"]').forEach(function (r) {
            r.addEventListener('change', function () {
                if (r.disabled) return;
                estado.pago = r.value;
                if (r.value !== 'tienda') estado.pagoTienda = estado.pagoTienda || '';
                mostrarErrorCampo('error-pago', '');
                reiniciarSolicitud();
                guardar();
                renderPagos();
            });
        });
        document.querySelectorAll('input[name="pagoTienda"]').forEach(function (r) {
            r.addEventListener('change', function () {
                estado.pagoTienda = r.value;
                mostrarErrorCampo('error-pago-tienda', '');
                reiniciarSolicitud();
                guardar();
                renderPagos();
            });
        });
        $('campo-paga-con').addEventListener('input', function (e) {
            const limpio = e.target.value.replace(/\D/g, '').slice(0, 9);
            if (limpio !== e.target.value) e.target.value = limpio;
            estado.pagaCon = limpio;
            reiniciarSolicitud();
            guardar();
            renderVuelto(totalPesos());
        });

        // Transferencia y pago online
        $('btn-copiar-datos').addEventListener('click', function (e) {
            copiarConAviso(e.currentTarget, textoDatosBanco(), '¡Copiados!');
        });
        $('btn-copiar-monto').addEventListener('click', function (e) {
            // Solo el número entero, sin puntos ni signo peso (ej: 10800)
            copiarConAviso(e.currentTarget, String(Math.round(totalPesos())), '¡Monto copiado!');
        });
        $('link-pagar').addEventListener('click', function (e) {
            if (!linkPagoActivo()) { e.preventDefault(); return; }
            // Abrir el enlace NO significa que se pagó
            estado.pagoOnlineAbierto = true;
            guardar();
            $('paso2-online').classList.add('paso--activo');
        });

        // Envío
        $('form-pedido').addEventListener('submit', function (e) {
            e.preventDefault();
            prepararSolicitud();
        });
        $('btn-abrir-whatsapp').addEventListener('click', alAbrirWhatsApp);
        $('btn-copiar-mensaje').addEventListener('click', function (e) {
            copiarConAviso(e.currentTarget, mensajeActual, '¡Mensaje copiado!');
        });
        $('btn-volver-editar').addEventListener('click', function () {
            mostrarVista('formulario');
            renderCheckout();
            $('checkout-cuerpo').scrollTop = 0;
            $('campo-nombre').focus();
        });

        // Borrar datos
        $('btn-borrar-datos').addEventListener('click', function (e) { confirmarConDosToques(e.currentTarget, borrarDatos); });
        $('btn-borrar-datos-checkout').addEventListener('click', function (e) { confirmarConDosToques(e.currentTarget, borrarDatos); });

        // Copia manual
        $('btn-copia-cerrar').addEventListener('click', cerrarCopiaManual);

        // Al volver desde WhatsApp, el banco o el link de pago
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') revisarExpiracion();
        });
        window.addEventListener('pageshow', function (e) {
            if (e.persisted) revisarExpiracion();
        });
    }

    function iniciar() {
        aplicarConfiguracion();
        construirFiltros();

        const recuperacion = cargar();
        renderCatalogo();
        actualizarBarra();
        registrarEventos();

        // Avisos de recuperación
        const avisos = [];
        if (recuperacion.quitados.length) {
            avisos.push('Algunas empanadas de tu pedido guardado ya no están disponibles y las quitamos: ' + recuperacion.quitados.join(', ') + '. Revisa tu pedido.');
        }
        if (recuperacion.ajustados.length) {
            avisos.push('Ajustamos la cantidad de ' + recuperacion.ajustados.join(', ') + ' al máximo permitido.');
        }
        if (avisos.length) {
            mostrarAvisoRecuperado(avisos.join(' '));
            mostrarToast('Revisa tu pedido: hubo cambios en la disponibilidad.');
        } else if (recuperacion.recuperado) {
            mostrarToast(estado.whatsappAbierto || estado.pagoOnlineAbierto
                ? 'Recuperamos tu pedido. Toca «Revisar pedido» para continuar.'
                : 'Recuperamos tu pedido guardado.');
        } else if (recuperacion.expirado) {
            mostrarToast('Tu pedido guardado expiró y fue eliminado.');
        }
    }

    iniciar();
})();
