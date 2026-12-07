# Empanadas Tía Paola · Menú digital

Menú digital mobile-first con carrito, checkout y envío de pedidos por WhatsApp.
Es 100 % estático: no tiene backend ni base de datos y no necesita instalaciones.

## Archivos

| Archivo | Qué hace | ¿Se edita en el día a día? |
|---|---|---|
| `index.html` | Estructura de la página, textos fijos, SEO y vista previa para redes. | Solo al publicar (imagen de vista previa). |
| `styles.css` | Colores, tipografías y diseño responsive. | No. |
| `menu.js` | **Configuración del negocio y catálogo.** | **Sí, es el único.** |
| `app.js` | Carrito, filtros, checkout, pagos, guardado local y WhatsApp. | No. |

> Todo lo que está en `menu.js` es público: cualquier persona puede verlo desde el navegador. Nunca escribas ahí contraseñas ni datos privados. La página **no** protege frente a alguien que modifique precios en su propio navegador; por eso el local siempre verifica el pedido y el pago por WhatsApp.

## Cómo hacer los cambios habituales (todo en `menu.js`)

Las reglas para editar son las mismas en todos los casos: los textos van entre comillas, los números van sin comillas ni puntos (`2700`) y las comas del final de cada línea se mantienen.

1. **Cambiar un precio:** busca la empanada en `MENU` y cambia `precio: 2700` por el valor nuevo.
2. **Marcar una empanada como agotada:** cambia `disponible: true` por `disponible: false`. Para volver a habilitarla, ponla otra vez en `true`.
3. **Abrir o cerrar el local:** con `HORARIO_AUTOMATICO: true`, la página abre y cierra sola según la hora de Chile (martes a domingo, 09:00 a 21:00). Fuera de ese horario solo acepta reservas con fecha y hora, y avisa cuándo vuelve a abrir. Para cerrar por vacaciones o un imprevisto, usa `TIENDA_ABIERTA: false`; si quieres anunciar una reapertura especial, completa `FECHA_PROXIMA_APERTURA: "Martes 15 de diciembre, 09:00"`.
4. **Actualizar el horario:** cambia `DIAS_ATENCION` (por ejemplo `["martes", "miércoles"]`), `HORA_APERTURA` y `HORA_CIERRE` (formato `"09:00"`), y el texto que ven los clientes en `HORARIO_ATENCION`. Las reservas solo se aceptan dentro de ese horario.
5. **Datos de transferencia:** están en `DATOS_TRANSFERENCIA`. Si algún día pones datos de prueba, cambia `DATOS_TRANSFERENCIA_ES_DEMO` a `true` y la transferencia queda bloqueada.
6. **Configurar el pago online:** pega tu enlace de monto abierto (Webpay, Mercado Pago, etc.) en `LINK_PAGO_TARJETA`. Debe empezar con `https://`. Si lo dejas vacío, la opción no aparece.
7. **Cambiar el tiempo de preparación:** usa `TIEMPO_PREPARACION_MIN: 20`, por ejemplo, para mostrar «20 minutos (referencial)». Con `0` se muestra «El tiempo de preparación será confirmado por WhatsApp».
8. **Cambiar los límites de cantidades:** usa `MAX_CANTIDAD_PRODUCTO` (unidades de una misma empanada), `MAX_CANTIDAD_PEDIDO` (total de empanadas) y `MONTO_MAX_PAGO_TIENDA` (monto máximo para pagar en el local). Con `0` no hay límite.
9. **Cambiar el enlace de Google Maps:** en Google Maps, toca Compartir → Copiar enlace y pégalo en `LINK_MAPS`. Si lo dejas vacío, la página busca automáticamente la `DIRECCION`.
10. **Agregar fotos:** crea la carpeta `fotos` en el repositorio y sube fotos reales de las empanadas de Tía Paola (JPG o WebP, idealmente de menos de 300 KB cada una). Luego escribe la ruta en `menu.js`: `FOTO_PORTADA: "fotos/portada.jpg"` para la foto principal, o `foto: "fotos/pino.jpg"` en cada empanada. Mientras una empanada no tenga foto, se muestra el ícono. No uses fotos de internet ni de otros negocios.
11. **Descripciones:** cada empanada tiene `descripcion: ""`. Escribe una frase corta solo si la redacta Tía Paola; no inventes ingredientes.
12. **Presentación «Sobre Tía Paola»:** completa `PRESENTACION.TEXTO` con dos o tres frases escritas por ella (y, si quieres, `PRESENTACION.FOTO`). Mientras el texto esté vacío, la sección no aparece.

Después de guardar, sube el archivo al repositorio. GitHub Pages actualiza la página en uno o dos minutos; si el celular sigue mostrando la versión anterior, recarga la página.

## Publicación

### GitHub Pages (opción actual)
1. Sube los cuatro archivos a la raíz de la rama `main`.
2. En el repositorio, entra a **Settings → Pages**, elige **Deploy from a branch**, rama `main` y carpeta `/ (root)`, y guarda.
3. La dirección queda como `https://USUARIO.github.io/REPOSITORIO/`. GitHub Pages sirve HTTPS automáticamente; activa **Enforce HTTPS** si aparece la opción.

### Netlify
Arrastra la carpeta con los cuatro archivos a <https://app.netlify.com/drop>. Netlify entrega HTTPS automáticamente.

### Hosting tradicional
Sube los cuatro archivos a la carpeta pública (`public_html` o similar) por FTP o con el administrador de archivos, y activa el certificado SSL gratuito (Let's Encrypt) en el panel del hosting.

### Imagen de vista previa para redes sociales
1. Crea una imagen de 1200 × 630 px con la marca (por ejemplo `og-tia-paola.jpg`) y súbela al repositorio.
2. En `index.html`, quita el comentario del bloque «ESPACIO PARA CONFIGURAR AL PUBLICAR» y reemplaza las direcciones por la URL real de la imagen y del menú.
3. Para que WhatsApp y Facebook actualicen la vista previa, revisa la URL en <https://developers.facebook.com/tools/debug/>.

### Revisar desde el celular
Abre la URL publicada en Chrome (Android) y en Safari (iPhone) y prueba un pedido completo: agrega empanadas, recarga la página (el carrito debe seguir ahí), llena el checkout y abre WhatsApp. Al volver, el pedido debe seguir guardado.

### Código QR
Genera el QR **solo con la URL definitiva** (la de GitHub Pages o el dominio propio), nunca con una dirección local o temporal. Antes de imprimirlo, escanéalo con dos celulares distintos.

## Identidad visual
La página toma su identidad del volante del local: burdeo, dorado y crema; «EMPANADAS» en **Bevan**, «Tía Paola» en **Lobster Two**, el menú en **Roboto Condensed** (con puntos guía entre nombre y precio, como en el volante) y el texto en **Source Sans 3**. Si el diseñador del volante entrega el archivo original del logo, se puede reemplazar el nombre escrito por el logo real.

## Comportamiento importante
- El pedido se hace en 4 pasos: **1 Pedido · 2 Datos · 3 Pago · 4 Revisar y enviar**. El botón verde del último paso abre WhatsApp con el mensaje ya escrito; el cliente solo toca Enviar.
- En el paso de pago solo aparecen los medios bien configurados en `menu.js`, y se despliegan únicamente los datos del medio elegido.
- En el celular, el botón «atrás» retrocede un paso dentro del pedido en vez de salir de la página.
- El pedido se guarda solo en el navegador del cliente y se borra automáticamente después de `EXPIRACION_CARRITO_HORAS` (24 h). El cliente también puede borrarlo con «Borrar mis datos».
- La página nunca muestra un pedido como confirmado ni un pago como recibido: eso solo ocurre cuando Tía Paola responde por WhatsApp.
- WhatsApp no permite adjuntar archivos desde un enlace; el cliente debe adjuntar el comprobante manualmente en el chat.
