import Link from "next/link";

export const metadata = { title: "Privacidad | Rosario Market" };

export default function Page() {
  return (
    <main style={{maxWidth:760,margin:"32px auto",padding:24,lineHeight:1.7,color:"#123a5a",background:"white",borderRadius:16}}>
      <Link href="/">← Rosario Market</Link>
      <h1 style={{fontSize:32,fontWeight:800}}>Privacidad</h1>
      <section key="0" style={{marginTop:24}}><h2 style={{fontSize:21,fontWeight:700}}>Cuenta y publicaciones</h2><p>Rosario Market usa tus datos de cuenta para iniciar sesión y gestionar tus publicaciones. En un perfil público se pueden ver tu nombre, foto, zona, experiencia y los medios de contacto que habilites.</p></section>
      <section key="1" style={{marginTop:24}}><h2 style={{fontSize:21,fontWeight:700}}>Ubicación y contactos</h2><p>Si autorizás la ubicación, se usa para buscar opciones cercanas. Podés quitar el permiso desde los ajustes del navegador. Al abrir WhatsApp, continuás en un servicio externo.</p></section>
      <section key="2" style={{marginTop:24}}><h2 style={{fontSize:21,fontWeight:700}}>Referencias profesionales</h2><p>La solicitud de revisión envía los datos de formación y referencias que completes. Pedí permiso antes de compartir datos de terceros. Evitá incluir historias clínicas, diagnósticos o datos de pacientes.</p></section>
      <section key="3" style={{marginTop:24}}><h2 style={{fontSize:21,fontWeight:700}}>Control de tu cuenta</h2><p>Desde tu perfil podés revisar tus datos. La opción de eliminación abre una pantalla de confirmación.</p></section>
      <Link href="/profile">Mi perfil</Link> · <Link href="/eliminaUsuario">Eliminar cuenta</Link>
      <nav style={{marginTop:30,textDecoration:"underline"}}>
        <Link href="/privacidad">Privacidad</Link> · <Link href="/cookies">Cookies</Link> · <Link href="/terminos">Términos</Link>
      </nav>
    </main>
  );
}
