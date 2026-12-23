# Rosario Market · Operación ante saturación

Los filtros son locales a cada proceso. Cada arranque o réplica dispone de un cupo independiente. No reemplazan la mitigación del proveedor. La API y el chat aceptan tráfico directo y necesitan protección independiente.

- Web en Vercel. Máximo inicial de 240 navegaciones por IP y reposición de 8 por segundo. Se excluyen imágenes y recursos estáticos habituales.
- API en Vercel y Render. Por IP, ráfaga inicial y reposición por minuto de 360/720 general, 100/180 escrituras, 30/24 autenticación, 80/120 búsqueda y salud, 24/30 multipart. Verificar el encabezado de IP del último proxy confiable antes de cambiar la topología. El límite declarado de 32 MiB no reemplaza los límites de streaming del parser.
- Chat. Handshakes 90/120, eventos por usuario 100/600, consultas de sala y sincronización 50/120. Paquete máximo de 64 KiB.
- Android 4.0.3. Ante 429 o 503 de la página principal se pausan nuevas navegaciones por notificación entre 1 y 120 segundos. No se reenvían operaciones automáticamente.

## Durante un incidente

1. Revisar por dominio tráfico aceptado, rutas, 429, 5xx, latencia, costos, conexiones MongoDB y desconexiones del chat. Evitar guardar tokens o datos personales.
2. Comparar contra la hora habitual. Si el volumen se distribuye entre IP, aplicar reglas temporales en el firewall del proveedor por ruta y método. Empezar en observación cuando sea posible. Evitar desafíos interactivos para API, WebView y WebSocket. No bloquear por agente de usuario.
3. Si una red compartida recibe 429 con tráfico normal, revisar IP del proxy y ajustar el cupo afectado. Retirar reglas temporales al estabilizarse.
4. En pruebas verificar inicio, búsqueda, registro, imágenes, chat y notificaciones con dos cuentas. Ejecutar node --test test/trafficGuard.test.js en ambos servidores. Sin pruebas de volumen en producción.
5. Ante regresión revertir el commit del componente afectado y verificar el despliegue. Para Android distribuir una compilación corregida con código superior.

Pendiente para defensa distribuida adicional: evaluar reglas por dominio y contadores compartidos según tráfico real, presupuesto y plan. Nunca incorporar claves de proveedor al cliente.
