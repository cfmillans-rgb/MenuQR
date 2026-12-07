/* =====================================================================
   menu.js — CONFIGURACIÓN DEL NEGOCIO Y CATÁLOGO
   Empanadas Tía Paola · Menú digital
   ---------------------------------------------------------------------
   ESTE ES EL ÚNICO ARCHIVO QUE NECESITAS EDITAR PARA EL DÍA A DÍA:
   precios, empanadas agotadas, local abierto o cerrado, horario,
   datos de pago, límites y tiempo de preparación.

   Reglas para editar sin romper nada:
   - Cambia solo lo que está a la DERECHA de los dos puntos ( : ).
   - Los textos van entre comillas: "así".
   - Los números van SIN comillas, SIN puntos y SIN signo peso: 2700
   - true = sí / false = no (sin comillas).
   - No borres las comas al final de cada línea.
   - Guarda el archivo y vuelve a publicarlo para ver los cambios.

   Importante: todo lo que está en este archivo es público.
   Cualquier persona puede verlo desde el navegador. Nunca escribas
   aquí contraseñas, claves ni datos privados.
   ===================================================================== */

const CONFIG = {
    // ---------------------------------------------------------------
    // ESTADO DEL NEGOCIO
    // true  = abierto: se reciben pedidos normales.
    // false = cerrado: se muestra un aviso y solo se reciben reservas
    //         con fecha y hora para el próximo horario.
    // ---------------------------------------------------------------
    TIENDA_ABIERTA: true,

    // Horario informativo, todavía por confirmar.
    // La página NO abre ni cierra sola según la hora: el estado se
    // controla solo con TIENDA_ABIERTA.
    HORARIO_ATENCION: "Martes a domingo, 09:00 a 21:00 (por confirmar)",

    // true = muestra la etiqueta «Horario por confirmar».
    // Cuando el horario sea definitivo, cámbialo a false y quita
    // "(por confirmar)" del texto de HORARIO_ATENCION.
    HORARIO_POR_CONFIRMAR: true,

    // Mensaje que se muestra cuando TIENDA_ABIERTA es false.
    MENSAJE_CIERRE: "Actualmente estamos cerrados. Puedes dejar tu reserva para el próximo horario de atención.",

    // Texto libre y orientativo. Ejemplo: "Martes 15 de diciembre, 09:00".
    // Déjalo vacío ("") si no quieres mostrarlo.
    FECHA_PROXIMA_APERTURA: "",

    // ---------------------------------------------------------------
    // IDENTIFICACIÓN
    // ---------------------------------------------------------------
    NOMBRE_LOCAL: "Empanadas Tía Paola",

    // Número de WhatsApp con código de país, solo dígitos (sin + ni espacios).
    WHATSAPP_NUMERO: "56983678078",

    DIRECCION: "Lautaro 1750 esquina Tarapacá, Barrancas",

    // Enlace de Google Maps (opcional). Debe empezar con https://
    // Si lo dejas vacío, la página busca automáticamente la DIRECCION.
    LINK_MAPS: "",

    // ---------------------------------------------------------------
    // PAGO ONLINE CON TARJETA
    // Pega aquí tu enlace de pago de monto abierto (Webpay, Mercado Pago, etc.).
    // Mientras siga el texto de ejemplo, el pago online queda desactivado.
    // Solo se aceptan enlaces que empiecen con https://
    // ---------------------------------------------------------------
    LINK_PAGO_TARJETA: "https://TU-LINK-DE-PAGO-AQUI.cl",

    // ---------------------------------------------------------------
    // DATOS DE TRANSFERENCIA
    // Datos ficticios para demostración.
    // NO UTILIZAR PARA TRANSFERENCIAS REALES.
    // ---------------------------------------------------------------
    DATOS_TRANSFERENCIA: {
        banco: "Banco de Ejemplo (DEMO)",
        tipoCuenta: "Cuenta Corriente (DEMO)",
        numeroCuenta: "000000000000",
        rut: "11.111.111-1",
        titular: "Titular de Demostración",
        correo: "demo@ejemplo.cl"
    },

    // true  = los datos de arriba son de prueba: la transferencia
    //         queda bloqueada para pedidos reales.
    // false = los datos son reales y la transferencia se habilita.
    //         Cámbialo a false SOLO después de poner los datos reales.
    DATOS_TRANSFERENCIA_ES_DEMO: true,

    // ---------------------------------------------------------------
    // LÍMITES COMERCIALES (0 = sin límite)
    // ---------------------------------------------------------------
    // Monto máximo para pagar en el local. Ejemplo: 15000
    MONTO_MAX_PAGO_TIENDA: 0,
    // Máximo de unidades de una misma empanada por pedido.
    MAX_CANTIDAD_PRODUCTO: 0,
    // Máximo total de empanadas por pedido.
    MAX_CANTIDAD_PEDIDO: 0,

    // ---------------------------------------------------------------
    // TIEMPO DE PREPARACIÓN (en minutos, solo referencial)
    // 0 = «El tiempo de preparación será confirmado por WhatsApp».
    // ---------------------------------------------------------------
    TIEMPO_PREPARACION_MIN: 0,

    // ---------------------------------------------------------------
    // PERSISTENCIA
    // Horas que el pedido queda guardado en el celular del cliente.
    // ---------------------------------------------------------------
    EXPIRACION_CARRITO_HORAS: 24,

    // ---------------------------------------------------------------
    // MENSAJES
    // ---------------------------------------------------------------
    MENSAJE_PEDIDO: "Tu pedido está sujeto a confirmación del local.",

    // ---------------------------------------------------------------
    // MODO DE PRUEBA
    // Permite probar la transferencia y el pago online con datos
    // ficticios SIN mostrárselos a los clientes reales.
    // Solo se activa abriendo el menú con ?prueba=1 al final, por ejemplo:
    //   https://cfmillans-rgb.github.io/MenuQR/?prueba=1
    // En ese modo se muestra un aviso rojo, el mensaje de WhatsApp sale
    // marcado como [PRUEBA] y el carrito se guarda aparte.
    // Cuando termines de probar, cambia ACTIVO a false.
    // ---------------------------------------------------------------
    MODO_PRUEBA: {
        ACTIVO: true,
        // Enlace de pago ficticio (example.com es un dominio reservado
        // para ejemplos: no cobra nada).
        LINK_PAGO_PRUEBA: "https://example.com/pago-de-prueba"
    }
};

/* =====================================================================
   CATÁLOGO DE PRODUCTOS
   ---------------------------------------------------------------------
   Cada empanada tiene:
   - id:          número único. No lo cambies ni lo repitas.
   - nombre:      como aparece en el menú.
   - precio:      en pesos, sin puntos. Ejemplo: 2700
   - categoria:   "Clásicas", "Pollo", "Carne" o "Mar".
   - preparacion: "Al horno" o "Frita".
   - disponible:  true = se puede pedir / false = aparece «Agotada».

   Para marcar una empanada como agotada, cambia su disponible a false.
   Para volver a habilitarla, cámbialo de nuevo a true.
   ===================================================================== */

const MENU = [
    // ----- Clásicas -----
    { id: 1,  nombre: "Empanada de Pino al Horno", precio: 2700, categoria: "Clásicas", preparacion: "Al horno", disponible: true },
    { id: 2,  nombre: "Pino Frita",                precio: 2700, categoria: "Clásicas", preparacion: "Frita",    disponible: true },
    { id: 3,  nombre: "Queso Sólo",                precio: 2300, categoria: "Clásicas", preparacion: "Frita",    disponible: true },
    { id: 4,  nombre: "Napolitana",                precio: 2700, categoria: "Clásicas", preparacion: "Frita",    disponible: true },
    { id: 5,  nombre: "Napolitana Salame",         precio: 2700, categoria: "Clásicas", preparacion: "Frita",    disponible: true },

    // ----- Pollo -----
    { id: 6,  nombre: "Pollo Queso",               precio: 2700, categoria: "Pollo",    preparacion: "Frita",    disponible: true },
    { id: 7,  nombre: "Pollo Choclo Queso",        precio: 2800, categoria: "Pollo",    preparacion: "Frita",    disponible: true },
    { id: 8,  nombre: "Pollo Champiñón Queso",     precio: 2900, categoria: "Pollo",    preparacion: "Frita",    disponible: true },
    { id: 9,  nombre: "Pollo Salame",              precio: 2700, categoria: "Pollo",    preparacion: "Frita",    disponible: true },
    { id: 10, nombre: "Napolitana Pollo Queso",    precio: 3000, categoria: "Pollo",    preparacion: "Frita",    disponible: true },
    { id: 11, nombre: "Napolitana Salame Pollo",   precio: 3000, categoria: "Pollo",    preparacion: "Frita",    disponible: true },

    // ----- Carne -----
    { id: 12, nombre: "Mechada Queso",             precio: 2700, categoria: "Carne",    preparacion: "Frita",    disponible: true },
    { id: 13, nombre: "Churrasco Queso",           precio: 2700, categoria: "Carne",    preparacion: "Frita",    disponible: true },
    { id: 14, nombre: "Churrasco Champiñón Queso", precio: 2900, categoria: "Carne",    preparacion: "Frita",    disponible: true },

    // ----- Mar -----
    { id: 15, nombre: "Camarón Queso",             precio: 2700, categoria: "Mar",      preparacion: "Frita",    disponible: true },
    { id: 16, nombre: "Empanada Mar y Tierra",     precio: 3000, categoria: "Mar",      preparacion: "Frita",    disponible: true }
];
