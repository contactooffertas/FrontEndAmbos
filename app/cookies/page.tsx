import Link from "next/link";

export const metadata = { title: "Cookies y almacenamiento local | Rosario Market" };

export default function Page() {
  return (
    <main style={{maxWidth:760,margin:"32px auto",padding:24,lineHeight:1.7,color:"#123a5a",background:"white",borderRadius:16}}>
      <Link href="/">← Rosario Market</Link>
      <h1 style={{fontSize:32,fontWeight:800}}>Cookies y almacenamiento local</h1>
      <section key="0" style={{marginTop:24}}><h2 style={{fontSize:21,fontWeight:700}}>Qué se guarda</h2><p>Las cookies se pueden enviar al servidor con las solicitudes. El almacenamiento local queda en el navegador. Rosario Market usa este último para mantener la sesión, recordar avisos vistos y retomar acciones después de iniciar sesión.</p></section>
      <section key="1" style={{marginTop:24}}><h2 style={{fontSize:21,fontWeight:700}}>Cómo borrarlo</h2><p>En la configuración del navegador, buscá los datos de sitios, elegí rosariomarket.com.ar y borrá sus datos. Es posible que tengas que volver a iniciar sesión y que aparezcan avisos anteriores.</p></section>
      <section key="2" style={{marginTop:24}}><h2 style={{fontSize:21,fontWeight:700}}>Permisos independientes</h2><p>Borrar datos del navegador no elimina tu cuenta. Para desactivar la ubicación, revisá por separado los permisos del sitio.</p></section>
      <nav style={{marginTop:30,textDecoration:"underline"}}>
        <Link href="/privacidad">Privacidad</Link> · <Link href="/cookies">Cookies</Link> · <Link href="/terminos">Términos</Link>
      </nav>
    </main>
  );
}
