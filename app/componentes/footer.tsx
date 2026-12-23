"use client";
// components/footer.tsx
import Link from "next/link";
import "../styles/footer.css";
export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-top">
        <div className="footer-brand">
          <div className="footer-logo">
            <Link href="/" className="footer-logo-link" aria-label="RosarioMarket — Ir al inicio">
              <span className="footer-logo-badge">
                <img src="/assets/navbarbolsa.png" alt="" className="footer-logo-badge-img" />
              </span>
              <span className="footer-logo-wordmark">
                <span className="footer-logo-word-main">Rosario</span>
                <span className="footer-logo-word-accent">Market</span>
              </span>
            </Link>
          </div>
          <p>
            La plataforma donde encontrás las mejores ofertas de negocios
            cercanos a vos en Rosario. Consultá precio y entrega con cada negocio.
          </p>
        {/* Contenedor principal de los íconos sociales del footer */}
<div className="footer-social">
  {/* Enlace a Facebook */}
  {/* 
     href="#" → ahora mismo no lleva a ningún lado.
     Deberías reemplazarlo por la URL real, por ejemplo:
     https://facebook.com/offertas
     
     aria-label="Facebook" → mejora accesibilidad.
     Permite que lectores de pantalla identifiquen el botón.
  */}
    {/* 
  <a href="#" aria-label="Facebook">
       Ícono de Facebook usando Lucide React.
       size={16} → tamaño del ícono en px.
       strokeWidth={1.75} → grosor del trazo (más fino = más moderno).
    <Facebook size={16} strokeWidth={1.75} />
  </a>
  {/* Enlace a Instagram */}
   {/*<a href="#" aria-label="Instagram">
    <Instagram size={16} strokeWidth={1.75} />
  </a> */}
  {/* Enlace a Twitter (X ahora 👀) */}
  {/* <a href="#" aria-label="Twitter">
    <Twitter size={16} strokeWidth={1.75} />
  </a> */}
  {/* Enlace a WhatsApp */}
 {/*  <a href="#" aria-label="WhatsApp">
    
       MessageCircle se usa como representación de WhatsApp.
       Si querés algo más preciso podrías usar el ícono específico de WhatsApp.
   
    <MessageCircle size={16} strokeWidth={1.75} />
  </a> */}
</div>
        </div>
        <div className="footer-col">
          <h4>Cuenta</h4>
          <ul>
            <li>
              <Link href="/login">Iniciar sesión</Link>
            </li>
            <li>
              <Link href="/register">Registrarse</Link>
            </li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Empresa</h4>
          <ul>
            <li>
              <Link href="/nosotros">Acerca de nosotros</Link>
            </li>
            <li>
              <Link href="/login">Vender en Rosario Market</Link>
            </li>
           
          </ul>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="footer-bottom-inner">
          <p>
            © {new Date().getFullYear()} Rosario Market. Todos los derechos
            reservados.
          </p>
          <div className="footer-bottom-links">
            <Link href="/privacidad">Privacidad</Link>
            <Link href="/terminos">Términos</Link>
            <Link href="/cookies">Cookies</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
