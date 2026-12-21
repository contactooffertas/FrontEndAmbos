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
      "En la medida permitida por la legislación aplicable, Rosario Market, sus fundadores, empleados, representantes y socios excluyen su responsabilidad por daños directos o indirectos derivados del uso de la plataforma, de su falta de disponibilidad o de operaciones entre usuarios. Esto incluye pérdidas de dinero, bienes, datos o ingresos y daños morales. El límite de responsabilidad previsto es de $0 (cero pesos argentinos). Este límite no restringe los derechos irrenunciables que reconoce la ley.",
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
export default function Terminos({ onAccept }: Props) {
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
                Leí y acepto los <strong>Términos y condiciones de Rosario Market</strong>. Entiendo que las partes acuerdan directamente sus operaciones y que el límite de responsabilidad indicado es de <strong>$0 (cero pesos argentinos)</strong>, en la medida permitida por la ley.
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
