"use client";
// app/programa-afiliados/page.tsx
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Store, ShoppingBag, ExternalLink, CheckCircle2, Loader2,
  TrendingUp, Users, Wallet, ShieldCheck, ClipboardList, Save, Send,
  RefreshCw, Info,
} from "lucide-react";
import MainLayout from "../componentes/MainLayout";
import { useAuth } from "../context/authContext";
import SellerDashboard from "./SellerDashboard";
import BuyerDashboard from "./BuyerDashboard";
import "../styles/afiliados.css";

// Same-origin: evita que el navegador aplique CORS al flujo de afiliados.
// El proxy de Next reenvía la petición al backend sin modificarlo.
const API = "/api/backend-proxy";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("marketplace_token");
}

type AffiliateRole = "seller" | "user" | "admin";

interface AffiliateStatus {
  role: AffiliateRole;
  name: string;
  businessId: string | null;
  termsVersion: number;
  hasAcceptedTerms: boolean;
  acceptedAt: string | null;
  hasApplication: boolean;
  application: any | null;
}

interface SellerFormState {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  defaultPercentage: string;
  maxAffiliates: string;
  description: string;
}

interface BuyerFormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  province: string;
  socialMedia: string;
  salesExperience: string;
  privacyAccepted: boolean;
}

const EMPTY_SELLER_FORM: SellerFormState = {
  businessName: "",
  contactName: "",
  email: "",
  phone: "",
  defaultPercentage: "",
  maxAffiliates: "",
  description: "",
};

const EMPTY_BUYER_FORM: BuyerFormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  city: "",
  province: "",
  socialMedia: "",
  salesExperience: "",
  privacyAccepted: false,
};

function AffiliateFallbackPanel({
  role,
  name,
  error,
  onRetry,
}: {
  role: AffiliateRole;
  name: string;
  error?: string;
  onRetry: () => void;
}) {
  const isSeller = role === "seller";
  const tabs = isSeller
    ? ["Ofertas", "Solicitudes", "Afiliados", "Pagos"]
    : ["Tiendas", "Solicitudes", "Mis ofertas", "Ganancias"];

  return (
    <MainLayout>
      <div className="affiliate-page affiliate-page-fallback">
        <div className="affiliate-hero">
          <span className="affiliate-hero-icon">
            {isSeller ? <Store size={22} /> : <ShoppingBag size={22} />}
          </span>
          <div>
            <h1 className="affiliate-title">Programa de Afiliados</h1>
            <p className="affiliate-subtitle">
              {isSeller ? `Panel de ${name}` : `Hola ${name}, este es tu panel de afiliado`}
            </p>
          </div>
        </div>

        <div className="affiliate-fallback-tabs" aria-label="Secciones del panel">
          {tabs.map((tab, index) => (
            <span key={tab} className={`affiliate-fallback-tab${index === 0 ? " is-active" : ""}`}>
              {tab}
            </span>
          ))}
        </div>

        <div className="affiliate-card affiliate-empty-panel">
          <div className="affiliate-empty-icon">
            {isSeller ? <Users size={28} /> : <Store size={28} />}
          </div>
          <div className="affiliate-empty-copy">
            <span className="affiliate-empty-kicker">{error ? "Conexión pendiente" : "Panel disponible"}</span>
            <h2>{error ? "No se pudo cargar el panel" : isSeller ? "Todavía no hay afiliados para mostrar" : "Todavía no hay oportunidades para mostrar"}</h2>
            <p>
              {error ? "Volvé a intentar para consultar la información actualizada." : isSeller
                ? "Cuando recibas solicitudes o tengas afiliados activos van a aparecer acá, sin ocultar tu panel."
                : "Cuando haya tiendas, solicitudes u ofertas disponibles van a aparecer acá automáticamente."}
            </p>
          </div>

          {error && (
            <div className="affiliate-soft-warning">
              <Info size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="affiliate-empty-actions">
            <button type="button" className="affiliate-btn affiliate-btn-primary" onClick={onRetry}>
              <RefreshCw size={15} /> Actualizar panel
            </button>
            <Link href="/programa-afiliados/terminos" className="affiliate-btn affiliate-btn-outline">
              <ExternalLink size={14} /> Términos del programa
            </Link>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}

export default function ProgramaAfiliadosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [status, setStatus] = useState<AffiliateStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState("");

  const [termsChecked, setTermsChecked] = useState(false);
  const [acceptingTerms, setAcceptingTerms] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [sellerForm, setSellerForm] = useState<SellerFormState>(EMPTY_SELLER_FORM);
  const [buyerForm, setBuyerForm] = useState<BuyerFormState>(EMPTY_BUYER_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push("/login");
  }, [user, loading, router]);

  const loadStatus = useCallback(async () => {
    const token = getToken();
    if (!token) { setStatusError("Iniciá sesión de nuevo para ver el panel."); setStatusLoading(false); return; }
    setStatusLoading(true);
    setStatusError("");
    try {
      const res = await fetch(`${API}/affiliates/status`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store", signal: AbortSignal.timeout(18000),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !["user","seller","admin"].includes(data.role)) throw new Error(data?.message || "No se pudo actualizar el programa de afiliados");
      const typedData = data as AffiliateStatus;
      setStatus(typedData);
      setTermsAccepted(typedData.hasAcceptedTerms);

      if (typedData.role === "seller" && typedData.application) {
        setSellerForm({
          businessName: typedData.application.businessName || "",
          contactName: typedData.application.contactName || "",
          email: typedData.application.email || "",
          phone: typedData.application.phone || "",
          defaultPercentage: String(typedData.application.defaultPercentage ?? ""),
          maxAffiliates: String(typedData.application.maxAffiliates ?? ""),
          description: typedData.application.description || "",
        });
      }
      if (typedData.role === "user" && typedData.application) {
        setBuyerForm({
          firstName: typedData.application.firstName || "",
          lastName: typedData.application.lastName || "",
          email: typedData.application.email || "",
          phone: typedData.application.phone || "",
          city: typedData.application.city || "",
          province: typedData.application.province || "",
          socialMedia: typedData.application.socialMedia || "",
          salesExperience: typedData.application.salesExperience || "",
          privacyAccepted: !!typedData.application.privacyAccepted,
        });
      }
    } catch (err: any) {
      setStatusError(err.message || "No se pudieron actualizar los datos del programa");
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => { if (user) loadStatus(); }, [user, loadStatus]);

  const handleAcceptTerms = async () => {
    if (!termsChecked || !status || acceptingTerms) return;
    setAcceptingTerms(true);
    setStatusError("");
    try {
      const token = getToken();
      const res = await fetch(`${API}/affiliates/terms/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ role: status.role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo registrar la aceptación");
      setTermsAccepted(true);
    } catch (err: any) {
      setStatusError(err.message || "Error al aceptar los términos y condiciones");
    } finally {
      setAcceptingTerms(false);
    }
  };

  const handleSellerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(submitting || !termsAccepted) return;
    setSubmitting(true);
    setSubmitError("");
    setSubmitSuccess(false);
    try {
      const token = getToken();
      const res = await fetch(`${API}/affiliates/apply/seller`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          businessName: sellerForm.businessName,
          contactName: sellerForm.contactName,
          email: sellerForm.email,
          phone: sellerForm.phone,
          defaultPercentage: Number(sellerForm.defaultPercentage),
          maxAffiliates: Number(sellerForm.maxAffiliates),
          description: sellerForm.description,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo guardar la configuración");
      setSubmitSuccess(true);
      await loadStatus();
    } catch (err: any) {
      setSubmitError(err.message || "Error al guardar la configuración del programa");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuyerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(submitting || !termsAccepted) return;
    if (!buyerForm.privacyAccepted) {
      setSubmitError("Debés aceptar la política de privacidad para continuar");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    setSubmitSuccess(false);
    try {
      const token = getToken();
      const res = await fetch(`${API}/affiliates/apply/buyer`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(buyerForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "No se pudo enviar la solicitud");
      setSubmitSuccess(true);
      await loadStatus();
    } catch (err: any) {
      setSubmitError(err.message || "Error al enviar la solicitud de afiliado");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user || statusLoading) {
    return (
      <MainLayout>
        <div className="affiliate-loading">
          <Loader2 size={22} className="affiliate-spin" />
          <span>Cargando programa de afiliados…</span>
        </div>
      </MainLayout>
    );
  }

  const fallbackRole: AffiliateRole = user.role === "seller" || user.role === "admin" ? user.role : "user";

  if (statusError && !status) {
    return (
      <AffiliateFallbackPanel
        role={fallbackRole}
        name={user.name || "Rosario Market"}
        error={statusError}
        onRetry={loadStatus}
      />
    );
  }

  if (!status) {
    return (
      <AffiliateFallbackPanel
        role={fallbackRole}
        name={user.name || "Rosario Market"}
        onRetry={loadStatus}
      />
    );
  }

  if (status.role === "admin") {
    return (
      <MainLayout>
        <div className="affiliate-page">
          <div className="affiliate-card">
            <h1 className="affiliate-title">Administración Programa de Afiliados</h1>
            <p className="affiliate-subtitle">
              El panel de administración (contenidos por rol y versiones de TyC) se gestiona desde otra sección.
            </p>
          </div>
        </div>
      </MainLayout>
    );
  }

  const isSeller = status.role === "seller";
  const isOnboarded = termsAccepted && status.hasApplication;

  if (isOnboarded) {
    return (
      <MainLayout>
        <div className="affiliate-page">
          <div className="affiliate-hero">
            <span className="affiliate-hero-icon">
              {isSeller ? <Store size={22} /> : <ShoppingBag size={22} />}
            </span>
            <div>
              <h1 className="affiliate-title">Programa de Afiliados</h1>
              <p className="affiliate-subtitle">
                {isSeller ? `Panel de ${status.name}` : `Hola ${status.name}, estas son tus oportunidades`}
              </p>
            </div>
          </div>
          {isSeller ? (
            <SellerDashboard businessName={status.name} />
          ) : (
            <BuyerDashboard buyerName={status.name} />
          )}
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="affiliate-page">
        <div className="affiliate-hero">
          <span className="affiliate-hero-icon">
            {isSeller ? <Store size={22} /> : <ShoppingBag size={22} />}
          </span>
          <div>
            <h1 className="affiliate-title">Bienvenido {status.name}</h1>
            <p className="affiliate-subtitle">
              {isSeller
                ? "Invitá personas a vender tus productos y pagales únicamente por ventas confirmadas."
                : "Ganá dinero promocionando productos de las tiendas que quieras."}
            </p>
          </div>
        </div>

        {isSeller ? (
          <div className="affiliate-card">
            <h2 className="affiliate-section-title">Cómo funciona</h2>
            <div className="affiliate-benefits">
              <div className="affiliate-benefit">
                <TrendingUp size={16} />
                <span>Sumás vendedores externos que promocionan tus productos sin costo fijo.</span>
              </div>
              <div className="affiliate-benefit">
                <Users size={16} />
                <span>Vos decidís quién entra a tu programa y cuántos afiliados aceptás.</span>
              </div>
              <div className="affiliate-benefit">
                <Wallet size={16} />
                <span>Solo pagás comisión por ventas confirmadas, nunca por clics o visitas.</span>
              </div>
            </div>
            <div className="affiliate-note">
              <ShieldCheck size={14} />
              <span>
                Rosario Market registra la actividad del programa. El pago de comisiones se realiza directamente entre el negocio y el afiliado.
              </span>
            </div>
          </div>
        ) : (
          <div className="affiliate-card">
            <h2 className="affiliate-section-title">Cómo funciona</h2>
            <div className="affiliate-benefits">
              <div className="affiliate-benefit">
                <Wallet size={16} />
                <span>Ganás dinero promocionando productos de las tiendas que te acepten.</span>
              </div>
              <div className="affiliate-benefit">
                <Users size={16} />
                <span>Cada tienda decide si aprueba tu solicitud, y podés trabajar para varias a la vez.</span>
              </div>
              <div className="affiliate-benefit">
                <ClipboardList size={16} />
                <span>Tendrás un panel con tus ventas, comisiones, historial, pagos e incentivos.</span>
              </div>
            </div>
            <div className="affiliate-note">
              <ShieldCheck size={14} />
              <span>
                Cada negocio paga directamente sus comisiones por ventas confirmadas. Rosario Market registra y organiza la información del programa.
              </span>
            </div>
          </div>
        )}

        <div className="affiliate-card">
          <h2 className="affiliate-section-title">Términos del Programa de Afiliados</h2>
          <Link href="/programa-afiliados/terminos" target="_blank" className="affiliate-terms-link">
            <ExternalLink size={13} /> Leer términos específicos del programa
          </Link>

          {termsAccepted ? (
            <div className="affiliate-accepted-badge">
              <CheckCircle2 size={15} />
              <span>Ya aceptaste los Términos y Condiciones del Programa de Afiliados.</span>
            </div>
          ) : (
            <>
              <p className="affiliate-terms-declaration">
                Declaro haber leído los términos específicos del Programa de Afiliados y aceptarlos en su totalidad.
              </p>
              <label className="affiliate-checkbox">
                <input
                  type="checkbox"
                  checked={termsChecked}
                  onChange={(e) => setTermsChecked(e.target.checked)}
                />
                <span>He leído y acepto los Términos del Programa de Afiliados.</span>
              </label>

              {statusError && <p className="affiliate-error-text">{statusError}</p>}

              <button
                type="button"
                className="affiliate-btn affiliate-btn-primary"
                disabled={!termsChecked || acceptingTerms}
                onClick={handleAcceptTerms}
              >
                {acceptingTerms ? (
                  <><Loader2 size={15} className="affiliate-spin" /> Guardando…</>
                ) : (
                  "Aceptar y continuar"
                )}
              </button>
            </>
          )}
        </div>

        {termsAccepted && (
          <div className="affiliate-card">
            <h2 className="affiliate-section-title">
              {isSeller ? "Configurá tu programa de afiliados" : "Solicitud de afiliado"}
            </h2>

            {submitSuccess && (
              <div className="affiliate-accepted-badge">
                <CheckCircle2 size={15} />
                <span>
                  {isSeller
                    ? "Tu configuración se guardó correctamente."
                    : "Tu solicitud se envió correctamente."}
                </span>
              </div>
            )}
            {submitError && <p className="affiliate-error-text">{submitError}</p>}

            {isSeller ? (
              <form className="affiliate-form" onSubmit={handleSellerSubmit}>
                <div className="affiliate-field">
                  <label>Nombre del negocio</label>
                  <input value={sellerForm.businessName} onChange={(e) => setSellerForm((p) => ({ ...p, businessName: e.target.value }))} required />
                </div>
                <div className="affiliate-field">
                  <label>Persona responsable</label>
                  <input value={sellerForm.contactName} onChange={(e) => setSellerForm((p) => ({ ...p, contactName: e.target.value }))} required />
                </div>
                <div className="affiliate-field-grid">
                  <div className="affiliate-field">
                    <label>Email</label>
                    <input type="email" value={sellerForm.email} onChange={(e) => setSellerForm((p) => ({ ...p, email: e.target.value }))} required />
                  </div>
                  <div className="affiliate-field">
                    <label>Teléfono</label>
                    <input value={sellerForm.phone} onChange={(e) => setSellerForm((p) => ({ ...p, phone: e.target.value }))} required />
                  </div>
                </div>
                <div className="affiliate-field-grid">
                  <div className="affiliate-field">
                    <label>Porcentaje por defecto (%)</label>
                    <input type="number" step="0.01" min={0} max={100} value={sellerForm.defaultPercentage} onChange={(e) => setSellerForm((p) => ({ ...p, defaultPercentage: e.target.value }))} required />
                  </div>
                  <div className="affiliate-field">
                    <label>Cantidad máxima de afiliados</label>
                    <input type="number" step={1} min={1} value={sellerForm.maxAffiliates} onChange={(e) => setSellerForm((p) => ({ ...p, maxAffiliates: e.target.value }))} required />
                  </div>
                </div>
                <div className="affiliate-field">
                  <label>Descripción del programa</label>
                  <textarea rows={4} value={sellerForm.description} onChange={(e) => setSellerForm((p) => ({ ...p, description: e.target.value }))} required />
                </div>
                <button type="submit" className="affiliate-btn affiliate-btn-primary" disabled={submitting}>
                  {submitting ? <><Loader2 size={15} className="affiliate-spin" /> Guardando…</> : <><Save size={15} /> Guardar</>}
                </button>
              </form>
            ) : (
              <form className="affiliate-form" onSubmit={handleBuyerSubmit}>
                <div className="affiliate-field-grid">
                  <div className="affiliate-field">
                    <label>Nombre</label>
                    <input value={buyerForm.firstName} onChange={(e) => setBuyerForm((p) => ({ ...p, firstName: e.target.value }))} required />
                  </div>
                  <div className="affiliate-field">
                    <label>Apellido</label>
                    <input value={buyerForm.lastName} onChange={(e) => setBuyerForm((p) => ({ ...p, lastName: e.target.value }))} required />
                  </div>
                </div>
                <div className="affiliate-field-grid">
                  <div className="affiliate-field">
                    <label>Email</label>
                    <input type="email" value={buyerForm.email} onChange={(e) => setBuyerForm((p) => ({ ...p, email: e.target.value }))} required />
                  </div>
                  <div className="affiliate-field">
                    <label>Teléfono</label>
                    <input value={buyerForm.phone} onChange={(e) => setBuyerForm((p) => ({ ...p, phone: e.target.value }))} required />
                  </div>
                </div>
                <div className="affiliate-field-grid">
                  <div className="affiliate-field">
                    <label>Ciudad</label>
                    <input value={buyerForm.city} onChange={(e) => setBuyerForm((p) => ({ ...p, city: e.target.value }))} required />
                  </div>
                  <div className="affiliate-field">
                    <label>Provincia</label>
                    <input value={buyerForm.province} onChange={(e) => setBuyerForm((p) => ({ ...p, province: e.target.value }))} required />
                  </div>
                </div>
                <div className="affiliate-field">
                  <label>Redes sociales (opcional)</label>
                  <input value={buyerForm.socialMedia} onChange={(e) => setBuyerForm((p) => ({ ...p, socialMedia: e.target.value }))} />
                </div>
                <div className="affiliate-field">
                  <label>Experiencia en ventas (opcional)</label>
                  <textarea rows={3} value={buyerForm.salesExperience} onChange={(e) => setBuyerForm((p) => ({ ...p, salesExperience: e.target.value }))} />
                </div>
                <label className="affiliate-checkbox">
                  <input type="checkbox" checked={buyerForm.privacyAccepted} onChange={(e) => setBuyerForm((p) => ({ ...p, privacyAccepted: e.target.checked }))} />
                  <span>Acepto la política de privacidad.</span>
                </label>
                <button type="submit" className="affiliate-btn affiliate-btn-primary" disabled={submitting || !buyerForm.privacyAccepted}>
                  {submitting ? <><Loader2 size={15} className="affiliate-spin" /> Enviando…</> : <><Send size={15} /> Enviar solicitud</>}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </MainLayout>
  );
}