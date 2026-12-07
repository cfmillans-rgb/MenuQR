/* =====================================================================
   app.js — LÓGICA DEL MENÚ DIGITAL
   Empanadas Tía Paola
   ---------------------------------------------------------------------
   Este archivo NO necesita editarse para el día a día.
   Todo lo que cambia (precios, agotados, horario, pagos, fotos,
   límites) está en menu.js.

   Contenido:
    1. Comprobación inicial y constantes
    2. Utilidades (formato, fechas, enlaces, imágenes, DOM seguro)
    3. Horario de atención (abierto/cerrado según la hora de Chile)
    4. Catálogo normalizado desde MENU
    5. Estado del pedido y persistencia (localStorage)
    6. Carrito (sumar, restar, límites, totales)
    7. Interfaz general (encabezado, carta, filtros, barra)
    8. Checkout en 4 pasos: abrir, cerrar y avanzar
       1 Pedido · 2 Datos · 3 Pago · 4 Revisar y enviar
    9. Pasos 1, 2 y 3
   10. Paso 4, mensaje y envío por WhatsApp
   11. Validación por paso
   12. Portapapeles, compartir y avisos
   13. Eventos e inicio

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

    const CLAVE_STORAGE = 'tiaPaola.pedido.v1';
    const MS_POR_HORA = 60 * 60 * 1000;
    const HORAS_EXPIRACION = enteroPositivo(CONFIG.EXPIRACION_CARRITO_HORAS) || 24;
    const NOMBRE_LOCAL = textoSeguro(CONFIG.NOMBRE_LOCAL) || 'Empanadas Tía Paola';
    const NUMERO_WHATSAPP = String(CONFIG.WHATSAPP_NUMERO || '').replace(/\D/g, '');
    const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const BLOQUEO_WHATSAPP_MS = 4000;
    const SVG_NS = 'http://www.w3.org/2000/svg';

    // Medios de pago: efectivo y tarjeta en el local son el «pago en tienda»
    const METODOS_PAGO = ['efectivo', 'tarjeta_local', 'transferencia', 'online'];
    const NOMBRES_ETAPA = { 1: 'Tu pedido', 2: 'Tus datos', 3: 'Cómo quieres pagar', 4: 'Revisar y enviar' };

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

    /** Recorta textos para no confiar en datos manipulados. */
    function limitarTexto(valor, max) {
        return typeof valor === 'string' ? valor.slice(0, max) : '';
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

    /** Fecha local en formato AAAA-MM-DD (para inputs de fecha). */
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

    /** Enlace de pago configurado, o '' si no hay uno válido. */
    function linkPagoActivo() {
        return esUrlHttpsValida(CONFIG.LINK_PAGO_TARJETA) ? CONFIG.LINK_PAGO_TARJETA.trim() : '';
    }

    /**
     * Ruta de una foto configurada en menu.js, o '' si no es válida.
     * Acepta rutas del propio sitio ("fotos/pino.jpg") o enlaces HTTPS.
     */
    function rutaImagen(valor) {
        const v = textoSeguro(valor);
        if (!v) return '';
        if (/^https:\/\//i.test(v)) {
            try { return new URL(v).protocol === 'https:' ? v : ''; } catch (e) { return ''; }
        }
        // Ruta relativa dentro del sitio: sin protocolos, sin «..» y sin empezar con «/»
        if (v.indexOf('..') !== -1 || v.indexOf(':') !== -1 || v.charAt(0) === '/') return '';
        return /\.(jpe?g|png|webp|avif|gif)$/i.test(v) ? v : '';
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

    /** Ícono de empanada (definido una vez en index.html). */
    function iconoEmpanada() {
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'item__icono');
        svg.setAttribute('viewBox', '0 0 64 40');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        const uso = document.createElementNS(SVG_NS, 'use');
        uso.setAttribute('href', '#icono-empanada');
        uso.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#icono-empanada');
        svg.appendChild(uso);
        return svg;
    }

    /**
     * Código de referencia: día y mes (hora de Chile) + 3 caracteres al azar.
     * Ejemplo: "#TP-0612-A7K". No es correlativo: solo identifica la solicitud.
     * Se omiten letras y números que se confunden (0/O, 1/I/L, 5/S, 8/B, 2/Z).
     */
    function generarReferencia() {
        const alfabeto = 'ACDEFGHJKMNPQRTUVWXY34679';
        let dia = '';
        let mes = '';
        try {
            const partes = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit' }).formatToParts(new Date());
            partes.forEach(function (p) {
                if (p.type === 'day') dia = p.value;
                if (p.type === 'month') mes = p.value;
            });
        } catch (e) { /* sin zonas horarias: se usa la fecha del dispositivo */ }
        if (!/^\d{2}$/.test(dia) || !/^\d{2}$/.test(mes)) {
            const hoy = new Date();
            dia = String(hoy.getDate()).padStart(2, '0');
            mes = String(hoy.getMonth() + 1).padStart(2, '0');
        }
        const azar = new Uint32Array(3);
        if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(azar);
        else for (let i = 0; i < 3; i++) azar[i] = Math.floor(Math.random() * 4294967296);
        let sufijo = '';
        for (let i = 0; i < 3; i++) sufijo += alfabeto.charAt(azar[i] % alfabeto.length);
        return '#TP-' + dia + mes + '-' + sufijo;
    }

    /* =================================================================
       3. HORARIO DE ATENCIÓN
       ================================================================= */

    const DIAS_NORMALIZADOS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

    /** "09:30" -> 570 minutos. Devuelve null si el formato no es válido. */
    function minutosDeHora(texto) {
        const m = /^(\d{1,2}):(\d{2})$/.exec(String(texto || '').trim());
        if (!m) return null;
        const h = Number(m[1]);
        const min = Number(m[2]);
        return h > 23 || min > 59 ? null : h * 60 + min;
    }

    /** 570 -> "09:30" */
    function horaDeMinutos(total) {
        return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
    }

    // Horario leído desde menu.js. Si está mal escrito, el modo automático se desactiva.
    const HORARIO = (function () {
        const dias = new Set();
        (Array.isArray(CONFIG.DIAS_ATENCION) ? CONFIG.DIAS_ATENCION : []).forEach(function (d) {
            const i = DIAS_NORMALIZADOS.indexOf(normalizar(d));
            if (i !== -1) dias.add(i);
        });
        const apertura = minutosDeHora(CONFIG.HORA_APERTURA);
        const cierre = minutosDeHora(CONFIG.HORA_CIERRE);
        const valido = dias.size > 0 && apertura !== null && cierre !== null && cierre > apertura;
        if (CONFIG.HORARIO_AUTOMATICO === true && !valido) {
            console.warn('menu.js: revisa DIAS_ATENCION, HORA_APERTURA y HORA_CIERRE. El horario automático quedó desactivado.');
        }
        return { automatico: CONFIG.HORARIO_AUTOMATICO === true && valido, dias: dias, apertura: apertura, cierre: cierre };
    })();

    /** Día (0 = domingo) y minutos del día en la hora de Chile continental. */
    function ahoraEnChile() {
        try {
            const partes = new Intl.DateTimeFormat('en-US', {
                timeZone: 'America/Santiago', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
            }).formatToParts(new Date());
            const valor = function (tipo) {
                const p = partes.find(function (x) { return x.type === tipo; });
                return p ? p.value : '';
            };
            const dias = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
            const h = Number(valor('hour')) % 24;
            const m = Number(valor('minute'));
            if (Object.prototype.hasOwnProperty.call(dias, valor('weekday')) && Number.isFinite(h) && Number.isFinite(m)) {
                return { dia: dias[valor('weekday')], minutos: h * 60 + m };
            }
        } catch (e) { /* navegador sin zonas horarias: se usa la hora del dispositivo */ }
        const d = new Date();
        return { dia: d.getDay(), minutos: d.getHours() * 60 + d.getMinutes() };
    }

    /** Próxima apertura según el horario: { diasAdelante, texto } o null. */
    function proximaApertura(ahora) {
        if (!HORARIO.automatico) return null;
        const hora = horaDeMinutos(HORARIO.apertura);
        for (let i = 0; i < 8; i++) {
            const dia = (ahora.dia + i) % 7;
            if (!HORARIO.dias.has(dia)) continue;
            if (i === 0 && ahora.minutos >= HORARIO.apertura) continue; // hoy ya abrió (y cerró)
            const texto = i === 0 ? 'hoy a las ' + hora
                : (i === 1 ? 'mañana a las ' + hora : 'el ' + DIAS_SEMANA[dia] + ' a las ' + hora);
            return { diasAdelante: i, texto: texto };
        }
        return null;
    }

    /**
     * Estado del local en este momento.
     * TIENDA_ABIERTA: false cierra siempre (vacaciones, imprevistos).
     * Con HORARIO_AUTOMATICO se abre y cierra según el horario de Chile.
     */
    function estadoTienda() {
        if (CONFIG.TIENDA_ABIERTA === false) return { abierta: false, porHorario: false, proxima: null };
        if (!HORARIO.automatico) return { abierta: true, porHorario: false, proxima: null };
        const ahora = ahoraEnChile();
        const abierta = HORARIO.dias.has(ahora.dia) && ahora.minutos >= HORARIO.apertura && ahora.minutos < HORARIO.cierre;
        return { abierta: abierta, porHorario: true, proxima: abierta ? null : proximaApertura(ahora) };
    }

    function tiendaAbierta() { return estadoTienda().abierta; }

    /** "Volvemos a abrir mañana a las 09:00." (o el texto manual de menu.js) */
    function textoReapertura(e) {
        const manual = textoSeguro(CONFIG.FECHA_PROXIMA_APERTURA);
        if (manual) return 'Próxima apertura: ' + manual + '.';
        if (e.proxima) return 'Volvemos a abrir ' + e.proxima.texto + '.';
        return '';
    }

    /** ¿Una fecha de retiro cae fuera del horario de atención? */
    function fueraDeHorario(fecha) {
        if (!HORARIO.automatico) return false;
        const minutos = fecha.getHours() * 60 + fecha.getMinutes();
        return !HORARIO.dias.has(fecha.getDay()) || minutos < HORARIO.apertura || minutos >= HORARIO.cierre;
    }

    /* =================================================================
       4. CATÁLOGO NORMALIZADO DESDE MENU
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
            disponible: p.disponible === true,
            descripcion: limitarTexto(textoSeguro(p.descripcion), 160),
            foto: rutaImagen(p.foto)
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
       5. ESTADO DEL PEDIDO Y PERSISTENCIA
       ================================================================= */

    /** Estado vacío. El carrito guarda solo id -> cantidad (nunca precios). */
    function estadoInicial() {
        const ahora = Date.now();
        return {
            version: 2,
            carrito: {},
            nombre: '',
            retiroTipo: '',
            retiroFecha: '',
            retiroHora: '',
            notas: '',
            pago: '',
            pagaCon: '',
            referencia: '',
            pagoOnlineAbierto: false,
            whatsappAbierto: false,
            paso: 1,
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

    /**
     * Recupera el pedido guardado.
     * Devuelve { recuperado, expirado, quitados: [nombres], ajustados: [nombres] }.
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
        nuevo.pagaCon = String(datos.pagaCon || '').replace(/\D/g, '').slice(0, 9);
        nuevo.referencia = /^#TP-(\d{4}-[A-Z0-9]{3}|\d{3,6})$/.test(datos.referencia || '') ? datos.referencia : '';
        nuevo.pagoOnlineAbierto = datos.pagoOnlineAbierto === true;
        nuevo.whatsappAbierto = datos.whatsappAbierto === true;
        nuevo.paso = [1, 2, 3, 4].indexOf(Number(datos.paso)) !== -1 ? Number(datos.paso) : 1;

        // Medio de pago (incluye la conversión desde la versión anterior)
        if (METODOS_PAGO.indexOf(datos.pago) !== -1) {
            nuevo.pago = datos.pago;
        } else if (datos.pago === 'tienda') {
            nuevo.pago = datos.pagoTienda === 'efectivo' ? 'efectivo' : (datos.pagoTienda === 'tarjeta' ? 'tarjeta_local' : '');
        }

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
            reiniciarSolicitud();
            estado.paso = 1;
            guardar();
        }
        return resultado;
    }

    /* =================================================================
       6. CARRITO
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

    /** Suma o resta unidades respetando disponibilidad y límites. Devuelve true si cambió. */
    function cambiarCantidad(id, delta) {
        const producto = productosPorId.get(String(id));
        if (!producto) return false;

        if (delta > 0) {
            if (!producto.disponible) {
                mostrarToast(producto.nombre + ' está agotada por ahora.');
                return false;
            }
            const maxProducto = enteroPositivo(CONFIG.MAX_CANTIDAD_PRODUCTO);
            const maxPedido = enteroPositivo(CONFIG.MAX_CANTIDAD_PEDIDO);
            if (maxProducto && cantidadDe(producto.id) + delta > maxProducto) {
                mostrarToast('Puedes pedir hasta ' + maxProducto + ' unidades de ' + producto.nombre + '.');
                return false;
            }
            if (maxPedido && totalUnidades() + delta > maxPedido) {
                mostrarToast('El máximo por pedido es de ' + maxPedido + ' empanadas.');
                return false;
            }
        }

        const nueva = Math.max(0, cantidadDe(producto.id) + delta);
        if (nueva === cantidadDe(producto.id)) return false;
        if (nueva === 0) delete estado.carrito[producto.id];
        else estado.carrito[producto.id] = nueva;

        reiniciarSolicitud();
        guardar();
        actualizarTodo();
        anunciar(producto.nombre + ': ' + nueva + (nueva === 1 ? ' unidad' : ' unidades') + ' en tu pedido. Total ' + formatearCLP(totalPesos()) + '.');
        return true;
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
        estado.paso = 1;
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
       7. INTERFAZ GENERAL
       ================================================================= */

    let filtroActivo = 'todas';
    let textoBusqueda = '';
    const tarjetas = new Map(); // id -> { li, valor, menos, mas, lector }

    /** Completa direcciones, horario, contacto, fotos y textos según CONFIG. */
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

        // Horario
        let horario = textoSeguro(CONFIG.HORARIO_ATENCION);
        const porConfirmar = CONFIG.HORARIO_POR_CONFIRMAR === true;
        if (porConfirmar) horario = horario.replace(/\s*\(por confirmar\)\s*$/i, '');
        $('horario-texto').textContent = horario;
        $('horario-retiro').textContent = horario + (porConfirmar ? ' (por confirmar)' : '');
        $('horario-tag').hidden = !porConfirmar;

        // Tiempo de preparación (nunca se garantiza)
        const minutos = enteroPositivo(CONFIG.TIEMPO_PREPARACION_MIN);
        $('tiempo-prep').textContent = minutos
            ? 'Tiempo estimado de preparación: ' + minutos + ' minutos (referencial).'
            : 'El tiempo de preparación será confirmado por WhatsApp.';

        // Mensaje de confirmación configurable
        const mensajePedido = textoSeguro(CONFIG.MENSAJE_PEDIDO);
        if (mensajePedido) {
            $('texto-confirmacion').textContent = mensajePedido + ' La disponibilidad, el tiempo de preparación y los pagos serán verificados por WhatsApp.';
        }

        // Contacto por WhatsApp
        document.querySelectorAll('.numero-visible').forEach(function (el) { el.textContent = numeroLegible(); });
        document.querySelectorAll('.js-wsp').forEach(function (a) {
            if (NUMERO_WHATSAPP) a.href = 'https://wa.me/' + NUMERO_WHATSAPP;
            a.setAttribute('aria-label', 'Escribir por WhatsApp al ' + numeroLegible());
        });
        document.querySelectorAll('.horas-expiracion').forEach(function (el) { el.textContent = String(HORAS_EXPIRACION); });

        aplicarFotosYPresentacion();
    }

    /** Foto de portada y presentación: solo aparecen si están configuradas. */
    function aplicarFotosYPresentacion() {
        const portada = rutaImagen(CONFIG.FOTO_PORTADA);
        if (portada) {
            const img = $('portada-img');
            img.addEventListener('error', function () { $('portada').hidden = true; });
            img.src = portada;
            $('portada').hidden = false;
        }

        const presentacion = CONFIG.PRESENTACION || {};
        const texto = textoSeguro(presentacion.TEXTO);
        if (!texto) return;
        $('titulo-presentacion').textContent = textoSeguro(presentacion.TITULO) || 'Sobre Tía Paola';
        const contenedor = $('presentacion-texto');
        texto.split(/\n\s*\n/).forEach(function (parrafo) {
            if (parrafo.trim()) contenedor.appendChild(crear('p', { texto: parrafo.trim() }));
        });
        const foto = rutaImagen(presentacion.FOTO);
        if (foto) {
            const img = $('presentacion-foto');
            img.addEventListener('error', function () { img.hidden = true; });
            img.src = foto;
            img.hidden = false;
        }
        $('presentacion').hidden = false;
    }

    /** Estado abierto/cerrado: etiqueta del encabezado, aviso y checkout. */
    let ultimoEstadoAbierto = null;
    function aplicarEstadoTienda() {
        const e = estadoTienda();
        const etiqueta = $('estado-local');
        if (e.abierta) {
            etiqueta.textContent = HORARIO.automatico ? 'Abierto hasta las ' + horaDeMinutos(HORARIO.cierre) : 'Recibiendo pedidos';
        } else {
            etiqueta.textContent = e.porHorario ? 'Cerrado ahora' : 'Cerrado · solo reservas';
        }
        etiqueta.classList.toggle('estado-local--cerrado', !e.abierta);

        if (!e.abierta) {
            const base = textoSeguro(CONFIG.MENSAJE_CIERRE) || 'Actualmente estamos cerrados. Puedes dejar tu reserva para el próximo horario de atención.';
            const reapertura = textoReapertura(e);
            $('banner-cerrado-texto').textContent = base + (reapertura ? ' ' + reapertura : '');
        }
        $('banner-cerrado').hidden = e.abierta;

        // Si cambió mientras el cliente hacía su pedido, se actualiza el checkout
        const cambio = ultimoEstadoAbierto !== null && ultimoEstadoAbierto !== e.abierta;
        ultimoEstadoAbierto = e.abierta;
        if (cambio && checkoutAbierto()) {
            if (etapaActual === 2) renderRetiro();
            renderPie();
        }
    }

    /** Crea los botones de filtro: Todas, Al Horno y cada categoría. */
    function construirFiltros() {
        const contenedor = $('filtros');
        const opciones = [{ valor: 'todas', texto: 'Todas' }];
        if (productos.some(esAlHorno)) opciones.push({ valor: 'horno', texto: 'Al Horno' });
        categorias.forEach(function (c) { opciones.push({ valor: 'cat:' + c, texto: c }); });

        opciones.forEach(function (op) {
            contenedor.appendChild(crear('button', {
                clase: 'filtro',
                texto: op.texto,
                attrs: { type: 'button', 'data-filtro': op.valor, 'aria-pressed': op.valor === filtroActivo ? 'true' : 'false' }
            }));
        });
    }

    function pasaFiltro(p) {
        if (filtroActivo === 'todas') return true;
        if (filtroActivo === 'horno') return esAlHorno(p);
        return 'cat:' + p.categoria === filtroActivo;
    }

    function pasaBusqueda(p, consulta) {
        if (!consulta) return true;
        const texto = normalizar(p.nombre + ' ' + p.categoria + ' ' + p.preparacion + ' ' + p.descripcion);
        return consulta.split(/\s+/).every(function (palabra) { return texto.indexOf(palabra) !== -1; });
    }

    /** Dibuja la carta agrupada por categoría. */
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
            const lista = crear('ul', { clase: 'lista' });
            items.forEach(function (p) { lista.appendChild(crearItem(p)); });

            catalogoEl.appendChild(crear('section', { clase: 'categoria', attrs: { 'aria-labelledby': idTitulo } }, [
                crear('h3', { clase: 'categoria__titulo', texto: categoria, attrs: { id: idTitulo } }),
                lista
            ]));
        });

        catalogoEl.hidden = visibles === 0;
        $('sin-resultados').hidden = visibles > 0;
        $('resultado-conteo').textContent = visibles
            ? 'Mostrando ' + visibles + (visibles === 1 ? ' empanada.' : ' empanadas.')
            : 'No hay empanadas que coincidan con tu búsqueda.';
        actualizarTarjetas();
    }

    /** Foto de la empanada; si no carga, vuelve al ícono. */
    function crearFotoItem(p) {
        const img = crear('img', {
            clase: 'item__foto',
            attrs: { src: p.foto, alt: '', loading: 'lazy', decoding: 'async', width: '60', height: '60' }
        });
        img.addEventListener('error', function () { img.replaceWith(iconoEmpanada()); });
        return img;
    }

    /** Fila de la carta: ícono · nombre ........ precio · botón «+». */
    function crearItem(p) {
        const horno = esAlHorno(p);
        const meta = crear('p', { clase: 'item__meta' }, [
            crear('span', { clase: 'item__prep' + (horno ? ' item__prep--horno' : ''), texto: horno ? 'Al horno' : 'Frita' })
        ]);
        if (p.descripcion) meta.appendChild(document.createTextNode(' · ' + p.descripcion));

        const cuerpo = crear('div', { clase: 'item__cuerpo' }, [
            crear('div', { clase: 'item__linea' }, [
                crear('h4', { clase: 'item__nombre', texto: p.nombre }),
                crear('span', { clase: 'item__puntos', attrs: { 'aria-hidden': 'true' } }),
                crear('span', { clase: 'item__precio', texto: formatearCLP(p.precio) })
            ]),
            meta
        ]);

        const li = crear('li', { clase: 'item' + (p.disponible ? '' : ' item--agotada') }, [
            p.foto ? crearFotoItem(p) : iconoEmpanada(),
            cuerpo
        ]);

        // Agotada: sin botón para agregar
        if (!p.disponible) {
            li.appendChild(crear('span', { clase: 'item__agotada', texto: 'Agotada' }));
            tarjetas.set(p.id, { li: li });
            return li;
        }

        const menos = crear('button', {
            clase: 'cantidad__btn cantidad__btn--menos',
            texto: '−',
            attrs: { type: 'button', 'data-accion': 'restar', 'data-id': p.id, 'aria-label': 'Quitar 1 ' + p.nombre }
        });
        const valor = crear('span', { clase: 'cantidad__valor', texto: '0', attrs: { 'aria-hidden': 'true' } });
        const lector = crear('span', { clase: 'solo-lector' });
        const mas = crear('button', {
            clase: 'cantidad__btn cantidad__btn--mas',
            texto: '+',
            attrs: { type: 'button', 'data-accion': 'sumar', 'data-id': p.id, 'aria-label': 'Agregar 1 ' + p.nombre }
        });
        li.appendChild(crear('div', {
            clase: 'cantidad',
            attrs: { role: 'group', 'aria-label': 'Cantidad de ' + p.nombre }
        }, [menos, valor, lector, mas]));

        tarjetas.set(p.id, { li: li, valor: valor, menos: menos, mas: mas, lector: lector });
        return li;
    }

    /** Actualiza cantidades de la carta sin volver a dibujarla. */
    function actualizarTarjetas() {
        tarjetas.forEach(function (t, id) {
            if (!t.mas) return; // agotada
            const cantidad = cantidadDe(id);
            const menosEnfocado = document.activeElement === t.menos;
            t.valor.textContent = String(cantidad);
            t.lector.textContent = cantidad ? cantidad + ' en el pedido' : '';
            t.li.classList.toggle('item--en-carrito', cantidad > 0);
            t.menos.disabled = cantidad === 0;
            // Si el «−» desaparece, el foco pasa al «+»
            if (cantidad === 0 && menosEnfocado) t.mas.focus();
        });
    }

    /** Barra inferior con cantidad, total y botón «Revisar pedido». */
    function actualizarBarra() {
        const unidades = totalUnidades();
        $('barra-carrito').hidden = unidades === 0;
        document.body.classList.toggle('con-barra', unidades > 0);
        $('barra-cantidad').textContent = unidades + (unidades === 1 ? ' empanada' : ' empanadas');
        $('barra-total').textContent = formatearCLP(totalPesos());
    }

    function actualizarTodo() {
        actualizarTarjetas();
        actualizarBarra();
        if (checkoutAbierto()) {
            renderEtapa(etapaActual);
            renderPie();
        }
    }

    /* =================================================================
       8. CHECKOUT EN 4 PASOS: ABRIR, CERRAR Y AVANZAR
       ================================================================= */

    const dialogo = $('checkout');
    const dialogoNativo = typeof dialogo.showModal === 'function';
    let elementoPrevio = null;
    let scrollGuardado = 0;
    let etapaActual = 1;            // 1, 2, 3, 4 o 'enviado'
    let historialCheckout = false;  // se agregó una entrada al historial al abrir
    let mensajeActual = '';
    let ultimoClicWhatsApp = 0;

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
        poblarFormulario();
        limpiarErrores();
        bloquearScroll();
        if (dialogoNativo) {
            dialogo.showModal();
        } else {
            dialogo.setAttribute('open', '');
            dialogo.classList.add('checkout--respaldo');
        }
        // Botón «atrás» del celular: retrocede un paso en vez de salir de la página
        try {
            if (window.history && typeof window.history.pushState === 'function') {
                window.history.pushState({ tpCheckout: true }, '');
                historialCheckout = true;
            }
        } catch (e) { historialCheckout = false; }
        irAEtapa(etapaInicial());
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

    /** Limpieza al cerrar: desbloquea el scroll, ordena el historial y devuelve el foco. */
    function alCerrarCheckout() {
        desbloquearScroll();
        $('confirmar-vaciar').hidden = true;
        if (historialCheckout) {
            historialCheckout = false;
            try { window.history.back(); } catch (e) { /* sin historial disponible */ }
        }
        const destino = elementoPrevio && document.body.contains(elementoPrevio) && !elementoPrevio.closest('[hidden]')
            ? elementoPrevio
            : catalogoEl;
        if (destino && typeof destino.focus === 'function') destino.focus({ preventScroll: true });
    }

    /** Botón «atrás» del celular o del navegador con el checkout abierto. */
    function alRetrocederHistorial() {
        if (!historialCheckout || !checkoutAbierto()) return;
        if (etapaActual === 'enviado' || (typeof etapaActual === 'number' && etapaActual > 1)) {
            irAEtapa(etapaActual === 'enviado' ? 4 : etapaActual - 1);
            try { window.history.pushState({ tpCheckout: true }, ''); } catch (e) { historialCheckout = false; }
            return;
        }
        historialCheckout = false; // esa entrada del historial ya se usó
        cerrarCheckout();
    }

    /** Paso con el que se abre el checkout: retoma donde quedó el cliente. */
    function etapaInicial() {
        if (!lineasCarrito().length) return 1;
        if (estado.whatsappAbierto && estado.referencia) return 'enviado';
        const objetivo = Math.min(Math.max(Number(estado.paso) || 1, 1), 4);
        for (let n = 1; n < objetivo; n++) {
            if (validarEtapa(n, false).length) return n;
        }
        return objetivo;
    }

    /** Muestra un paso, actualiza el avance y los botones del pie. */
    function irAEtapa(etapa, opciones) {
        const op = opciones || {};
        etapaActual = etapa;
        if (typeof etapa === 'number') {
            estado.paso = etapa;
            guardar();
        }
        ['1', '2', '3', '4', 'enviado'].forEach(function (id) {
            $('etapa-' + id).hidden = String(etapa) !== id;
        });
        $('confirmar-vaciar').hidden = true;
        renderEtapa(etapa);
        renderAvance();
        renderPie();

        if (op.enfocar !== false) {
            const titulo = $('t-etapa-' + etapa);
            if (titulo) titulo.focus({ preventScroll: true });
        }
        $('checkout-cuerpo').scrollTop = 0;
        if (typeof etapa === 'number') anunciar('Paso ' + etapa + ' de 4: ' + NOMBRES_ETAPA[etapa] + '.');
    }

    function renderEtapa(etapa) {
        if (etapa === 1) renderResumen();
        else if (etapa === 2) renderRetiro();
        else if (etapa === 3) renderPagos();
        else if (etapa === 4) prepararRevision();
        else if (etapa === 'enviado') renderEnviado();
    }

    /** Indicador 1-2-3-4: pasos hechos, actual y pendientes. */
    function renderAvance() {
        const actual = etapaActual === 'enviado' ? 5 : etapaActual;
        document.querySelectorAll('#avance .avance__paso').forEach(function (li) {
            const n = Number(li.getAttribute('data-paso'));
            li.classList.toggle('avance__paso--hecho', n < actual);
            li.classList.toggle('avance__paso--actual', n === actual);
            if (n === actual) li.setAttribute('aria-current', 'step');
            else li.removeAttribute('aria-current');
            li.querySelector('.avance__num').textContent = n < actual ? '✓' : String(n);
        });
    }

    /** Botones del pie según el paso. */
    function renderPie() {
        const vacio = lineasCarrito().length === 0;
        $('checkout-pie').hidden = etapaActual === 1 && vacio;
        $('total-pie').textContent = formatearCLP(totalPesos());

        const atras = $('btn-atras');
        if (etapaActual === 1) atras.textContent = '‹ Agregar más';
        else if (etapaActual === 'enviado') atras.textContent = '‹ Revisar';
        else atras.textContent = '‹ Atrás';

        const continuar = $('btn-continuar');
        continuar.hidden = !(typeof etapaActual === 'number' && etapaActual < 4);
        continuar.textContent = etapaActual === 3 ? 'Revisar y enviar' : 'Continuar';

        const whatsapp = $('btn-enviar-whatsapp');
        whatsapp.hidden = !(etapaActual === 4 || etapaActual === 'enviado');
        whatsapp.classList.toggle('btn--destacado', etapaActual === 4);
        $('btn-enviar-texto').textContent = etapaActual === 'enviado'
            ? 'Volver a abrir WhatsApp'
            : (tiendaAbierta() ? 'Enviar pedido por WhatsApp' : 'Reservar para próximo horario');
    }

    /** «Continuar»: valida el paso actual y pasa al siguiente. */
    function avanzar() {
        if (typeof etapaActual !== 'number' || etapaActual >= 4) return;
        if (etapaActual === 1) {
            const quitados = revalidarCarrito();
            if (quitados.length) {
                actualizarTodo();
                mostrarAvisoRecuperado('Algunas empanadas ya no están disponibles y las quitamos de tu pedido: ' + quitados.join(', ') + '. Revisa tu pedido antes de continuar.');
                return;
            }
        }
        const errores = validarEtapa(etapaActual, true);
        if (errores.length) {
            enfocarError(errores[0]);
            return;
        }
        if (etapaActual === 1) mostrarAvisoRecuperado('');
        irAEtapa(etapaActual + 1);
    }

    /** «Atrás»: en el paso 1 vuelve al menú. */
    function retroceder() {
        if (etapaActual === 1) cerrarCheckout();
        else if (etapaActual === 'enviado') irAEtapa(4);
        else irAEtapa(etapaActual - 1);
    }

    /* =================================================================
       9. PASOS 1, 2 Y 3
       ================================================================= */

    /** Paso 1: resumen editable. */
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
                clase: 'cantidad__btn cantidad__btn--menos', texto: '−',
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
        $('caja-resumen').hidden = vacio;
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
            if (mismo) mismo.focus();
            else $('t-etapa-1').focus();
        }
    }

    /** Paso 2: retiro inmediato o programado (solo programado si está cerrado). */
    function renderRetiro() {
        const e = estadoTienda();
        $('campo-fecha').min = fechaISO(new Date());
        const campoHora = $('campo-hora');
        if (HORARIO.automatico) {
            campoHora.min = horaDeMinutos(HORARIO.apertura);
            campoHora.max = horaDeMinutos(HORARIO.cierre);
        } else {
            campoHora.removeAttribute('min');
            campoHora.removeAttribute('max');
        }

        if (!e.abierta) {
            estado.retiroTipo = 'programado';
            // Se sugiere la fecha de la próxima apertura
            if (!estado.retiroFecha && e.proxima) {
                const sugerida = new Date();
                sugerida.setDate(sugerida.getDate() + e.proxima.diasAdelante);
                estado.retiroFecha = fechaISO(sugerida);
                $('campo-fecha').value = estado.retiroFecha;
                guardar();
            }
            $('opciones-retiro').hidden = true;
            $('legend-retiro').textContent = 'Fecha y hora de tu reserva';
            const partes = ['Ahora estamos cerrados: indica cuándo quieres retirar tu reserva.'];
            const reapertura = textoReapertura(e);
            if (reapertura) partes.push(reapertura);
            const horario = textoSeguro(CONFIG.HORARIO_ATENCION);
            if (horario) partes.push('Horario: ' + horario + '.');
            $('nota-reserva').textContent = partes.join(' ');
            $('nota-reserva').hidden = false;
            $('campos-fecha').hidden = false;
        } else {
            $('legend-retiro').textContent = '¿Cuándo retiras?';
            $('opciones-retiro').hidden = false;
            $('nota-reserva').hidden = true;
            $('campos-fecha').hidden = estado.retiroTipo !== 'programado';
        }
    }

    /** Datos de transferencia definidos en menu.js. */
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

    /** Completos sin contar el correo, que es opcional. */
    function transferenciaCompleta() {
        const d = datosTransferencia();
        return Boolean(d.banco && d.tipoCuenta && d.numeroCuenta && d.rut && d.titular);
    }

    /**
     * Qué medios de pago se muestran y cuáles se pueden elegir para este total.
     * Solo se muestran los medios correctamente configurados.
     */
    function metodosPago(total) {
        const maxTienda = enteroPositivo(CONFIG.MONTO_MAX_PAGO_TIENDA);
        const tiendaExcedida = maxTienda > 0 && total > maxTienda;
        // Por seguridad, cualquier valor distinto de false se trata como «demo».
        const esDemo = CONFIG.DATOS_TRANSFERENCIA_ES_DEMO !== false;
        const transferenciaVisible = !esDemo && transferenciaCompleta();
        const onlineVisible = Boolean(linkPagoActivo());
        const motivoTienda = tiendaExcedida ? 'Disponible para pedidos de hasta ' + formatearCLP(maxTienda) + '.' : '';

        return {
            maxTienda: maxTienda,
            esDemo: esDemo,
            efectivo: { visible: true, ok: !tiendaExcedida, motivo: motivoTienda },
            tarjeta_local: { visible: true, ok: !tiendaExcedida, motivo: motivoTienda },
            transferencia: { visible: transferenciaVisible, ok: transferenciaVisible, motivo: '' },
            online: { visible: onlineVisible, ok: onlineVisible, motivo: '' }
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

    /** Paso 3: lista de medios de pago; solo se despliega el elegido. */
    function renderPagos() {
        const total = totalPesos();
        const disp = metodosPago(total);

        // Si el medio elegido dejó de estar disponible, se desmarca
        if (estado.pago && !(disp[estado.pago] && disp[estado.pago].ok)) {
            const eraTienda = estado.pago === 'efectivo' || estado.pago === 'tarjeta_local';
            estado.pago = '';
            guardar();
            mostrarErrorCampo('error-pago', eraTienda
                ? 'El pago al retirar no está disponible para este total. Elige otro medio de pago.'
                : 'El medio de pago que habías elegido ya no está disponible. Elige otro.');
        }

        METODOS_PAGO.forEach(function (metodo) {
            const item = document.querySelector('.metodo-item[data-metodo="' + metodo + '"]');
            const label = item.querySelector('.metodo');
            const input = item.querySelector('input');
            const elegido = estado.pago === metodo;
            item.hidden = !disp[metodo].visible;
            item.classList.toggle('metodo-item--abierto', elegido);
            input.disabled = !disp[metodo].ok;
            input.checked = elegido;
            label.classList.toggle('metodo--deshabilitado', !disp[metodo].ok);
            label.classList.toggle('metodo--activo', elegido);
            $('motivo-' + metodo).textContent = disp[metodo].motivo;
            $('panel-' + metodo).hidden = !elegido;
        });
        $('grupo-ahora').hidden = !(disp.transferencia.visible || disp.online.visible);

        // Aviso amable cuando el total supera el máximo para pagar en el local
        const aviso = $('aviso-limite-tienda');
        if (!disp.efectivo.ok) {
            const alternativas = [];
            if (disp.transferencia.ok) alternativas.push('transferencia');
            if (disp.online.ok) alternativas.push('tarjeta online');
            aviso.textContent = 'Los pedidos sobre ' + formatearCLP(disp.maxTienda) + ' no pueden pagarse al retirar. ' +
                (alternativas.length
                    ? 'Para pedidos grandes puedes usar ' + alternativas.join(' o ') + '.'
                    : 'Por ahora no hay otro medio de pago habilitado: puedes reducir la cantidad o escribirnos por WhatsApp para coordinar.');
            aviso.hidden = false;
        } else {
            aviso.hidden = true;
        }

        // Totales visibles
        $('total-etapa-3').textContent = formatearCLP(total);
        document.querySelectorAll('.js-total').forEach(function (el) { el.textContent = formatearCLP(total); });

        // Transferencia
        if (estado.pago === 'transferencia') llenarDatosBanco($('datos-transferencia'));
        renderDemoTransferencia(disp);

        // Tarjeta online (dos pasos)
        $('online-total').textContent = formatearCLP(total);
        const link = $('link-pagar');
        const urlPago = linkPagoActivo();
        if (urlPago) {
            link.href = urlPago;
            link.removeAttribute('aria-disabled');
            link.removeAttribute('tabindex');
        } else {
            link.removeAttribute('href');
            link.setAttribute('aria-disabled', 'true');
            link.setAttribute('tabindex', '-1');
        }
        $('paso2-online').classList.toggle('paso--activo', estado.pagoOnlineAbierto);

        // Efectivo
        renderVuelto(total);
    }

    /**
     * Datos de transferencia de prueba: solo informativos, nunca seleccionables,
     * con un aviso destacado. Se crean únicamente si los datos son de demostración.
     */
    function renderDemoTransferencia(disp) {
        const contenedor = $('contenedor-demo-transferencia');
        const mostrar = disp.esDemo && transferenciaCompleta();
        if (!mostrar) {
            contenedor.replaceChildren();
            return;
        }
        if (contenedor.firstChild) return;
        const dl = crear('dl');
        llenarDatosBanco(dl);
        contenedor.appendChild(crear('details', { clase: 'demo-banco' }, [
            crear('summary', { texto: 'Ver datos de transferencia (de prueba)' }),
            crear('p', { clase: 'demo-banco__aviso', texto: 'DATOS DE PRUEBA. NO REALIZAR TRANSFERENCIAS', attrs: { role: 'note' } }),
            crear('div', { clase: 'tarjeta-banco tarjeta-banco--demo' }, [dl]),
            crear('p', { clase: 'nota', texto: 'Esta opción se habilitará cuando el local publique sus datos definitivos.' })
        ]));
    }

    /** Cálculo de vuelto para pago en efectivo. */
    function renderVuelto(total) {
        const pagaCon = montoPagaCon();
        const campo = $('campo-paga-con');
        const caja = campo.closest('.input-pesos');
        $('calc-total').textContent = formatearCLP(total);
        if (!pagaCon) {
            $('calc-paga').textContent = 'Monto justo';
            $('calc-vuelto').textContent = '—';
            mostrarErrorCampo('error-paga-con', '', campo);
            caja.classList.remove('invalido');
            return;
        }
        $('calc-paga').textContent = formatearCLP(pagaCon);
        if (pagaCon < total) {
            $('calc-vuelto').textContent = '—';
            mostrarErrorCampo('error-paga-con', 'El monto debe ser igual o mayor al total (' + formatearCLP(total) + ').', campo);
            caja.classList.add('invalido');
        } else {
            $('calc-vuelto').textContent = formatearCLP(pagaCon - total);
            mostrarErrorCampo('error-paga-con', '', campo);
            caja.classList.remove('invalido');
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
       10. PASO 4, MENSAJE Y ENVÍO POR WHATSAPP
       ================================================================= */

    function requiereComprobante() {
        return estado.pago === 'transferencia' || estado.pago === 'online';
    }

    function textoRetiro() {
        const abierta = tiendaAbierta();
        if (estado.retiroTipo === 'asap' && abierta) return 'Lo antes posible';
        const fecha = construirFecha(estado.retiroFecha, estado.retiroHora);
        if (!fecha) return 'Por coordinar';
        return (abierta ? '' : 'Reserva para el ') + fechaLegible(fecha);
    }

    /** Texto del medio de pago para el mensaje de WhatsApp. */
    function textoPago(total) {
        switch (estado.pago) {
            case 'efectivo':
                if (montoPagaCon()) {
                    return 'Efectivo (paga con ' + formatearCLP(montoPagaCon()) + ', vuelto estimado ' + formatearCLP(montoPagaCon() - total) + ')';
                }
                return 'Efectivo (paga justo o sin monto especificado)';
            case 'tarjeta_local':
                return 'Tarjeta en local';
            case 'transferencia':
                return 'Transferencia (enviaré el comprobante por este chat)';
            case 'online':
                return 'Link de pago con tarjeta (enviaré el comprobante por este chat)';
            default:
                return 'Por definir';
        }
    }

    /** Texto del medio de pago para la revisión en pantalla. */
    function textoPagoLegible(total) {
        switch (estado.pago) {
            case 'efectivo':
                return montoPagaCon()
                    ? 'Efectivo al retirar · pagas con ' + formatearCLP(montoPagaCon()) + ' · vuelto estimado ' + formatearCLP(montoPagaCon() - total)
                    : 'Efectivo al retirar · monto justo';
            case 'tarjeta_local':
                return 'Tarjeta en el local, al retirar';
            case 'transferencia':
                return 'Transferencia bancaria · envías el comprobante por WhatsApp';
            case 'online':
                return 'Tarjeta online (link de pago) · envías el comprobante por WhatsApp';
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
            'Hola ' + NOMBRE_LOCAL + ', quiero hacer este pedido:',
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

    /** Prepara el mensaje y el enlace de WhatsApp con los datos actuales. */
    function actualizarMensaje() {
        if (!estado.referencia) {
            estado.referencia = generarReferencia();
            guardar();
        }
        mensajeActual = construirMensaje();
        $('mensaje-preview').textContent = mensajeActual;
        $('btn-enviar-whatsapp').href = enlaceWhatsApp(mensajeActual);
    }

    /** Paso 4: resumen final antes de abrir WhatsApp. */
    function prepararRevision() {
        actualizarMensaje();
        $('recordatorio-comprobante').hidden = !requiereComprobante();
        renderRevision();
    }

    /** Dibuja la revisión final con enlaces para editar cada parte. */
    function renderRevision() {
        const contenedor = $('revision');
        contenedor.replaceChildren();
        const total = totalPesos();

        const cabecera = function (titulo, etapa) {
            return crear('div', { clase: 'revision__cabecera' }, [
                crear('h4', { texto: titulo }),
                crear('button', {
                    clase: 'btn-enlace',
                    texto: 'Editar',
                    attrs: { type: 'button', 'data-ir-etapa': String(etapa), 'aria-label': 'Editar ' + titulo.toLowerCase() }
                })
            ]);
        };
        const fila = function (dt, dd) {
            return crear('div', {}, [crear('dt', { texto: dt }), crear('dd', { texto: dd })]);
        };

        // Empanadas
        const items = crear('ul', { clase: 'revision__items' });
        lineasCarrito().forEach(function (l) {
            items.appendChild(crear('li', {}, [
                crear('span', { texto: l.cantidad + 'x ' + l.producto.nombre }),
                crear('span', { texto: formatearCLP(l.subtotal) })
            ]));
        });
        contenedor.appendChild(crear('div', { clase: 'revision__bloque' }, [
            cabecera('Empanadas', 1),
            items,
            crear('div', { clase: 'revision__total' }, [
                crear('span', { texto: 'Total' }),
                crear('strong', { texto: formatearCLP(total) })
            ])
        ]));

        // Retiro
        const datos = crear('dl', {}, [
            fila('Retira', estado.nombre.trim()),
            fila('Cuándo', textoRetiro()),
            fila('Dónde', textoSeguro(CONFIG.DIRECCION) + ' (retiro en el local)')
        ]);
        const notas = limpiarParaMensaje(estado.notas, true);
        if (notas) datos.appendChild(fila('Notas', notas));
        contenedor.appendChild(crear('div', { clase: 'revision__bloque' }, [cabecera('Retiro', 2), datos]));

        // Pago
        contenedor.appendChild(crear('div', { clase: 'revision__bloque' }, [
            cabecera('Pago', 3),
            crear('p', { clase: 'revision__pago', texto: textoPagoLegible(total) })
        ]));
    }

    /** Vista posterior a abrir WhatsApp: lo que falta hacer. */
    function renderEnviado() {
        actualizarMensaje();
        $('codigo-envio').textContent = estado.referencia;
        $('paso-envio-comprobante').hidden = !requiereComprobante();
    }

    /**
     * Clic en el botón verde. Es un enlace real (abre WhatsApp aunque el
     * navegador bloquee ventanas emergentes). Antes de seguirlo se revalida
     * todo; si algo falla, se cancela y se lleva al cliente al paso a corregir.
     */
    function alEnviarWhatsApp(evento) {
        const enlace = evento.currentTarget;
        const ahora = Date.now();

        // Evita aperturas repetidas por varios toques seguidos
        if (ahora - ultimoClicWhatsApp < BLOQUEO_WHATSAPP_MS) {
            evento.preventDefault();
            mostrarToast('Ya abrimos WhatsApp. Revisa la otra pestaña o aplicación.');
            return;
        }

        // Revalida productos, disponibilidad y precios con el MENU actual
        const quitados = revalidarCarrito();
        if (quitados.length) {
            evento.preventDefault();
            actualizarTodo();
            mostrarAvisoRecuperado('Algunas empanadas ya no están disponibles y las quitamos de tu pedido: ' + quitados.join(', ') + '. Revisa tu pedido antes de enviarlo.');
            irAEtapa(1);
            return;
        }

        // Revalida cada paso (por ejemplo, si el local cerró mientras tanto)
        for (let n = 1; n <= 3; n++) {
            const errores = validarEtapa(n, false);
            if (errores.length) {
                evento.preventDefault();
                irAEtapa(n, { enfocar: false });
                validarEtapa(n, true);
                enfocarError(errores[0]);
                return;
            }
        }

        if (!NUMERO_WHATSAPP || NUMERO_WHATSAPP.length < 8) {
            evento.preventDefault();
            mostrarToast('El número de WhatsApp del local no está configurado. Por favor intenta más tarde.');
            return;
        }

        // Mensaje recalculado justo antes de que el navegador siga el enlace
        actualizarMensaje();
        enlace.href = enlaceWhatsApp(mensajeActual);

        ultimoClicWhatsApp = ahora;
        enlace.setAttribute('aria-disabled', 'true');
        setTimeout(function () { enlace.removeAttribute('aria-disabled'); }, BLOQUEO_WHATSAPP_MS);

        // El carrito NO se vacía: el cliente puede volver y reenviar
        estado.whatsappAbierto = true;
        guardar();

        // Se cambia de vista un instante después, sin interferir con la apertura
        setTimeout(function () {
            if (checkoutAbierto()) irAEtapa('enviado');
        }, 300);
    }

    /** «Ya envié mi pedido»: vacía el carrito a pedido del cliente. */
    function marcarComoEnviado() {
        estado.carrito = {};
        estado.pagaCon = '';
        estado.pagoOnlineAbierto = false;
        estado.paso = 1;
        reiniciarSolicitud();
        mensajeActual = '';
        guardar();
        cerrarCheckout();
        actualizarTodo();
        mostrarToast('¡Gracias! Ahora espera la confirmación de Tía Paola por WhatsApp.');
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
        if (checkoutAbierto()) cerrarCheckout();
        actualizarTodo();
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
       11. VALIDACIÓN POR PASO
       ================================================================= */

    // Mensajes de error que pertenecen a cada paso
    const ERRORES_POR_ETAPA = {
        1: ['alerta-limites'],
        2: ['error-nombre', 'error-retiro'],
        3: ['error-pago', 'error-paga-con']
    };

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
    }

    /**
     * Revalida el carrito contra MENU.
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

    /** Error del retiro, o null si está bien. */
    function errorRetiro() {
        const tipo = tiendaAbierta() ? estado.retiroTipo : 'programado';
        if (!tipo) {
            return { idError: 'error-retiro', mensaje: 'Elige cuándo retiras tu pedido.', foco: document.querySelector('input[name="retiro"]') };
        }
        if (tipo === 'programado') {
            const fecha = construirFecha(estado.retiroFecha, estado.retiroHora);
            if (!fecha) {
                const faltaFecha = !estado.retiroFecha;
                return {
                    idError: 'error-retiro',
                    mensaje: tiendaAbierta() ? 'Indica la fecha y la hora de retiro.' : 'Indica la fecha y la hora de tu reserva.',
                    campo: faltaFecha ? $('campo-fecha') : $('campo-hora'),
                    foco: faltaFecha ? $('campo-fecha') : $('campo-hora')
                };
            }
            if (fecha.getTime() <= Date.now()) {
                return { idError: 'error-retiro', mensaje: 'La fecha y hora deben ser posteriores a este momento.', campo: $('campo-fecha'), foco: $('campo-fecha') };
            }
            if (fueraDeHorario(fecha)) {
                const horario = textoSeguro(CONFIG.HORARIO_ATENCION);
                return {
                    idError: 'error-retiro',
                    mensaje: 'Ese día u hora estamos cerrados. ' + (horario ? 'Atendemos: ' + horario + '.' : 'Revisa el horario de atención.'),
                    campo: $('campo-hora'),
                    foco: $('campo-hora')
                };
            }
        }
        return null;
    }

    function primerMetodoDisponible() {
        const items = document.querySelectorAll('.metodo-item:not([hidden]) input[name="pago"]:not(:disabled)');
        return items.length ? items[0] : null;
    }

    /**
     * Valida un paso. Devuelve la lista de errores
     * ({ idError, mensaje, campo, foco }). Con mostrar=true los pinta.
     */
    function validarEtapa(n, mostrar) {
        const errores = [];
        if (n === 1) {
            if (!lineasCarrito().length) {
                errores.push({ idError: 'alerta-limites', mensaje: 'Tu carrito está vacío. Agrega al menos una empanada.', foco: null });
            }
            erroresLimites().forEach(function (m) {
                errores.push({ idError: 'alerta-limites', mensaje: m, foco: $('lista-resumen').querySelector('button') });
            });
        } else if (n === 2) {
            if (estado.nombre.trim().length < 2) {
                errores.push({ idError: 'error-nombre', mensaje: 'Escribe el nombre de quien retira.', campo: $('campo-nombre'), foco: $('campo-nombre') });
            }
            const retiro = errorRetiro();
            if (retiro) errores.push(retiro);
        } else if (n === 3) {
            const total = totalPesos();
            const disp = metodosPago(total);
            if (!estado.pago) {
                errores.push({ idError: 'error-pago', mensaje: 'Elige un medio de pago.', foco: primerMetodoDisponible() });
            } else if (!disp[estado.pago] || !disp[estado.pago].ok) {
                errores.push({ idError: 'error-pago', mensaje: 'Ese medio de pago no está disponible. Elige otro.', foco: primerMetodoDisponible() });
            } else if (estado.pago === 'efectivo') {
                const pagaCon = montoPagaCon();
                if (pagaCon && pagaCon < total) {
                    errores.push({
                        idError: 'error-paga-con',
                        mensaje: 'El monto debe ser igual o mayor al total (' + formatearCLP(total) + ').',
                        campo: $('campo-paga-con'),
                        foco: $('campo-paga-con')
                    });
                }
            }
        }
        if (mostrar) mostrarErroresEtapa(n, errores);
        return errores;
    }

    function mostrarErroresEtapa(n, errores) {
        (ERRORES_POR_ETAPA[n] || []).forEach(function (id) {
            $(id).textContent = '';
            $(id).hidden = true;
        });
        if (n === 2) ['campo-nombre', 'campo-fecha', 'campo-hora'].forEach(function (id) { $(id).removeAttribute('aria-invalid'); });
        if (n === 3) $('campo-paga-con').removeAttribute('aria-invalid');

        const textos = {};
        errores.forEach(function (err) {
            textos[err.idError] = (textos[err.idError] ? textos[err.idError] + ' ' : '') + err.mensaje;
            if (err.campo) err.campo.setAttribute('aria-invalid', 'true');
        });
        Object.keys(textos).forEach(function (id) {
            $(id).textContent = textos[id];
            $(id).hidden = false;
        });
    }

    /** Lleva el foco al primer error y lo deja a la vista. */
    function enfocarError(error) {
        const el = error && error.foco;
        if (el && typeof el.focus === 'function' && el.offsetParent !== null) {
            el.focus({ preventScroll: true });
            try { el.scrollIntoView({ block: 'center' }); } catch (e) { el.scrollIntoView(); }
            return;
        }
        const mensaje = error && $(error.idError);
        if (mensaje) {
            try { mensaje.scrollIntoView({ block: 'center' }); } catch (e) { mensaje.scrollIntoView(); }
        }
    }

    /* =================================================================
       12. PORTAPAPELES, COMPARTIR Y AVISOS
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
            mensajeActual = '';
            poblarFormulario();
            if (checkoutAbierto()) cerrarCheckout();
            actualizarTodo();
            mostrarToast('Tu pedido anterior se borró porque pasaron más de ' + HORAS_EXPIRACION + ' horas.');
        }
    }

    /* =================================================================
       13. EVENTOS E INICIO
       ================================================================= */

    function registrarEventos() {
        // Botones + / − de la carta (delegación)
        catalogoEl.addEventListener('click', function (e) {
            const boton = e.target.closest('button[data-accion]');
            if (!boton || boton.disabled) return;
            const cambio = cambiarCantidad(boton.getAttribute('data-id'), boton.getAttribute('data-accion') === 'sumar' ? 1 : -1);
            // Si el pedido cambió desde el menú, el checkout vuelve a empezar por el resumen
            if (cambio && estado.paso !== 1) {
                estado.paso = 1;
                guardar();
            }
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
            if (e.target === dialogo) { cerrarCheckout(); return; } // clic en el fondo oscuro
            if (e.target.closest('[data-cerrar-checkout]')) { cerrarCheckout(); return; }
            const editar = e.target.closest('[data-ir-etapa]');
            if (editar) irAEtapa(Number(editar.getAttribute('data-ir-etapa')));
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
        window.addEventListener('popstate', alRetrocederHistorial);

        // Navegación entre pasos
        $('form-pedido').addEventListener('submit', function (e) {
            e.preventDefault();
            avanzar();
        });
        $('btn-atras').addEventListener('click', retroceder);
        $('btn-enviar-whatsapp').addEventListener('click', alEnviarWhatsApp);

        // Paso 1: resumen editable
        $('lista-resumen').addEventListener('click', function (e) {
            const boton = e.target.closest('button[data-accion]');
            if (!boton) return;
            const id = boton.getAttribute('data-id');
            const accion = boton.getAttribute('data-accion');
            if (accion === 'sumar') cambiarCantidad(id, 1);
            else if (accion === 'restar') cambiarCantidad(id, -1);
            else if (accion === 'eliminar') quitarProducto(id);
        });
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

        // Paso 2: datos del cliente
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
            });
        });
        ['input', 'change'].forEach(function (tipo) {
            $('campo-fecha').addEventListener(tipo, function (e) {
                estado.retiroFecha = e.target.value;
                mostrarErrorCampo('error-retiro', '', e.target);
                guardar();
            });
            $('campo-hora').addEventListener(tipo, function (e) {
                estado.retiroHora = e.target.value;
                e.target.removeAttribute('aria-invalid');
                mostrarErrorCampo('error-retiro', '', $('campo-fecha'));
                guardar();
            });
        });
        $('campo-notas').addEventListener('input', function (e) {
            estado.notas = e.target.value.slice(0, 300);
            guardar();
        });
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

        // Paso 3: medios de pago
        document.querySelectorAll('input[name="pago"]').forEach(function (r) {
            r.addEventListener('change', function () {
                if (r.disabled) return;
                estado.pago = r.value;
                mostrarErrorCampo('error-pago', '');
                reiniciarSolicitud();
                guardar();
                renderPagos();
                const panel = $('panel-' + r.value);
                if (panel && panel.scrollIntoView) {
                    try { panel.scrollIntoView({ block: 'nearest' }); } catch (e) { /* sin desplazamiento */ }
                }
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

        // Paso 4 y vista posterior: copiar mensaje y «ya envié»
        document.querySelectorAll('.js-copiar-mensaje').forEach(function (b) {
            b.addEventListener('click', function () {
                if (!mensajeActual) actualizarMensaje();
                copiarConAviso(b, mensajeActual, '¡Mensaje copiado!');
            });
        });
        $('btn-ya-envie').addEventListener('click', marcarComoEnviado);

        // Borrar datos
        $('btn-borrar-datos').addEventListener('click', function (e) { confirmarConDosToques(e.currentTarget, borrarDatos); });

        // Copia manual
        $('btn-copia-cerrar').addEventListener('click', cerrarCopiaManual);

        // Al volver desde WhatsApp, el banco o el link de pago
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') {
                revisarExpiracion();
                aplicarEstadoTienda();
            }
        });
        window.addEventListener('pageshow', function (e) {
            if (e.persisted) {
                revisarExpiracion();
                aplicarEstadoTienda();
            }
        });
    }

    function iniciar() {
        // Si la página se recargó con el checkout abierto, se limpia esa marca del historial
        try {
            if (window.history.state && window.history.state.tpCheckout) window.history.replaceState(null, '');
        } catch (e) { /* sin historial */ }
        // Limpieza del antiguo modo de prueba
        try { window.localStorage.removeItem(CLAVE_STORAGE + '.prueba'); } catch (e) { /* sin acceso */ }

        aplicarConfiguracion();
        aplicarEstadoTienda();
        construirFiltros();

        const recuperacion = cargar();
        renderCatalogo();
        actualizarBarra();
        registrarEventos();

        // Abre o cierra solo según el horario (se revisa cada minuto)
        if (HORARIO.automatico) setInterval(aplicarEstadoTienda, 60 * 1000);

        // Avisos de recuperación: solo cuando hay algo que el cliente debe saber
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
        } else if (recuperacion.expirado) {
            mostrarToast('Tu pedido anterior se borró porque pasaron más de ' + HORAS_EXPIRACION + ' horas.');
        }
    }

    iniciar();
})();
