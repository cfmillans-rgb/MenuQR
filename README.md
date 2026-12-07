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
3. **Abrir o cerrar el local:** usa `TIENDA_ABIERTA: true` (abierto) o `false` (cerrado; solo se aceptan reservas con fecha y hora). Si quieres mostrar cuándo se vuelve a abrir, completa `FECHA_PROXIMA_APERTURA: "Martes 15 de diciembre, 09:00"`.
4. **Actualizar el horario:** edita `HORARIO_ATENCION`. Cuando el horario sea definitivo, quita «(por confirmar)» del texto y cambia `HORARIO_POR_CONFIRMAR` a `false`.
5. **Reemplazar los datos bancarios de prueba:** completa `DATOS_TRANSFERENCIA` con los datos reales y luego cambia `DATOS_TRANSFERENCIA_ES_DEMO` a `false`. Mientras esté en `true`, la transferencia queda bloqueada.
6. **Configurar el pago online:** pega tu enlace de monto abierto (Webpay, Mercado Pago, etc.) en `LINK_PAGO_TARJETA`. Debe empezar con `https://`; mientras siga el texto de ejemplo, el pago online aparece como «No disponible».
7. **Cambiar el tiempo de preparación:** usa `TIEMPO_PREPARACION_MIN: 20`, por ejemplo, para mostrar «20 minutos (referencial)». Con `0` se muestra «El tiempo de preparación será confirmado por WhatsApp».
8. **Cambiar los límites de cantidades:** usa `MAX_CANTIDAD_PRODUCTO` (unidades de una misma empanada), `MAX_CANTIDAD_PEDIDO` (total de empanadas) y `MONTO_MAX_PAGO_TIENDA` (monto máximo para pagar en el local). Con `0` no hay límite.
9. **Cambiar el enlace de Google Maps:** en Google Maps, toca Compartir → Copiar enlace y pégalo en `LINK_MAPS`. Si lo dejas vacío, la página busca automáticamente la `DIRECCION`.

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

## Comportamiento importante
- El pedido se hace en 4 pasos: **1 Pedido · 2 Datos · 3 Pago · 4 Revisar y enviar**. El botón verde del último paso abre WhatsApp con el mensaje ya escrito; el cliente solo toca Enviar.
- En el paso de pago solo aparecen los medios bien configurados en `menu.js`, y se despliegan únicamente los datos del medio elegido.
- En el celular, el botón «atrás» retrocede un paso dentro del pedido en vez de salir de la página.
- El pedido se guarda solo en el navegador del cliente y se borra automáticamente después de `EXPIRACION_CARRITO_HORAS` (24 h). El cliente también puede borrarlo con «Borrar mis datos».
- La página nunca muestra un pedido como confirmado ni un pago como recibido: eso solo ocurre cuando Tía Paola responde por WhatsApp.
- WhatsApp no permite adjuntar archivos desde un enlace; el cliente debe adjuntar el comprobante manualmente en el chat.
