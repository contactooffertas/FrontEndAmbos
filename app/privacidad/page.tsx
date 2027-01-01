import Image from "next/image";
import Link from "next/link";

export const metadata = { title: "Política de privacidad" };

export default function Page() {
  return (
    <main style={{overflowWrap:"anywhere",maxWidth:760,margin:"clamp(8px,3vw,32px) auto",padding:"clamp(16px,4vw,30px)",lineHeight:1.7,color:"#123a5a",background:"white",borderRadius:16}}>
      <Link href="/" aria-label="Rosario Market, volver al inicio" style={{display:"inline-flex",alignItems:"center",gap:12,color:"#142338",textDecoration:"none",marginBottom:20}}>
        <Image src="/assets/navbarbolsa.png" width={56} height={56} alt="" priority unoptimized style={{objectFit:"contain"}} />
        <span><strong style={{display:"block",font:"bold 23px Georgia,serif"}}>Rosario <span style={{color:"#c64d05"}}>Market</span></strong>
          <span style={{fontSize:14}}>← Volver al inicio</span>
        </span>
      </Link>
      <h1 style={{fontSize:"clamp(26px,5vw,32px)",lineHeight:1.2,marginBottom:10,fontWeight:800}}>Política de privacidad de Rosario Market</h1>
      <p>Última actualización: 26 de diciembre de 2026</p>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Responsable de los datos</h2>
        <p style={{marginTop:8}}>Rosario Market es responsable del tratamiento de los datos de su sitio web y su aplicación para Android. Para consultar qué información tenemos sobre vos, pedir una corrección o solicitar la eliminación de tus datos, escribinos a <a style={{textDecoration:"underline"}} href="mailto:contacto.offertas@gmail.com">contacto.offertas@gmail.com</a>.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Cuenta y perfil comercial</h2>
        <p style={{marginTop:8}}>Al registrarte usamos tu nombre, correo electrónico, contraseña y tipo de cuenta para identificarte, verificar el acceso y recuperar la cuenta. Si agregás una foto, teléfono o dirección, los usamos para las funciones que elijas. En los perfiles comerciales y publicaciones se muestran el nombre, la zona o dirección, los medios de contacto habilitados, las imágenes, descripciones, precios y ofertas que publiques. Si pedís verificar un perfil, usamos los datos y documentos que aportes para revisarlo.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Ubicación y avisos cercanos</h2>
        <p style={{marginTop:8}}>Si das permiso, usamos la ubicación aproximada o precisa de tu dispositivo para mostrar negocios y ofertas cercanas. Podemos guardar las últimas coordenadas y la fecha de actualización asociadas a tu cuenta. En Android, los avisos de cercanía usan un radio aproximado de 300 metros. En la versión con activación desde Perfil → Configuración, podés habilitarlos o desactivarlos para hasta 90 negocios que seguís con ubicación disponible. Android detecta la entrada en la zona y Rosario Market consulta la lista de negocios seguidos para confirmar la suscripción antes de avisarte. La detección puede demorarse. Si habilitás el acceso permanente para recibir avisos de cercanía, Rosario Market puede recopilar y usar tu ubicación en segundo plano, incluso cuando la app está cerrada o no la estás usando.</p>
        <p style={{marginTop:8}}>Podés cambiar los permisos de ubicación y notificaciones en los ajustes de Android o del navegador. Si los desactivás, podés seguir explorando el catálogo, pero algunas funciones de cercanía dejan de estar disponibles. Para enviar avisos usamos identificadores de suscripción y, en Android, Firebase Cloud Messaging.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Videos de comercios</h2>
        <p>El video, su audio, el título y la tienda son públicos y se pueden compartir por enlace. Al publicar, los archivos compatibles se envían al servidor para adaptar el formato y conservar los primeros 90 segundos; los archivos más pesados o incompatibles se comprimen primero en el dispositivo. Durante la subida guardamos partes temporales que se eliminan al completar la publicación o vencen a los 15 minutos. Usamos Cloudinary para procesar y guardar el archivo. La visualización es gratuita. Registramos en tu cuenta los «Me gusta», favoritos y tiendas ocultas hasta que reviertas la acción o elimines tu cuenta. El total de «Me gusta» es público.</p>
        <p>Guardamos la denuncia y el motivo para moderar el contenido. El video queda oculto durante la revisión. El comercio puede eliminar sus publicaciones. Al eliminar la cuenta también se retiran los videos propios y las preferencias asociadas.</p>
        <h2 style={{fontSize:21,fontWeight:700,marginTop:24}}>Pedidos y chat interno</h2>
        <p style={{marginTop:8}}>Para gestionar una operación registramos los artículos, cantidades, importes, fecha, estado y datos de contacto necesarios. El comercio recibe los datos del pedido y del comprador necesarios para atenderlo. Guardamos los mensajes del chat y sus datos de envío y lectura para que los participantes puedan consultar la conversación.</p>
        <p style={{marginTop:8}}>No solicitamos ni recopilamos datos sensibles de salud ni credenciales financieras como claves bancarias, números completos de tarjeta o códigos de seguridad. No los incluyas en mensajes ni publicaciones. Si elegís un pago externo, podemos registrar el medio, importe, referencia y estado del pago. Al vincular un comercio con Mercado Pago, guardamos los permisos de conexión necesarios para gestionar ese cobro.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 id="cadeteria" style={{fontSize:21,fontWeight:700,scrollMarginTop:110}}>Cadetería y datos de identidad</h2>
        <p>Para inscribirte solicitamos nombre, contacto, DNI, datos de vehículo y patente (moto), fotografías personales y del vehículo, y comprobantes de identidad y documentación aplicable. Solo se usan para revisión, prevención de fraude y habilitación de la actividad; los datos completos de identidad y comprobantes se almacenan cifrados y los revisa la administración oficial. Los comprobantes vencen a los 90 días. Los identificadores técnicos de DNI y patente se guardan como huellas con clave para detectar duplicados y bloqueos, no como números públicos. Podés solicitar acceso, rectificación, supresión o revisión de una decisión mediante el canal oficial; las huellas de identidades bloqueadas pueden conservarse de forma restringida para prevenir reingresos fraudulentos, sujetas a revisión y a las obligaciones legales aplicables.</p>
        <p>Con autorización explícita se muestra a usuarios autenticados el nombre de perfil, foto, identificación Rosario Market, vehículo y reputación. Solo se comparte patente y teléfono con las partes de una entrega asignada; no se publica el DNI. La disponibilidad exige autorización de geolocalización y se actualiza mientras el panel está activo, con una vigencia breve. Los usuarios ven cantidad y perfiles disponibles cercanos, no coordenadas exactas de cadetes. Antes de la asignación se informa zona y distancia aproximada de entrega; la dirección exacta y el seguimiento quedan restringidos a las partes autorizadas del envío. Con autorización del cadete, durante el viaje se comparte su posición GPS actual, precisión y hora de actualización; no se guarda un historial de desplazamientos. Para dibujar la ruta por calles se consultan las coordenadas necesarias a proveedores cartográficos (OSRM/OpenStreetMap o el proveedor configurado), sin enviar nombres ni identificadores de la entrega. El proveedor externo puede registrar las solicitudes según sus políticas. La posición anterior se reemplaza y las coordenadas del viaje se eliminan al acreditar la entrega o cancelar. Las partes pueden ver la foto de constancia durante 30 días y calificarse tras la confirmación de la entrega. Las notificaciones pueden mostrar zona y monto, no DNI, patente ni domicilio exacto. No se procesan pagos del viaje ni datos de tarjetas en Cadetería.</p><p>Podés pausar tu perfil y dejar de recibir nuevos viajes, editar tu presentación y contacto, o eliminar el perfil de Cadetería sin dar de baja tu cuenta general. Si hay una entrega activa o un reporte grave pendiente, se requiere resolverlo con administración antes de la baja operativa. Una baja definitiva por bloqueo conserva exclusivamente el identificador de cadete, las huellas técnicas de DNI y patente y el registro restringido de la decisión, para evitar reinscripciones fraudulentas. Las fotos y documentos operativos se retiran; podés solicitar revisión o ejercer tus derechos mediante el contacto oficial. Las estrellas se calculan a partir de entregas confirmadas, sin publicar los datos de los autores.</p>
        <h2 style={{fontSize:21,fontWeight:700}}>Inscripciones de hospedaje</h2>
        <p>Para ofrecer hospedaje (cualquier tipo de cuenta), solicitamos el domicilio exacto del establecimiento y tres fotografías actuales de vistas diferentes. Solo se publican tras revisión; las fotos se ajustan y se eliminan metadatos de ubicación. No incluyas personas ni datos privados. Las fotografías aprobadas se conservan durante la vigencia de la revisión. Solicitamos datos del establecimiento y comprobantes limitados de domicilio, autorización y seguridad. Se conservan cifrados, con acceso restringido a la administración oficial, y vencen a los 90 días; los comprobantes sustituidos y los asociados a cuentas eliminadas se eliminan. Conservamos el resultado, fecha y referencias de la revisión de la ficha mientras exista. No adjuntes documentación de menores, DNI completo, datos bancarios ni datos de terceros ajenos.</p>
        <p>Al solicitar una vacante, compartimos con la cuenta responsable del alojamiento tu nombre de cuenta, motivo de interés y mes previsto de ingreso para coordinar contacto directo. No pedimos datos de estudiantes menores. La solicitud vence a los 180 días y puede retirarse o eliminarse al dar de baja la cuenta. Las reseñas y puntuaciones se muestran tras moderación, sin publicar el nombre del autor. Los mensajes enviados por chat siguen las reglas generales del chat.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Cookies y datos de uso</h2>
        <p style={{marginTop:8}}>Usamos almacenamiento local para mantener la sesión, recordar preferencias y retomar acciones. El navegador también puede enviar cookies. Consultá <Link style={{textDecoration:"underline"}} href="/cookies">cómo administrar los datos del sitio</Link>.</p>
        <p style={{marginTop:8}}>Usamos la IP y datos técnicos de conexión para proteger el sitio. Si aceptás las estadísticas, asignamos identificadores aleatorios de navegador y sesión para medir visitas, productos vistos, tiempo e interacciones. El titular del negocio puede ver indicadores de interés en sus publicaciones, sin recibir tu correo ni tu teléfono a través de ese informe. Las estadísticas anteriores a este cambio pueden incluir identificadores de cuenta y valores derivados de la IP y el navegador. Podés pedir que eliminemos esos datos. Tus búsquedas y favoritos también permiten ordenar los resultados.</p>
        <h2 style={{fontSize:21,fontWeight:700,marginTop:24}}>Productos más visitados y recordatorios</h2>
        <p>Con estadísticas habilitadas, contamos las visitas por navegador durante siete días para un informe exclusivo de administración. Si activás «Notificaciones» con personalización, guardamos en tu cuenta hasta 50 interacciones de los últimos 30 días. Solo vos ves tu selección. Podés desactivarla y borrarla en Perfil → Configuración.</p>
        <p>Al activar notificaciones en Perfil → Configuración, habilitás también los recordatorios de productos hasta que los desactives. Registramos en tu cuenta el producto con el que interactuaste y la hora. Si permanece visible durante 30 segundos, después de 24 horas podemos enviarte una notificación con su nombre y el comercio, visible también en la pantalla bloqueada según tus ajustes. Comprobamos que siga disponible y que no tengas una compra registrada. Solo se considera el último interés pendiente, con un máximo de un aviso semanal y uno por producto.</p>
        <p>Al desactivar la opción cancelamos los recordatorios pendientes y borramos tu selección. Conservamos las referencias de productos ya procesados para evitar repeticiones hasta que elimines la cuenta.</p>
        <h2 style={{fontSize:21,fontWeight:700,marginTop:24}}>Invitación opcional por correo</h2>
        <p>Solo si la pedís en tu perfil y confirmás el código por correo, Rosario Market podrá enviarte una invitación para volver después de 30 días sin actividad registrada con tu sesión iniciada. Guardamos la confirmación, la última actividad y el estado del envío para evitar duplicados. Se conserva este registro mientras exista la cuenta. Podés cancelar en el perfil o por el enlace de baja. Esto no cambia los correos de seguridad ni los de tus operaciones.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Con quién compartimos información</h2>
        <p style={{marginTop:8}}>No vendemos datos personales. Los proveedores de alojamiento, almacenamiento de imágenes, correo y notificaciones procesan los datos necesarios para prestar esos servicios. Si elegís pagar mediante Mercado Pago, se envían los artículos, importes y referencia del pedido para iniciar el pago.</p>
        <p style={{marginTop:8}}>Cuando abrís WhatsApp o Google Maps, pasás a servicios externos con sus propias políticas de privacidad. Según la acción, el enlace puede incluir el teléfono del negocio, un mensaje preparado o la ubicación de destino. Revisá el contenido antes de enviarlo.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Seguridad</h2>
        <p style={{marginTop:8}}>La comunicación entre tu dispositivo y los servidores de Rosario Market se cifra en tránsito mediante HTTPS. Para proteger la cuenta y las operaciones usamos controles de acceso y límites de solicitudes. Nunca te pediremos tu contraseña por correo.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Conservación y eliminación de cuenta y datos</h2>
        <p style={{marginTop:8}}>Conservamos los datos de cuenta mientras esté activa y los de uso y operaciones mientras sean necesarios para prestar el servicio, resolver reclamos y prevenir abusos. Quitar una compra o venta de tu historial solo la oculta en tu cuenta. La operación y la copia de la otra parte se conservan.</p>
        <p style={{marginTop:8}}>Para eliminar tu cuenta y los datos asociados, entrá en <a style={{textDecoration:"underline"}} href="https://www.rosariomarket.com.ar/eliminaUsuario">Eliminar mi cuenta de Rosario Market</a>, iniciá sesión y confirmá la baja. También podés escribir a <a style={{textDecoration:"underline"}} href="mailto:contacto.offertas@gmail.com?subject=Baja%20de%20Rosario%20Market">contacto.offertas@gmail.com</a> desde el correo registrado. Podemos pedirte que verifiques tu identidad. No necesitás tener la app instalada.</p>
        <p style={{marginTop:8}}>La baja es permanente. Se eliminan el perfil y los datos de acceso y se procesa la eliminación de las publicaciones, el negocio, los chats y demás datos asociados. Al eliminar la cuenta desvinculamos los pedidos de tu perfil. La otra parte conserva el detalle de los artículos, importes, fechas y estado de la operación para su historial y posibles reclamos, sin un plazo de borrado programado. La baja no elimina mensajes enviados a servicios externos. Desinstalar la app no elimina tu cuenta.</p>
        <p style={{marginTop:8}}>Para auditar la baja conservamos un registro sin fecha de borrado programada. Puede incluir identificador, nombre, correo, tipo de cuenta, IP, motivo opcional, fechas, estado, nombre del negocio, resumen de la eliminación y estado del correo de confirmación.</p>
      </section>
      <br />
      <Link href="/profile">Mi perfil</Link> · <Link href="/eliminaUsuario">Eliminar cuenta</Link>
      <nav style={{marginTop:30,textDecoration:"underline"}}>
        <Link href="/privacidad">Privacidad</Link> · <Link href="/cookies">Cookies</Link> · <Link href="/terminos">Términos</Link>
      </nav>
    </main>
  );
}




