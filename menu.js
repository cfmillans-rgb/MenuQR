/* =====================================================================
   menu.js — CONFIGURACIÓN DEL NEGOCIO Y CATÁLOGO
   Empanadas Tía Paola · Menú digital
   ---------------------------------------------------------------------
   ESTE ES EL ÚNICO ARCHIVO QUE NECESITAS EDITAR PARA EL DÍA A DÍA:
   precios, empanadas agotadas, horario, datos de pago, fotos,
   límites y tiempo de preparación.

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
    // ESTADO DEL NEGOCIO Y HORARIO
    // ---------------------------------------------------------------
    // true  = se atiende según el horario de abajo.
    // false = cerrado aunque sea horario de atención (por ejemplo,
    //         vacaciones o un imprevisto): solo se reciben reservas.
    TIENDA_ABIERTA: true,

    // Texto del horario que ven los clientes.
    HORARIO_ATENCION: "Martes a domingo, 09:00 a 21:00",

    // true = muestra la etiqueta «Horario por confirmar».
    HORARIO_POR_CONFIRMAR: false,

    // Apertura y cierre automáticos según la hora de Chile.
    // Fuera de horario, la página recibe solo reservas con fecha y hora.
    // false = el estado depende solo de TIENDA_ABIERTA.
    HORARIO_AUTOMATICO: true,
    DIAS_ATENCION: ["martes", "miércoles", "jueves", "viernes", "sábado", "domingo"],
    HORA_APERTURA: "09:00",
    HORA_CIERRE: "21:00",

    // Mensaje que se muestra cuando el local está cerrado.
    MENSAJE_CIERRE: "Actualmente estamos cerrados. Puedes dejar tu reserva para el próximo horario de atención.",

    // Texto libre para avisar una reapertura especial.
    // Ejemplo: "Martes 15 de diciembre, 09:00". Déjalo vacío ("") para
    // que la página calcule sola la próxima apertura según el horario.
    FECHA_PROXIMA_APERTURA: "",

    // ---------------------------------------------------------------
    // IDENTIFICACIÓN
    // ---------------------------------------------------------------
    NOMBRE_LOCAL: "Empanadas Tía Paola",

    // Número de WhatsApp con código de país, solo dígitos (sin + ni espacios).
    WHATSAPP_NUMERO: "56983678078",

    DIRECCION: "Lautaro 1750 esquina Tarapacá, Barrancas",

    // Enlace de Google Maps (debe empezar con https://).
    // Si lo dejas vacío, la página busca automáticamente la DIRECCION.
    LINK_MAPS: "https://maps.app.goo.gl/qKPG9wKYR1xU4hRw6",

    // ---------------------------------------------------------------
    // FOTOS Y PRESENTACIÓN (opcionales)
    // Sube las fotos a la carpeta «fotos» del repositorio y escribe su
    // nombre, por ejemplo: "fotos/portada.jpg". Usa solo fotos reales
    // de las empanadas de Tía Paola. Si queda vacío (""), no se muestra.
    // ---------------------------------------------------------------
    FOTO_PORTADA: "",

    // Presentación breve, escrita por Tía Paola. Si TEXTO queda vacío,
    // la sección no aparece. Para separar párrafos, escribe \n\n entre ellos.
    PRESENTACION: {
        TITULO: "Sobre Tía Paola",
        TEXTO: "",
        FOTO: ""
    },

    // ---------------------------------------------------------------
    // PAGO ONLINE CON TARJETA
    // Enlace de pago de monto abierto (Webpay, Mercado Pago, etc.).
    // Solo se aceptan enlaces que empiecen con https://
    // Si lo dejas vacío (""), esta opción no aparece.
    // ---------------------------------------------------------------
    LINK_PAGO_TARJETA: "https://link.mercadopago.cl/digitalizalab",

    // ---------------------------------------------------------------
    // DATOS DE TRANSFERENCIA
    // El correo es opcional: si queda vacío ("") no se muestra.
    // ---------------------------------------------------------------
    DATOS_TRANSFERENCIA: {
        banco: "Banco Santander",
        tipoCuenta: "Cuenta Corriente",
        numeroCuenta: "78640618",
        rut: "12.603.856-9",
        titular: "Alejandra Wolleter Salas",
        correo: ""
    },

    // true  = los datos de arriba son de prueba: la transferencia
    //         queda bloqueada para pedidos reales.
    // false = los datos son reales y la transferencia está habilitada.
    DATOS_TRANSFERENCIA_ES_DEMO: false,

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
    MENSAJE_PEDIDO: "Tu pedido está sujeto a confirmación del local."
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
   - descripcion: opcional. Una frase corta escrita por Tía Paola.
                  No inventes ingredientes. Vacío ("") = no se muestra.
   - foto:        opcional. Ejemplo: "fotos/pino.jpg". Vacío ("") = se
                  muestra el ícono de empanada.

   Para marcar una empanada como agotada, cambia su disponible a false.
   Para volver a habilitarla, cámbialo de nuevo a true.
   ===================================================================== */

const MENU = [
    // ----- Clásicas -----
    { id: 1,  nombre: "Empanada de Pino al Horno", precio: 2700, categoria: "Clásicas", preparacion: "Al horno", disponible: true,
      descripcion: "", foto: "" },
    { id: 2,  nombre: "Pino Frita",                precio: 2700, categoria: "Clásicas", preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 3,  nombre: "Queso Sólo",                precio: 2300, categoria: "Clásicas", preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 4,  nombre: "Napolitana",                precio: 2700, categoria: "Clásicas", preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 5,  nombre: "Napolitana Salame",         precio: 2700, categoria: "Clásicas", preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },

    // ----- Pollo -----
    { id: 6,  nombre: "Pollo Queso",               precio: 2700, categoria: "Pollo",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 7,  nombre: "Pollo Choclo Queso",        precio: 2800, categoria: "Pollo",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 8,  nombre: "Pollo Champiñón Queso",     precio: 2900, categoria: "Pollo",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 9,  nombre: "Pollo Salame",              precio: 2700, categoria: "Pollo",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 10, nombre: "Napolitana Pollo Queso",    precio: 3000, categoria: "Pollo",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 11, nombre: "Napolitana Salame Pollo",   precio: 3000, categoria: "Pollo",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },

    // ----- Carne -----
    { id: 12, nombre: "Mechada Queso",             precio: 2700, categoria: "Carne",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 13, nombre: "Churrasco Queso",           precio: 2700, categoria: "Carne",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 14, nombre: "Churrasco Champiñón Queso", precio: 2900, categoria: "Carne",    preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },

    // ----- Mar -----
    { id: 15, nombre: "Camarón Queso",             precio: 2700, categoria: "Mar",      preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" },
    { id: 16, nombre: "Empanada Mar y Tierra",     precio: 3000, categoria: "Mar",      preparacion: "Frita",    disponible: true,
      descripcion: "", foto: "" }
];
