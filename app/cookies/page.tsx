import {StatsButtons} from "../context/TrackingContext";
import Link from "next/link";

export const metadata = { title: "Cookies y almacenamiento local" };

export default function Page() {
  return (
    <main style={{maxWidth:760,margin:"32px auto",padding:24,lineHeight:1.7,color:"#123a5a",background:"white",borderRadius:16}}>
      <Link href="/">← Rosario Market</Link>
      <h1 style={{fontSize:28,lineHeight:1.2,fontWeight:800}}>Cookies y almacenamiento local</h1>
      <p>Elegí si querés ayudar a Rosario Market y a los negocios a entender cómo se usan sus páginas. Podés cambiar tu decisión en cualquier momento.</p>
      <StatsButtons />
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Qué se guarda en tu dispositivo</h2>
        <p>Una cookie es un dato pequeño que tu navegador puede enviar al sitio en cada visita. El almacenamiento local queda en el dispositivo y la página lo lee para mantener la sesión, recordar preferencias y retomar acciones.</p>
        <p>Guardamos tu elección en <code>rm_stats_v1</code> hasta que la cambies o borres los datos del sitio. Para el informe administrativo sumamos las aceptaciones y los rechazos del día sin asociar esa decisión a una cuenta, dirección de correo ni identificador. Si cambiás de opción se cuenta una nueva decisión. El acceso a tu cuenta funciona aunque rechaces las estadísticas.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Estadísticas opcionales</h2>
        <p>Si aceptás, la cookie <code>_mr_anon</code> guarda un identificador aleatorio durante un máximo de un año. <code>_mr_sess</code> identifica la sesión en la pestaña. Ninguno contiene tu contraseña ni tu correo.</p>
        <p>Enviamos a Rosario Market los identificadores, el tipo de dispositivo, la sección, el origen general de la visita y si hay sesión iniciada. Según lo que hagas, registramos el negocio y producto consultados, tiempo, clics, favoritos e intentos de contacto. No leemos el contenido de WhatsApp.</p>
        <p>El titular del negocio puede ver el interés en su propio catálogo, como productos explorados, última visita, tiempo estimado y puntaje de interés. El informe de leads no muestra tu correo, teléfono, IP ni tu cookie. Una visita no implica que aceptes recibir correos.</p>
      </section>
      <section style={{marginTop:24}}>
        <h2 style={{fontSize:21,fontWeight:700}}>Cómo dejar de participar</h2>
        <p>Elegí «Solo necesarias» para detener esta medición y quitar los identificadores de este navegador. Los registros anteriores no se borran automáticamente. Podés solicitar su eliminación a <a href="mailto:contacto.offertas@gmail.com">contacto.offertas@gmail.com</a>.</p>
        <p>Si borrás los datos de rosariomarket.com.ar desde el navegador, es posible que debas volver a iniciar sesión. La ubicación, las notificaciones y la invitación por correo se administran por separado.</p>
      </section>
      <nav style={{marginTop:30,textDecoration:"underline"}}>
        <Link href="/privacidad">Privacidad</Link> · <Link href="/cookies">Cookies</Link> · <Link href="/terminos">Términos</Link>
      </nav>
    </main>
  );
}
