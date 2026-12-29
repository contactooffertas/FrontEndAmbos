"use client";
import {OfficialBadge,ProfessionalIdentityBadge} from "../componentes/OfficialIdentity";
import MarketImage from "../componentes/MarketImage";
import StoreAction, {StoreLink} from "../componentes/StoreAction";
import { publicRead } from "./publicRead";
import { LicenseLabel, LicenseAdmin, compressProof, type License } from "./License";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import MainLayout from "../componentes/MainLayout";
import { useAuth } from "../context/authContext";
import Swal from "sweetalert2";
import {
  BadgeCheck,
  Camera,
  Clock3,
  HeartPulse,
  MapPin,
  ArrowRight,
  Navigation,
  Search,
  ShieldCheck,
  Star,
  Wrench,
  X,
} from "lucide-react";
import "../styles/servicios.css";

const profileDialog = Swal.mixin({
  customClass: {container:"rm-professional-dialog"},
  confirmButtonColor:"#9a3412",
  heightAuto:false,
});
const API = "https://new-backend-lovat.vercel.app/api";
const TRADES = [
  "Electricista",
  "Gasista",
  "Plomero",
  "Cerrajero",
  "Refrigeración",
  "Técnico",
  "Albañil",
  "Pintor",
  "Jardinero",
  "Limpieza",
];
const CARE = [
  "Gerontólogo/a",
  "Acompañante terapéutico",
  "Enfermero/a",
  "Cuidador/a de adulto mayor",
  "Cuidado de pacientes",
];
type RelatedBusiness = {
  _id: string;
  name: string;
  logo?: string;
  description?: string;
  address?: string;
  categories?: string[];
  rating?: number;
  distanceMeters?: number;
  distanceLabel?: string;
};

const RELATED_BUSINESS_SEARCH: Record<string, string> = {
  Electricista: "casa de electricidad ferreteria materiales electricos",
  Gasista: "ferreteria sanitarios gas",
  Plomero: "sanitarios ferreteria plomeria",
  Cerrajero: "cerrajeria ferreteria",
  "Refrigeración": "repuestos refrigeracion aire acondicionado",
  "Técnico": "tecnologia electronica repuestos",
  "Albañil": "corralon materiales construccion ferreteria",
  Pintor: "pintureria pinturas ferreteria",
  Jardinero: "vivero jardineria herramientas",
  Limpieza: "productos de limpieza",
  "Gerontólogo/a": "farmacia ortopedia insumos medicos",
  "Acompañante terapéutico": "farmacia ortopedia insumos medicos",
  "Enfermero/a": "farmacia ortopedia insumos medicos",
  "Cuidador/a de adulto mayor": "farmacia ortopedia insumos medicos",
  "Cuidado de pacientes": "farmacia ortopedia insumos medicos",
};

type Provider = License & {
  _id: string;
  displayName: string;
  avatar?: string;
  headline?: string;
  trades: string[];
  serviceArea?: string;
  experienceYears: number;
  received: boolean;
  verificationStatus: string;
  identityOfficial?: boolean;
  availableNow: boolean;
  emergencyService: boolean;
  neighborhoods: string[];
  serviceRadiusKm?: number;
  rating: number;
  totalRatings: number;
  startingPrice?: number;
  owner?: { avatar?: string };
};

export default function ServiciosPage() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<Provider[]>([]),
    [q, setQ] = useState(""),
    [trade, setTrade] = useState(""),
    [zone, setZone] = useState(""),
    [area, setArea] = useState(""),
    [gender, setGender] = useState(""),
    [minRating, setMinRating] = useState(""),
    [loading, setLoading] = useState(true),
    [formOpen, setFormOpen] = useState(false),
    [mine, setMine] = useState<any>(null),
    [saving, setSaving] = useState(false),
    [relatedBusinesses, setRelatedBusinesses] = useState<RelatedBusiness[]>([]),
    [relatedLoading, setRelatedLoading] = useState(false);
  const panelOpened = useRef(false);
  const [profileArea, setProfileArea] = useState("technical");
  const [avatarPreview, setAvatarPreview] = useState("");
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("marketplace_token")
      : null;
  const getSelectedSpecialty = () => {
    if (trade) return trade;
    const normalized = q.trim().toLowerCase();
    return [...CARE, ...TRADES].find((item) => {
      const base = item.toLowerCase().replace("/a", "");
      return normalized.includes(base) || base.includes(normalized);
    }) || "";
  };

  const loadRelatedBusinesses = async () => {
    const specialty = getSelectedSpecialty();
    const relatedSearch = RELATED_BUSINESS_SEARCH[specialty];
    if (!relatedSearch || typeof navigator === "undefined" || !navigator.geolocation) {
      setRelatedBusinesses([]);
      return;
    }
    setRelatedLoading(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const params = new URLSearchParams({
            lat: String(coords.latitude),
            lng: String(coords.longitude),
            radius: "5000",
            search: relatedSearch,
          });
          const response = await fetch(`${API}/business/nearby?${params}`, { cache: "no-store" });
          const data = response.ok ? await response.json() : [];
          setRelatedBusinesses(Array.isArray(data) ? data.slice(0, 6) : []);
        } catch {
          setRelatedBusinesses([]);
        } finally {
          setRelatedLoading(false);
        }
      },
      () => {
        setRelatedBusinesses([]);
        setRelatedLoading(false);
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 10 * 60 * 1000 },
    );
  };

  const activeSearch = useRef<AbortController | null>(null);
  const [loadError,setLoadError] = useState(false);
  const load = async () => {
    activeSearch.current?.abort();
    const request = new AbortController();
    activeSearch.current = request;
    setLoading(true);
    setLoadError(false);
    try {
      const d = await publicRead(new URLSearchParams({q,trade,zone,area,gender,minRating}),request.signal);
      if (request.signal.aborted) return;
      setProfiles(d.profiles);
      void loadRelatedBusinesses();
    } catch {
      if (!request.signal.aborted) setLoadError(true);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    return () => activeSearch.current?.abort();
  }, [trade, area, gender, minRating]);
  const openForm = async () => {
    if (!token) {
      location.href = "/login?next=/servicios";
      return;
    }
    if (user?.role !== "user") {
      await Swal.fire({ icon:"info", title:"Cuenta no habilitada", text:"Para ofrecer un servicio necesitás una cuenta común. Las cuentas seller administran únicamente su negocio y sus productos.", confirmButtonColor:"#f97316" });
      return;
    }
    const r = await fetch(`${API}/services/mine`, {
      signal: AbortSignal.timeout(12000),
      headers: { Authorization: `Bearer ${token}` },
    }).catch(()=>null);
    if (!r?.ok) {await Swal.fire({icon:"error",title:"No se pudo cargar tu perfil"});return;}
    const current = (await r.json()) || {};
    setMine(current);
    setProfileArea(current.serviceArea || "technical");
    setAvatarPreview(current.avatar || "");
    setFormOpen(true);
  };
  useEffect(() => {
    if (panelOpened.current || !user || typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("panel") !== "1") return;
    panelOpened.current = true;
    void openForm();
  }, [user]);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const warn = async (name:string,text:string) => {
      await profileDialog.fire({icon:"warning", title:"Revisá tu perfil", text, confirmButtonText:"Corregir"});
      const field=form.querySelector<HTMLElement>('[name="'+name+'"]');
      field?.scrollIntoView({block:"center"});
      field?.focus({preventScroll:true});
    };
    if (!String(fd.get("displayName")||"").trim()) return warn("displayName","Ingresá el nombre que querés mostrar.");
    if (!fd.getAll("trades").some(v=>String(v).trim())) return warn("trades","Elegí al menos un oficio o escribí otra especialidad.");
    const invalid = form.querySelector<HTMLInputElement>("input:invalid");
    if (invalid) {
      const label=invalid.closest("label")?.textContent?.trim() || "Campo";
      return warn(invalid.name,label+" — "+invalid.validationMessage);
    }
    const avatar=fd.get("avatar");
    if (avatar instanceof File && avatar.size>5*1024*1024) return warn("avatar","La foto de perfil supera los 5 MB. Elegí una imagen más pequeña.");
    if (avatar instanceof File && !avatar.size) fd.delete("avatar");
    const wantsVerification = fd.get("requestVerification") === "true";
    const credentialTitle = String(fd.get("credentialTitle") || "").trim();
    const credentialInstitution = String(
      fd.get("credentialInstitution") || "",
    ).trim();
    const referenceName = String(fd.get("referenceName") || "").trim();
    const referenceContact = String(fd.get("referenceContact") || "").trim();
    const nursing = fd.getAll("trades").some(t => /enfermer/i.test(String(t)));
    const number = String(fd.get("professionalRegistration") || "").trim();
    const publish = fd.get("publishLicense") === "yes";
    const photo = fd.get("proofPhoto");
    fd.delete("proofPhoto");
    const chosen = fd.getAll("trades").map(x=>String(x).trim()).filter(Boolean);
    const specialty = chosen.length===1 ? chosen[0] : String(fd.get("licenseTrade")||"").trim();
    const matched = chosen.find(x=>x.toLowerCase()===specialty.toLowerCase());
    if ((publish && (!/\d/.test(number) || !matched || (nursing && !/enfermer/i.test(matched)))) ||
        (!publish && ((photo instanceof File && photo.size) || nursing || (number && (mine?.publicLicense || number!==mine?.professionalRegistration))))) {
      await profileDialog.fire({icon:"warning",title:"Revisá la matrícula",text:"Para declarar una matrícula, ingresá su número y autorizá su publicación. Si elegiste varios oficios, indicá a cuál corresponde. En enfermería es obligatoria. Para otros oficios podés dejar los campos vacíos y no adjuntar foto."});
      return;
    }
    fd.set("publishLicense",publish?"yes":"no");
    fd.set("licenseTrade",matched||"");

    const invalidEvidence = wantsVerification && (
      (!credentialTitle && !referenceName) ||
      Boolean(credentialTitle) !== Boolean(credentialInstitution) ||
      Boolean(referenceName) !== Boolean(referenceContact) ||
      (nursing && !credentialTitle)
    );
    if (invalidEvidence) {
      await profileDialog.fire({icon:"warning", title:"Faltan datos", text:nursing ? "Completá título e institución. Si agregás una referencia, incluí nombre y contacto."
        : "Indicá título e institución o nombre y contacto de referencia. Completá ambos campos de cada par que uses."});
      return;
    }
    setSaving(true);
    const progress=(title:string)=>{
      void profileDialog.fire({title,text:"Esperá un momento y mantené esta ventana abierta.",
        allowOutsideClick:false,allowEscapeKey:false,showConfirmButton:false,
        didOpen:()=>Swal.showLoading()});
    };
    progress("Guardando tu perfil…");
    if (photo instanceof File && photo.size) {
      try { fd.set("licenseProof",await compressProof(photo)); }
      catch {setSaving(false);await profileDialog.fire({icon:"warning",title:"Revisá la foto",text:"Elegí una imagen JPG, PNG o WebP de hasta 10 MB y recortá el comprobante."});return;}
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(()=>controller.abort(),35000);
    let detail = "";
    let saved = false;
    let created = false;
    let mailAccepted = false;
    try {
    [
      "requestVerification",
      "credentialTitle",
      "credentialInstitution",
      "referenceName",
      "referenceContact",
    ].forEach((k) => fd.delete(k));
    const r = await fetch(`${API}/services/mine`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
      signal: controller.signal,
    });
    if (!r.ok) {
      detail = r.status===401 || r.status===403 ? "Revisá tu sesión y los permisos de tu cuenta."
        : r.status===413 ? "Las fotos son demasiado grandes. Elegí imágenes más pequeñas."
        : r.status===400 || r.status===409 || r.status===422 ? (await r.json().catch(()=>null))?.message || "Revisá los datos ingresados."
        : "El servidor no pudo guardar el perfil. Conservamos los datos del formulario para que puedas volver a intentar.";
      throw Error("profile");
    }
    saved = true;
    if (saved) {
      const profile = await r.json();
      created = profile.profileCreated === true;
      mailAccepted = profile.registrationEmail === "accepted";
      setMine(profile);
    }
    if (r.ok && wantsVerification) {
      progress("Enviando tu solicitud de verificación…");
      const review = await fetch(`${API}/services/mine/verification`, {
        method: "POST",
        signal:controller.signal,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          credentials: credentialTitle
            ? [{ title: credentialTitle, institution: credentialInstitution }]
            : [],
          references: referenceName
            ? [
                {
                  name: referenceName,
                  relationship: "Cliente",
                  contact: referenceContact,
                },
              ]
            : [],
        }),
      });
      if (!review.ok) throw new Error("verification");
    }

    } catch {
      await profileDialog.fire({icon:"error",title:saved ? "Perfil guardado" : "No se pudo confirmar el guardado",
        text:saved ? "No pudimos confirmar la solicitud de verificación. Revisá el estado antes de reenviar." : controller.signal.aborted ? "La respuesta demoró demasiado. Revisá si el perfil se guardó antes de reenviar." : detail || "Revisá tu conexión. Los datos siguen en el formulario."});
      return;
    } finally {
      window.clearTimeout(timeout);
      setSaving(false);
    }
    setFormOpen(false);
    if (created) {
      await profileDialog.fire({icon:"success",title:"Tu perfil profesional se creó correctamente",
        text:mailAccepted?"Te enviamos un correo con el enlace a tu panel.":"Tu perfil quedó guardado. No pudimos confirmar el envío del correo.",
        timer:2600,confirmButtonText:"Ir a mi panel",confirmButtonColor:"#9a3412"});
      window.location.replace("/profile?panel=servicios");
      return;
    }
    await profileDialog.fire({icon:"success",title:"Perfil actualizado",text:"Los cambios se guardaron correctamente.",timer:1800,confirmButtonText:"Aceptar"});
    await load();
  };
  const removeAvatar = async () => {
    const confirmation = await profileDialog.fire({ icon:"warning", title:"¿Eliminar la foto del perfil?", showCancelButton:true, confirmButtonText:"Eliminar", cancelButtonText:"Cancelar", confirmButtonColor:"#f97316", cancelButtonColor:"#123a5a" });
    if (!confirmation.isConfirmed) return;
    const r = await fetch(`${API}/services/mine/avatar`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) setMine((await r.json()).profile);
  };
  const deleteProfile = async () => {
    const confirmation = await profileDialog.fire({ icon:"warning", title:"¿Eliminar el perfil profesional?", text:"También se eliminarán sus opiniones. Esta acción es definitiva.", showCancelButton:true, confirmButtonText:"Eliminar perfil", cancelButtonText:"Cancelar", confirmButtonColor:"#f97316", cancelButtonColor:"#123a5a" });
    if (!confirmation.isConfirmed) return;
    const r = await fetch(`${API}/services/mine`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) {
      setMine(null);
      setFormOpen(false);
      await load();
    }
  };
  return (
    <MainLayout>
      <div className="services-page">
        <section className="services-hero">
          <div>
            <span className="services-kicker">SERVICIOS ROSARIO MARKET</span>
            <h1>Encontrá ayuda confiable cerca tuyo.</h1>
            <p>
              Técnicos, profesionales de salud y personas de cuidado en Rosario,
              con reputación, zona y contacto directo.
            </p>
            <div className="services-search">
              <Search />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="¿Qué necesitás?"
              />
              <input
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void load()}
                placeholder="Barrio o zona"
              />
              <button onClick={() => void load()}>Buscar</button>
            </div>
          </div>
          {user?.role !== "seller" && user?.role !== "admin" ? (
            <button className="provider-cta" onClick={() => void openForm()}>
              <Wrench /> {mine ? "Editar mi perfil" : "Ofrecer mis servicios"}
            </button>
          ) : (
            <p className="provider-account-note">Los servicios se publican desde una cuenta común independiente del negocio.</p>
          )}
        </section>
        {user?.role==="admin" && token && <LicenseAdmin api={API} token={token}/>}
        <section className="service-sections">
          <button
            className={!area ? "active" : ""}
            onClick={() => {
              setArea("");
              setTrade("");
            }}
          >
            Todos
          </button>
          <button
            className={area === "technical" ? "active" : ""}
            onClick={() => {
              setArea("technical");
              setTrade("");
            }}
          >
            <Wrench /> Técnicos y oficios
          </button>
          <button
            className={area === "care" ? "active care" : "care"}
            onClick={() => {
              setArea("care");
              setTrade("");
            }}
          >
            <HeartPulse /> Salud y cuidados
          </button>
        </section>
        <div className="trade-strip">
          <button
            className={!trade ? "active" : ""}
            onClick={() => setTrade("")}
          >
            Todas las especialidades
          </button>
          {(area === "care"
            ? CARE
            : area === "technical"
              ? TRADES
              : [...CARE, ...TRADES]
          ).map((t) => (
            <button
              key={t}
              className={trade === t ? "active" : ""}
              onClick={() => setTrade(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {area === "care" && (
          <section className="care-intro">
            <HeartPulse />
            <div>
              <h2>Cuidado en domicilio, hospitales y clínicas</h2>
              <p>
                Acompañantes terapéuticos, enfermeros/as y cuidadores/as de
                adultos mayores o pacientes. Revisá experiencia, matrícula
                cuando corresponda, referencias, zona y reputación antes de
                contratar.
              </p>
            </div>
          </section>
        )}
        <section className="service-filters">
          <label>
            Sexo
            <select value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">Cualquiera</option>
              <option value="female">Femenino</option>
              <option value="male">Masculino</option>
            </select>
          </label>
          <label>
            Reputación
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
            >
              <option value="">Todas</option>
              <option value="4">4 estrellas o más</option>
              <option value="4.5">4,5 estrellas o más</option>
            </select>
          </label>
          <button
            onClick={() => {
              setQ("");
              setZone("");
              setTrade("");
              setGender("");
              setMinRating("");
              setArea("");
            }}
          >
            Limpiar filtros
          </button>
        </section>
        <section className="trust-row">
          <div>
            <ShieldCheck />
            <b>Perfiles verificables</b>
            <span>Identidad, referencias y formación</span>
          </div>
          <div>
            <MapPin />
            <b>En tu zona</b>
            <span>Barrios y radio de trabajo claros</span>
          </div>
          <div>
            <Clock3 />
            <b>Disponibilidad real</b>
            <span>Programado o atención urgente</span>
          </div>
        </section>
        <div className="services-heading">
          <div>
            <h2>Profesionales disponibles</h2>
            <p>
              Antes de contratar, comprobá las referencias y la matrícula vigente cuando corresponda.
            </p>
          </div>
        </div>
        {loading ? (
          <div className="services-empty">Cargando profesionales…</div>
        ) : loadError ? (
          <div className="services-empty" role="alert">
            <p>No pudimos cargar los profesionales. Conservamos tus filtros.</p>
            <button type="button" className="provider-cta" onClick={()=>void load()}>Reintentar</button>
          </div>
        ) : profiles.length === 0 ? (
          <div className="services-empty">
            <Wrench />
            <h3>Todavía no hay perfiles para esta búsqueda</h3>
            <p>Podés ser el primero en ofrecer este servicio en Rosario.</p>
          </div>
        ) : (
          <div className="provider-grid">
            {profiles.map((p) => (
              <Link
                href={`/servicios/${p._id}`}
                className="provider-card"
                key={p._id}
              >
                <div className="provider-cover">
                  <MarketImage
                    src={p.avatar || p.owner?.avatar || "/assets/offerton.jpg"}
                    alt={p.displayName}
                  />
                  {p.availableNow && (
                    <span className="available">Disponible ahora</span>
                  )}
                </div>
                <div className="provider-body">
                  <div className="provider-name">
                    <h3>{p.displayName}</h3><ProfessionalIdentityBadge id={p._id}/>
                    {p.verificationStatus === "verified" && (
                      <BadgeCheck aria-label="Verificado" />
                    )}
                  </div>
                  <small>{p.verificationStatus === "verified" ? "Experiencia verificada" : p.verificationStatus === "pending" ? "Experiencia en revisión" : "Experiencia sin verificar"}{p.serviceArea === "care" && " · Confirmá las credenciales"}</small>
                  <LicenseLabel profile={p}/>
                  <p className="provider-headline">
                    {p.headline || p.trades.join(" · ")}
                  </p>
                  <div className="trade-tags">
                    {p.trades.slice(0, 3).map((x) => (
                      <span key={x}>{x}</span>
                    ))}
                  </div>
                  <div className="provider-meta">
                    <span>
                      <Star />{" "}
                      {p.rating ? Number(p.rating).toFixed(1) : "Nuevo"}{" "}
                      {p.totalRatings ? `(${p.totalRatings})` : ""}
                    </span>
                    <span>{p.experienceYears} años exp.</span>
                  </div>
                  <div className="provider-location">
                    <MapPin />
                    {p.neighborhoods?.length
                      ? p.neighborhoods.slice(0, 2).join(" · ")
                      : "Rosario"}
                    {p.serviceRadiusKm
                      ? ` · hasta ${p.serviceRadiusKm} km`
                      : ""}
                  </div>
                  {p.serviceArea === "care" && (
                    <div className="care-badge">
                      <HeartPulse /> Domicilio · hospital · clínica
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
        {(relatedLoading || relatedBusinesses.length > 0) && (
          <section style={{ marginTop: 28 }}>
            <div className="services-heading">
              <div>
                <h2>Negocios relacionados cerca</h2>
                <p>Opciones complementarias al servicio que buscaste. No se mezclan con los prestadores.</p>
              </div>
            </div>
            {relatedLoading ? (
              <div className="services-empty">Buscando negocios relacionados cerca…</div>
            ) : (
              <div className="nearby-business-list">
                {relatedBusinesses.map((business) => (
                  <StoreLink href={`/negocio/${business._id}`} className="nearby-business-row" key={business._id}>
                    <MarketImage src={business.logo || "/assets/offerton.jpg"} alt={business.name} />
                    <div className="nearby-business-copy">
                      <b>{business.name}</b><OfficialBadge businessId={business._id}/>
                      <span>{business.categories?.slice(0, 2).join(" · ") || "Negocio relacionado"}</span>
                      <small>
                        <Navigation />
                        {business.distanceLabel || business.address || "Rosario"}
                      </small>
                    </div>
                    <StoreAction/>
                  </StoreLink>
                ))}
              </div>
            )}
          </section>
        )}
        {formOpen && (
          <div
            className="service-modal"
            onMouseDown={(e) =>
              !saving && e.target === e.currentTarget && setFormOpen(false)
            }
          >
            <form className="service-form" noValidate aria-busy={saving} onSubmit={submit}>
              <button
                type="button"
                className="modal-close" disabled={saving}
                onClick={() => setFormOpen(false)}
              >
                <X />
              </button>
              <div className="form-title">
                <img src="/assets/navbarbolsa.png" alt="" />
                <div>
                  <h2>Tu perfil profesional</h2>
                  <p>
                    Completá lo que ayude a una familia a elegirte con
                    confianza.
                  </p>
                </div>
              </div>
              {mine?._id && (
                <div className="profile-manager">
                  <MarketImage
                    src={mine.avatar || "/assets/offerton.jpg"}
                    alt="Avatar actual"
                  />
                  <div>
                    <b>Panel de mi perfil</b>
                    <span>
                      Estado:{" "}
                      {mine.verificationStatus === "verified"
                        ? "Verificado"
                        : mine.verificationStatus === "pending"
                          ? "En revisión"
                          : "Sin verificar"}
                    </span>
                    <span>
                      {mine.active !== false ? "Publicado" : "Pausado"}
                    </span>
                  </div>
                  {mine.avatar && (
                    <button type="button" onClick={() => void removeAvatar()}>
                      Eliminar avatar
                    </button>
                  )}
                </div>
              )}
              <section className="form-section avatar-section">
                <div className="avatar-picker">
                  <MarketImage
                    src={
                      avatarPreview || mine?.avatar || "/assets/offerton.jpg"
                    }
                    alt="Vista previa del avatar"
                  />
                  <label className="avatar-upload">
                    <Camera size={18} />
                    <span>
                      {avatarPreview || mine?.avatar
                        ? "Cambiar foto"
                        : "Elegir foto"}
                    </span>
                    <input
                      name="avatar"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setAvatarPreview(URL.createObjectURL(file));
                      }}
                    />
                  </label>
                </div>
                <div>
                  <h3>Foto profesional</h3>
                  <p>
                    Usá una foto clara de tu rostro. JPG, PNG o WebP de hasta 5
                    MB.
                  </p>
                </div>
              </section>
              <div className="form-section-title">
                <span>1</span>
                <div>
                  <b>Datos principales</b>
                  <small>Lo primero que verán las familias</small>
                </div>
              </div>
              <div className="form-two">
                <label>
                  Nombre para mostrar *
                  <input
                    name="displayName"
                    required
                    defaultValue={mine?.displayName}
                    readOnly={mine?.identityOfficial===true}
                  />
                  {mine?.identityOfficial&&<small>Nombre protegido. Contactá a administración para modificarlo.</small>}
                </label>
                <label>
                  Años de experiencia
                  <input
                    name="experienceYears"
                    type="number"
                    min="0"
                    max="70"
                    defaultValue={mine?.experienceYears || 0}
                  />
                </label>
              </div>
              <div className="form-two">
                <label>
                  Sección
                  <select
                    name="serviceArea"
                    value={profileArea}
                    onChange={(e) => setProfileArea(e.target.value)}
                  >
                    <option value="technical">Técnicos y oficios</option>
                    <option value="care">Salud y cuidados</option>
                    <option value="general">Otros servicios</option>
                  </select>
                </label>
                <label>
                  Sexo (opcional)
                  <select name="gender" defaultValue={mine?.gender || ""}>
                    <option value="">Prefiero no indicarlo</option>
                    <option value="female">Femenino</option>
                    <option value="male">Masculino</option>
                  </select>
                </label>
              </div>
              <fieldset className="specialty-field">
                <legend>Oficios o especialidades *</legend>
                <p>Podés seleccionar más de una.</p>
                <div className="specialty-grid">
                  {(profileArea === "care" ? CARE : TRADES).map((item) => (
                    <label className="specialty-chip" key={item}>
                      <input
                        type="checkbox"
                        name="trades"
                        value={item}
                        defaultChecked={mine?.trades?.includes(item)}
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
                <label>
                  Otra especialidad
                  <input
                    name="trades"
                    placeholder="Escribí otra si no aparece"
                  />
                </label>
              </fieldset>
              <fieldset className="verification-box">
                <legend>Matrícula profesional</legend>
                <p>Obligatoria para enfermería. En otros oficios podés crear un perfil sin matrícula. Esto no habilita a realizar trabajos que exijan una credencial.</p>
                {mine?.licenseStatus==="rejected" && <p>La matrícula no fue aprobada. Revisá los datos antes de volver a enviarla.</p>}
                <label>Número de matrícula
                  <input name="professionalRegistration" maxLength={80} defaultValue={mine?.professionalRegistration||""} placeholder="Número y jurisdicción"/>
                </label>
                <label>Oficio de la matrícula (si seleccionaste varios)
                  <input name="licenseTrade" list="license-trades" maxLength={90} defaultValue={mine?.licenseTrade||""} placeholder="Ej. Electricista"/>
                  <datalist id="license-trades">{[...CARE,...TRADES].map(t=><option key={t} value={t}/>)}</datalist>
                </label>
                <label>Foto del comprobante (opcional)
                  <input name="proofPhoto" type="file" accept="image/jpeg,image/png,image/webp"/>
                </label>
                <p>Mostrá solo nombre, matrícula, entidad y vigencia. Tapá DNI, domicilio, firmas y códigos. Solo administración puede consultar la foto y se elimina al aprobar o rechazar la solicitud.</p>
                <label className="check"><input type="checkbox" name="publishLicense" value="yes" defaultChecked={!!mine?.publicLicense}/> Autorizo a publicar el número y el oficio, y a enviar el comprobante para revisión si lo adjunto.</label>
                <p>Para publicar sin matrícula dejá los campos vacíos y la casilla sin marcar. La revisión de la matrícula es independiente de las referencias.</p>
              </fieldset>
              <div className="form-section-title">
                <span>2</span>
                <div>
                  <b>Presentación y contacto</b>
                  <small>Explicá qué hacés y cómo contactarte</small>
                </div>
              </div>
              <label>
                Presentación breve
                <input
                  name="headline"
                  defaultValue={mine?.headline}
                  placeholder="Instalaciones y reparaciones en Rosario"
                />
              </label>
              <label>
                Contá tu experiencia
                <textarea
                  name="bio"
                  rows={4}
                  defaultValue={mine?.bio}
                  placeholder="Tipos de trabajos, experiencia, forma de trabajar..."
                />
              </label>
              <div className="form-two">
                <label>
                  WhatsApp
                  <input
                    name="whatsapp"
                    defaultValue={mine?.whatsapp}
                    placeholder="341..."
                  />
                </label>
                <label>
                  Teléfono
                  <input name="phone" defaultValue={mine?.phone} />
                </label>
              </div>
              <div className="form-two">
                <label>
                  Contacto preferido
                  <select
                    name="contactPreference"
                    defaultValue={mine?.contactPreference || "both"}
                  >
                    <option value="both">Chat y WhatsApp</option>
                    <option value="chat">Solo chat</option>
                    <option value="whatsapp">Solo WhatsApp</option>
                  </select>
                </label>
                <label>
                  Precio desde (opcional)
                  <input
                    name="startingPrice" step="0.01"
                    type="number"
                    min="0"
                    defaultValue={mine?.startingPrice}
                  />
                </label>
              </div>
              <div className="form-two">
                <label>
                  Modalidad del precio
                  <select
                    name="pricingUnit"
                    defaultValue={mine?.pricingUnit || "visit"}
                  >
                    <option value="hour">Por hora</option>
                    <option value="visit">Por visita</option>
                    <option value="shift">Por turno</option>
                    <option value="day">Por día</option>
                  </select>
                </label>
                <label>
                  Radio de atención (km)
                  <input
                    name="serviceRadiusKm"
                    type="number"
                    min="1"
                    max="40"
                    defaultValue={mine?.serviceRadiusKm || 8}
                  />
                </label>
              </div>
              <label>
                Dirección (opcional)
                <input
                  name="address"
                  defaultValue={mine?.address}
                  placeholder="No se publicará salvo que lo autorices"
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  name="showAddress"
                  value="true"
                  defaultChecked={mine?.showAddress}
                />{" "}
                Mostrar mi dirección públicamente
              </label>
              <label>
                Barrios o zonas
                <input
                  name="neighborhoods"
                  defaultValue={mine?.neighborhoods?.join(", ")}
                  placeholder="Centro, Echesortu, Zona Sur"
                />
              </label>
              <label>
                Horarios
                <input
                  name="schedule"
                  defaultValue={mine?.schedule}
                  placeholder="Lun a sáb 8 a 19 h"
                />
              </label>
              <fieldset className="verification-box">
                <legend>
                  <HeartPulse size={18} /> Opciones de cuidado y salud
                </legend>
                <p>Completalo si atendés pacientes o personas mayores.</p>
                <div className="check-row">
                  <label className="check">
                    <input
                      type="checkbox"
                      name="careSettings"
                      value="home"
                      defaultChecked={mine?.careSettings?.includes("home")}
                    />{" "}
                    Domicilio
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      name="careSettings"
                      value="hospital"
                      defaultChecked={mine?.careSettings?.includes("hospital")}
                    />{" "}
                    Hospital
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      name="careSettings"
                      value="clinic"
                      defaultChecked={mine?.careSettings?.includes("clinic")}
                    />{" "}
                    Clínica
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      name="careSettings"
                      value="overnight"
                      defaultChecked={mine?.careSettings?.includes("overnight")}
                    />{" "}
                    Turno nocturno
                  </label>
                </div>
              </fieldset>
              <div className="check-row">
                <label className="check">
                  <input
                    type="checkbox"
                    name="received"
                    value="true"
                    defaultChecked={mine?.received}
                  />{" "}
                  Tengo título o certificación
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    name="availableNow"
                    value="true"
                    defaultChecked={mine?.availableNow}
                  />{" "}
                  Disponible ahora
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    name="emergencyService"
                    value="true"
                    defaultChecked={mine?.emergencyService}
                  />{" "}
                  Atiendo urgencias
                </label>
              </div>
              <fieldset className="verification-box">
                <legend>
                  <ShieldCheck size={18} /> Verificación de experiencia
                </legend>
                <p>
                  Con autorización de la referencia, completá sus datos o indicá tu formación. Para verificar enfermería incluí título e institución. No compartas información de pacientes.
                </p>
                <div className="form-two">
                  <label>
                    Título, matrícula o curso
                    <input
                      name="credentialTitle"
                      defaultValue={mine?.credentials?.[0]?.title}
                    />
                  </label>
                  <label>
                    Institución
                    <input
                      name="credentialInstitution"
                      defaultValue={mine?.credentials?.[0]?.institution}
                    />
                  </label>
                </div>
                <div className="form-two">
                  <label>
                    Referencia de cliente
                    <input name="referenceName" placeholder="Nombre" />
                  </label>
                  <label>
                    Contacto privado de referencia
                    <input
                      name="referenceContact"
                      placeholder="Teléfono o email"
                    />
                  </label>
                </div>
                <label className="check">
                  <input
                    type="checkbox"
                    name="requestVerification"
                    value="true"
                  />{" "}
                  Enviar estos datos para verificación
                </label>
              </fieldset>
              <button type="submit" className="save-provider" disabled={saving}>
                {saving ? "Guardando…" : "Publicar perfil"}
              </button>
              {mine?._id && (
                <button
                  className="delete-provider"
                  type="button"
                  onClick={() => void deleteProfile()}
                >
                  Eliminar mi perfil profesional
                </button>
              )}
            </form>
          </div>
        )}
      </div>
    </MainLayout>
  );
}
