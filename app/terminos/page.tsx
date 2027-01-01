"use client";

import { useState, useEffect } from "react";
import {
  FileText,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  Save,
  X,
  Plus,
  Trash2,
  Clock,
  Shield,
  RefreshCw,
  House,
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "../context/authContext";
import "../styles/terminos.css";

// ── Tipos ──────────────────────────────────────────────────────────────────────
interface Seccion {
  titulo: string;
  contenido: string;
}

interface TerminosData {
  _id?: string;
  fechaActualizacion: string;
  secciones: Seccion[];
}

interface Props {
  onAccept?: () => void;
}

// ── Contenido real de rosariomarket.com.ar ──────────────────────────────────────────
const defaultSecciones: Seccion[] = [
  {
    titulo: "Alcance de estas condiciones",
    contenido:
      "Estas condiciones regulan el uso de Rosario Market por parte de quienes buscan, publican o contratan productos y servicios. Se aplican tanto a las cuentas personales como a las comerciales.",
  },
  {
    titulo: "Función de Rosario Market",
    contenido:
      "Rosario Market permite consultar ofertas, localizar comercios y profesionales cercanos y comunicarse con ellos. La plataforma facilita el contacto. Cada vendedor o prestador ofrece sus productos o servicios en su propio nombre.",
  },
  {
    titulo: "Acuerdos entre compradores y vendedores",
    contenido:
      "Las partes acuerdan directamente el precio, la forma de pago, los plazos y la entrega o prestación del servicio. Rosario Market no recibe el dinero de las ventas ni verifica el estado, la calidad o el origen de los productos. Antes de confirmar una operación, recomendamos dejar por escrito las condiciones acordadas.",
  },
  {
    titulo: "Suscripciones y publicaciones destacadas",
    contenido:
      "Rosario Market cobra a los comercios por la suscripción mensual y por el servicio de publicaciones destacadas. Este último permite dar mayor visibilidad a un anuncio. La plataforma no cobra comisiones por las ventas.",
  },
  {
    titulo: "Normas de conducta y contenido prohibido",
    contenido:
      "Se prohíben el fraude, el acoso, el envío de mensajes no solicitados y la publicación de ofertas ilegales. Esto incluye artículos robados, copias no autorizadas, armas y drogas ilícitas. Ante un incumplimiento, Rosario Market podrá eliminar la cuenta de forma definitiva y sin aviso previo. En casos graves, podrá informar a las autoridades competentes.",
  },
  {
    titulo: "Cancelaciones, devoluciones y reclamos",
    contenido:
      "Si un pedido no llega, presenta defectos o difiere de la oferta, el comprador debe comunicarse con el vendedor. Conviene conservar el anuncio, los mensajes y el comprobante de pago. Marcar una orden como anulada solo modifica su estado en la plataforma. Esa acción no genera un reembolso automático. Rosario Market no resuelve las disputas entre las partes.",
  },
  {
    titulo: "Datos personales y privacidad",
    contenido:
      "Rosario Market utiliza datos como el nombre, la zona y los medios de contacto para prestar el servicio. No vende ni comparte datos personales sin autorización. Puede utilizar información anonimizada de los anuncios para mejorar la plataforma. Evite publicar datos sensibles o imágenes que revelen información privada.",
  },
  {
    titulo: "Alcance de la responsabilidad de Rosario Market",
    contenido:
      "Rosario Market facilita el contacto entre usuarios, comercios y prestadores de servicios. Las partes acuerdan directamente las condiciones comerciales, los pagos, las entregas y la prestación de los servicios. Rosario Market no garantiza que terceros cumplan sus obligaciones. La plataforma conserva las responsabilidades que le corresponden según la legislación vigente. Estas condiciones no limitan los derechos irrenunciables de los consumidores.",
  },
  {
    titulo: "Operaciones por canales externos",
    contenido:
      "Cuando las partes utilizan WhatsApp, transferencias bancarias, efectivo u otros medios externos, gestionan directamente los pagos y las entregas. Rosario Market no controla esos canales ni garantiza el resultado de la operación. El contacto inicial a través de la plataforma no implica que Rosario Market asuma las obligaciones de las partes.",
  },
  {
    titulo: "Responsabilidad de cada usuario",
    contenido:
      "Cada usuario responde por la información que publica, los mensajes que envía y los compromisos que asume. La publicación de un perfil no garantiza la identidad, la solvencia ni la conducta de su titular. Antes de contratar un servicio, recomendamos consultar referencias y comprobar la matrícula profesional cuando corresponda.",
  },
  {
    titulo: "Reclamos de terceros",
    contenido:
      "Si la conducta de un usuario genera un reclamo contra Rosario Market o sus representantes, el usuario deberá asumir su defensa y cubrir los daños y gastos que le correspondan, incluidos los honorarios legales. Esta obligación comprende los reclamos derivados del uso de la plataforma, del incumplimiento de estas condiciones, de las operaciones del usuario o de la vulneración de derechos de terceros.",
  },
  {
    titulo: "Aceptación de las condiciones",
    contenido:
      "El registro, la publicación de contenido y el uso de Rosario Market implican la aceptación de estas condiciones. Al registrarse, el usuario confirma su aceptación de forma expresa. La plataforma registra la fecha, la hora y los datos del dispositivo. Quienes no estén de acuerdo deberán abstenerse de utilizar el servicio.",
  },
  {
    titulo: "Actualizaciones",
    contenido:
      "Rosario Market podrá actualizar estas condiciones. Los cambios se comunicarán por correo electrónico o mediante un aviso en el sitio. El uso continuado de la plataforma después de la comunicación implica la aceptación de los cambios.",
  },
];

// ── Componente ─────────────────────────────────────────────────────────────────
export default function TerminosPage() {
  return <Terminos />;
}

function Terminos({ onAccept }: Props) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [abiertas, setAbiertas]       = useState<number[]>([]);
  const [cargando, setCargando]       = useState(true);
  const [guardando, setGuardando]     = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [aceptado, setAceptado]       = useState(false);
  const [mensaje, setMensaje]         = useState<{
    tipo: "ok" | "error";
    texto: string;
  } | null>(null);

  const [datos, setDatos] = useState<TerminosData>({
    fechaActualizacion: "2026-12-21T12:00:00-03:00",
    secciones: defaultSecciones,
  });
  const [edicion, setEdicion] = useState<TerminosData>(datos);

  // ── Fetch backend ──────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("https://new-backend-lovat.vercel.app/api/terminos");
        if (res.ok) {
          const json: TerminosData = await res.json();
          setDatos(json);
          setEdicion(json);
        }
      } catch {
        // usa defaults si no hay conexión
      } finally {
        setCargando(false);
      }
    })();
  }, []);

  // ── Acordeón ───────────────────────────────────────────────────────────────
  const toggleSeccion = (idx: number) =>
    setAbiertas((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );

  // ── Guardar (admin) ────────────────────────────────────────────────────────
  const handleGuardar = async () => {
    setGuardando(true);
    setMensaje(null);
    try {
      const token  = localStorage.getItem("marketplace_token");
      const method = datos._id ? "PUT" : "POST";
      const url    = datos._id
        ? `https://new-backend-lovat.vercel.app/api/terminos/${datos._id}`
        : "https://new-backend-lovat.vercel.app/api/terminos";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...edicion,
          fechaActualizacion: new Date().toISOString(),
        }),
      });

      if (!res.ok) throw new Error();

      const json: TerminosData = await res.json();
      setDatos(json);
      setEdicion(json);
      setModoEdicion(false);
      setMensaje({ tipo: "ok", texto: "Términos actualizados correctamente." });
    } catch {
      setMensaje({ tipo: "error", texto: "Error al guardar. Intentá nuevamente." });
    } finally {
      setGuardando(false);
    }
  };

  const cancelarEdicion = () => {
    setEdicion(datos);
    setModoEdicion(false);
    setMensaje(null);
  };

  // ── Helpers edición ────────────────────────────────────────────────────────
  const editarSeccion = (idx: number, campo: keyof Seccion, valor: string) => {
    const secciones = [...edicion.secciones];
    secciones[idx]  = { ...secciones[idx], [campo]: valor };
    setEdicion({ ...edicion, secciones });
  };

  const agregarSeccion = () =>
    setEdicion({
      ...edicion,
      secciones: [
        ...edicion.secciones,
        { titulo: `${edicion.secciones.length + 1}. Nueva sección`, contenido: "" },
      ],
    });

  const eliminarSeccion = (idx: number) =>
    setEdicion({
      ...edicion,
      secciones: edicion.secciones.filter((_, i) => i !== idx),
    });

  const fechaFormateada = new Date(datos.fechaActualizacion).toLocaleDateString(
    "es-AR",
    { day: "numeric", month: "long", year: "numeric" }
  );

  const seccionesActivas = modoEdicion ? edicion.secciones : datos.secciones;

  // ── Loading ────────────────────────────────────────────────────────────────
  if (cargando) {
    return (
      <div className="tyc-loading">
        <RefreshCw size={32} className="tyc-spin" />
        <p>Cargando términos…</p>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="tyc-wrapper">

      {/* ── Header ── */}
      <div className="tyc-header">
        <div className="tyc-header-icon">
          <FileText size={26} />
        </div>
        <div className="tyc-header-text">
          <h1>Términos y condiciones</h1>
          <span className="tyc-fecha">
            <Clock size={13} />
            Última actualización: {fechaFormateada}
          </span>
        </div>
        {/* Casita — volver al inicio */}
        <Link href="/" className="tyc-btn-home" title="Volver al inicio">
          <House size={18} />
        </Link>

        {isAdmin && !modoEdicion && (
          <button className="tyc-btn-edit" onClick={() => setModoEdicion(true)}>
            <Edit3 size={15} />
            Editar
          </button>
        )}
      </div>

      {/* ── Feedback ── */}
      {mensaje && (
        <div className={`tyc-mensaje tyc-mensaje--${mensaje.tipo}`}>
          {mensaje.tipo === "ok"
            ? <CheckCircle2 size={15} />
            : <AlertTriangle size={15} />}
          {mensaje.texto}
        </div>
      )}

      {/* ── Barra admin ── */}
      {isAdmin && modoEdicion && (
        <div className="tyc-admin-bar">
          <span className="tyc-admin-badge">
            <Shield size={13} /> Modo Admin
          </span>
          <div className="tyc-admin-actions">
            <button className="tyc-btn-agregar" onClick={agregarSeccion}>
              <Plus size={14} /> Agregar
            </button>
            <button
              className="tyc-btn-guardar"
              onClick={handleGuardar}
              disabled={guardando}
            >
              {guardando
                ? <RefreshCw size={14} className="tyc-spin" />
                : <Save size={14} />}
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            <button className="tyc-btn-cancelar" onClick={cancelarEdicion}>
              <X size={14} /> Cancelar
            </button>
          </div>
        </div>
      )}

      {/* ── Body ── */}
      <div className="tyc-body">
        <section id="campanas-comerciales" style={{padding:18,marginBottom:18,background:"#fff4e9",color:"#17344d",borderRadius:16,lineHeight:1.6,scrollMarginTop:110}}>
          <h2 style={{fontSize:19,fontWeight:800}}>Condiciones de las campañas comerciales</h2>
          <p style={{fontSize:13}}>Vigentes desde el 30 de diciembre de 2026 · Cyber Monday y Black Friday de Rosario Market</p>
          <h3 style={{fontSize:16,fontWeight:700,marginTop:12}}>Para usuarios y compradores</h3>
          <p>Rosario Market organiza y comunica las campañas, sus fechas y requisitos. Solo participan los productos expresamente adheridos por los comercios. Las ofertas se activan durante el período anunciado, con precios y disponibilidad publicados. Antes de comprar, consultá el precio final, stock, identificación y condiciones del vendedor, así como las modalidades de entrega y pago. Los pagos externos se realizan directamente al comercio. La campaña no limita los derechos legales de los consumidores ni libera a ninguna parte de sus responsabilidades legales. El inicio, suspensión o cierre de una campaña no elimina los compromisos ya asumidos con compradores.</p>
          <h3 style={{fontSize:16,fontWeight:700,marginTop:12}}>Para comercios participantes</h3>
          <p>La adhesión es voluntaria. No aceptar la invitación o no sumar productos no genera sanciones ni afecta la cuenta. El comercio elige cada producto y el descuento, que deberá ser real y de al menos 10% (hasta 90%), calculado sobre el precio efectivo de referencia, considerando el menor precio registrado por la plataforma en los últimos 30 días cuando exista. El descuento es a cargo del vendedor: Rosario Market no decide el porcentaje particular ni lo financia. Se prohíbe inflar precios para simular rebajas. El comercio debe comunicar condiciones, vigencia, stock y datos del oferente conforme a la normativa aplicable y respetar las ofertas publicadas y operaciones confirmadas.</p>
          <p>Durante la convocatoria y la cuenta regresiva, se pueden retirar productos adheridos; durante el evento activo no se pueden aumentar precios, retirar productos o desactivar el descuento, salvo marcar falta real de stock. Al finalizar se recupera el precio anterior. La administración puede pausar o finalizar campañas; debe comunicar cambios y respetar los derechos y compromisos ya asumidos. La aceptación de estas reglas queda registrada al adherirse.</p>
          <p>Los avisos generales se muestran dentro de Rosario Market; los avisos externos se envían según los permisos y preferencias de notificaciones de cada cuenta.</p>
        </section>
        <section id="cadeteria" style={{padding:18,marginBottom:18,background:"#fff4e9",color:"#17344d",borderRadius:16,lineHeight:1.6,scrollMarginTop:110}}>
          <h2 style={{fontSize:19,fontWeight:800}}>Condiciones de Cadetería</h2>
          <p>La plataforma facilita el contacto con cadetes independientes; no ofrece por sí misma transporte, depósito, custodia, seguro, cobro del flete ni garantía de entrega. Rosario Market no percibe comisión por cada viaje. El importe estimado es orientativo, calculado con estimaciones del recorrido y duración, tamaño del paquete, oferta y demanda local, índices oficiales de precios y transporte, historial agregado de entregas confirmadas y tarifas administrables. Si se configura un proveedor de rutas, se consultan las coordenadas necesarias; si no está disponible, se utiliza una aproximación identificada como tal. No se consulta una tarifa de Uber ni DiDi y no se garantiza el recorrido ni la duración efectiva. Los ajustes no modifican montos ya acordados. El importe calculado se mantiene fijo para la solicitud; el cadete puede aceptarlo o rechazarlo. Las partes acuerdan y pagan el traslado entre ellas, fuera de la plataforma.</p>
          <p>Antes de iniciar el traslado, las partes deben verificar la identidad del cadete, el vehículo, la dirección de retiro y entrega, el contenido, peso, embalaje, valor declarado, precio y forma de pago. Solo se admiten paquetes pequeños de hasta 2 kg y 30 × 25 × 20 cm o medianos de hasta 5 kg y 40 × 30 × 30 cm; el cadete puede rechazar cualquiera que no sea seguro para su vehículo. El remitente declara que el envío es lícito, adecuado al vehículo y que tiene derecho a entregarlo. No se admiten sustancias peligrosas, mercancías prohibidas, personas, animales, efectivo ni artículos que requieran condiciones especiales no acordadas. El cadete debe rechazar paquetes que excedan su capacidad o impliquen riesgos.</p>
          <p>El cadete es responsable de ejecutar el traslado que acepte, cuidar el paquete durante su custodia y cumplir la normativa aplicable; las partes deben coordinar directamente las devoluciones, pérdidas, robos, demoras, daños y reclamos del transporte. La plataforma no asume la custodia de los bienes ni promete reembolsos o cobertura de pérdidas por el solo hecho de facilitar el contacto. Esto no excluye ni limita las obligaciones o responsabilidades que correspondan legalmente a Rosario Market o a las demás partes, ni los derechos irrenunciables del consumidor.</p>
          <p>La inscripción requiere ser mayor de edad, correo verificado, comprobación de identidad, fotos del cadete y vehículo, patente para motos, licencia, documentación y seguro vigentes cuando corresponda. Las fotos son revisadas por administración; la revisión no constituye certificación oficial. El cadete debe mantener sus documentos vigentes, utilizar elementos de seguridad adecuados y aceptar compartir su identificación Rosario Market, foto y vehículo; la patente y teléfono se muestran a las partes de un viaje asignado, no a la generalidad de usuarios. DNI y comprobantes no se publican. Debe existir consentimiento explícito para activar ubicación y disponibilidad.</p>
          <p>La cuota de acceso es de ARS $10.000 por 30 días, registrada por el Super Admin tras verificar el pago externo; no garantiza solicitudes ni ingresos. Vencida la cuota o la documentación no se ofrecen nuevos viajes. Las solicitudes se envían a cadetes próximos y habilitados; gana el primer cadete que acepte el importe original mientras el viaje esté disponible. No se admiten contrapropuestas dentro de la solicitud. Está prohibida la suplantación, manipulación de reseñas y reasignación informal de un viaje a otra identidad. Administración puede revisar reportes, suspender y bloquear perfiles con motivos asentados; se puede pedir revisión por el contacto oficial.</p>
          <p>La aceptación de las condiciones queda registrada para inscripciones y solicitudes. El seguimiento GPS se activa con permiso del cadete únicamente durante el viaje; las partes autorizadas ven su posición actual, la ruta disponible y notificaciones de cercanía. Al acreditar la entrega o cancelar se elimina la posición y el recorrido del viaje. La fotografía del paquete es privada, accesible a las partes durante 30 días; no debe incluir rostros, documentos ni datos de terceros. Ambas partes pueden calificarse una vez por entrega confirmada. Las estrellas y comentarios se incorporan a la reputación, sin mostrar datos privados del autor. Para reportar pérdidas, daños o incumplimientos usá el canal de reportes y conservá comprobantes del acuerdo directo.</p><p>Los niveles reflejan entregas confirmadas: Plata desde 100, Oro desde 300, Rubí desde 500, Zafiro desde 800 y Diamante desde 1.000. Las estrellas reflejan valoraciones de quienes confirmaron una entrega; no constituyen garantía de seguridad ni de resultados. El cadete puede pausar la disponibilidad sin perder su historial; esto no suspende el vencimiento de la cuota. Tiene derecho a gestionar la baja de Cadetería. Una entrega activa o un reporte grave pendiente exige una resolución previa para la baja operativa; el canal oficial atiende pedidos de revisión y supresión. El bloqueo definitivo conserva huellas privadas para evitar reinscripciones con otra cuenta.</p>
        </section>
        <section style={{marginTop:24}}>
          <h2 style={{fontSize:19,fontWeight:800}}>Hospedaje y solicitudes de vacante</h2>
          <p>Los particulares, profesionales y negocios pueden ofrecer hospedaje mediante una cuenta verificada de una persona mayor de edad autorizada a ofrecer el alojamiento, declarar domicilio exacto, aportar tres fotos propias, actuales y diferentes (frente, habitación y otro ambiente), autorizar su publicación y aportar constancias de domicilio, habilitación o excepción aplicable y seguridad. Deben cumplir y mantener vigentes las normas que correspondan a su actividad. Rosario Market puede rechazar, suspender o retirar fichas y exigir nueva documentación si cambian los datos o vencen las constancias.</p>
          <p>La revisión de documentos por Rosario Market no reemplaza las inspecciones ni certificaciones de las autoridades competentes, ni garantiza la seguridad física, disponibilidad o calidad del alojamiento. Las solicitudes de vacante son consultas sin compromiso; la eventual contratación y sus condiciones se acuerdan directamente entre las partes. La plataforma no cobra reservas, depósitos ni comisiones. Antes de contratar, verificá el establecimiento, su responsable y las condiciones; reportá irregularidades.</p>
          <p>Las solicitudes deben realizarlas personas mayores de edad, incluyendo madres, padres o responsables de estudiantes menores. No se deben enviar documentos de menores, datos bancarios ni información sensible mediante el formulario. Las reseñas y valoraciones deben reflejar experiencias reales, no incluir datos privados ni difamaciones, se moderan y no certifican que existió una estadía.</p>
        </section>
        <section style={{padding:18,marginBottom:18,background:"#fff4e9",color:"#17344d",borderRadius:16,lineHeight:1.55}}>
          <h2 style={{fontSize:19,fontWeight:800}}>Normas de los videos de comercios</h2>
          <p>Cualquier persona puede ver y compartir videos. Para publicar o editar se requiere una tienda activa con suscripción Plus vigente. El comercio autoriza a Rosario Market a procesar y mostrar su video y debe contar con derechos sobre la imagen y el audio. Se prohíben el fraude, la violencia, el acoso, el contenido sexual, el spam, la exposición de datos privados y las infracciones de derechos de terceros.</p>
          <p>Podés denunciar un video u ocultar una tienda desde Videos. Durante la revisión se suspende la difusión del video. Administración puede restaurarlo, eliminarlo o bloquear la tienda. Para solicitar revisión escribí a contacto.offertas@gmail.com.</p>
        </section>

        <section id="eliminar-cuenta" style={{background:"#eef7ff",color:"#123a5a",padding:20,borderRadius:16,marginBottom:20,lineHeight:1.55,scrollMarginTop:100}}>
          <h2 style={{fontSize:21,fontWeight:750}}>Eliminar mi cuenta de Rosario Market</h2>
          <p>Podés pedir la baja desde este navegador sin instalar la app. La eliminación es permanente.</p>
          <ol style={{listStyle:"decimal",paddingLeft:22,margin:"12px 0"}}>
            <li>Usá el botón de abajo e iniciá sesión si hace falta.</li>
            <li>Revisá los datos que se borrarán y elegí <strong>Continuar</strong>. El motivo es opcional.</li>
            <li>Tocá <strong>Siguiente</strong>, verificá la cuenta y elegí <strong>Sí, eliminar mi cuenta</strong>.</li>
          </ol>
          <a href={user ? "/eliminaUsuario" : "/login"} onClick={() => { if (!user) localStorage.setItem("post_login_redirect", "/eliminaUsuario"); }} style={{display:"inline-block",background:"#07568e",color:"white",padding:"12px 16px",borderRadius:10,fontWeight:700}}>
            {user ? "Solicitar eliminación de cuenta" : "Iniciar sesión para eliminar mi cuenta"}
          </a>
          <p style={{marginTop:14}}><strong>Qué se borra.</strong> Al confirmar, se procesa la baja del perfil, datos de acceso y contacto, negocio o perfil profesional, productos, chats, reportes, carrito y notificaciones asociados. Al eliminar la cuenta desvinculamos los pedidos de tu perfil. La otra parte conserva el detalle de los artículos, importes, fechas y estado de la operación para su historial y posibles reclamos, sin un plazo de borrado programado. Los mensajes enviados por WhatsApp quedan fuera de Rosario Market.</p>
          <p style={{marginTop:10}}><strong>Qué se conserva y por cuánto tiempo.</strong> Para auditar la baja se guarda un registro sin fecha de borrado programada. Puede incluir identificador, nombre, correo, tipo de cuenta, IP, motivo, fechas, estado, nombre del negocio, resumen de la eliminación y estado del correo de confirmación.</p>
        </section>

        {/* Intro visible siempre */}
        <div className="tyc-intro">
          <p>
            Consulte las condiciones de uso de <strong>Rosario Market</strong> antes de registrarse, publicar una oferta o contratar un servicio. Seleccione un apartado para leerlo.
          </p>
        </div>

        {/* ── Secciones — siempre visibles ── */}
        <div className="tyc-secciones">
          {seccionesActivas.map((sec, idx) =>
            modoEdicion ? (

              // ── Admin: edición inline ──────────────────────────────────
              <div key={idx} className="tyc-seccion">
                <div className="tyc-seccion-edit">
                  <div className="tyc-edit-header">
                    <span className="tyc-edit-num">#{idx + 1}</span>
                    <button
                      className="tyc-btn-delete"
                      onClick={() => eliminarSeccion(idx)}
                      title="Eliminar sección"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <input
                    className="tyc-input-titulo"
                    value={sec.titulo}
                    onChange={(e) => editarSeccion(idx, "titulo", e.target.value)}
                    placeholder="Título de la sección"
                  />
                  <textarea
                    className="tyc-textarea-contenido"
                    value={sec.contenido}
                    onChange={(e) => editarSeccion(idx, "contenido", e.target.value)}
                    placeholder="Contenido de la sección…"
                    rows={4}
                  />
                </div>
              </div>

            ) : (

              // ── Todos: acordeón de lectura ─────────────────────────────
              <div key={idx} className="tyc-seccion">
                <button
                  className="tyc-seccion-header"
                  type="button"
                  aria-expanded={abiertas.includes(idx)}
                  onClick={() => toggleSeccion(idx)}
                >
                  <span className="tyc-seccion-titulo">{sec.titulo}</span>
                  {abiertas.includes(idx)
                    ? <ChevronUp size={15} />
                    : <ChevronDown size={15} />}
                </button>
                {abiertas.includes(idx) && (
                  <div className="tyc-seccion-contenido">
                    <p>{sec.contenido}</p>
                  </div>
                )}
              </div>

            )
          )}
        </div>

        {/* ── Área de aceptación (solo cuando viene de registro) ── */}
        {!modoEdicion && onAccept && (
          <div className="tyc-accept-area">
            <label className="tyc-checkbox-label">
              <input
                type="checkbox"
                className="tyc-checkbox-input"
                checked={aceptado}
                onChange={(e) => setAceptado(e.target.checked)}
              />
              <span className="tyc-checkbox-custom">
                {aceptado && <CheckCircle2 size={13} />}
              </span>
              <span className="tyc-checkbox-text">
                Leí y acepto los <strong>Términos y condiciones de Rosario Market</strong>. Entiendo que las partes acuerdan directamente las condiciones de cada operación.
              </span>
            </label>

            <button
              className={`tyc-btn-continuar${aceptado ? " tyc-btn-continuar--active" : ""}`}
              disabled={!aceptado}
              onClick={() => aceptado && onAccept()}
            >
              {aceptado
                ? <><CheckCircle2 size={17} /> Continuar con el registro</>
                : <><AlertTriangle size={17} /> Acepte las condiciones para continuar</>}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}


