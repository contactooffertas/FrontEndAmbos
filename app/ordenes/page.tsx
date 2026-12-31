"use client";
import {CourierLink} from "../componentes/CourierUI";
import OrderTicket from "../componentes/OrderTicket";
import { removeHistory } from "../componentes/removeHistory";
// deploy-retry-2026-09-11

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import MainLayout from "../componentes/MainLayout";
import { useAuth } from "../context/authContext";
import "../styles/ordenes.css";
import PaymentSettingsPanel from "../componentes/PaymentSettingsPanel";
import {
  Package, Clock, Truck, CheckCircle, RotateCcw, Bell, RefreshCw, Trash2, Star,
  ShieldCheck, XCircle,
} from "lucide-react";

const API = "https://new-backend-lovat.vercel.app/api";

interface OrderItem {
  productId: string; name: string; quantity: number; price: number;
}

interface RatingData {
  rating: number | null; comment: string; ratedAt: string | null;
}

interface SellerOrder {
  deliveryMode?: string|null;
  _id: string;
  date?: string | null;
  total?: number | null;
  status?: string | null;
  businessName?: string;
  businessPhone?: string;
  buyer?: {
    _id?: string;
    name?: string;
    email?: string;
    avatar?: string;
    buyerRating?: number | null;
    buyerTotalRatings?: number | null;
  } | null;
  items?: OrderItem[] | null;
  buyerRating?:  RatingData | null;
  sellerRating?: RatingData | null;
  needsDeliveryReview?: boolean;
  deliveryReviewRequestedAt?: string | null;
  payment?: {
    method?: "direct" | "bna" | "santafe" | "mercadopago";
    status?: "unpaid" | "pending" | "verifying" | "paid" | "rejected" | "refunded";
    refundStatus?: "none" | "requested" | "refunded";
    initiatedAt?: string | null;
    returnedAt?: string | null;
    confirmedAt?: string | null;
  } | null;
}

const STATUS_LABELS: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending:   { label: "Pendiente",  color: "#f59e0b", icon: <Clock size={14} /> },
  confirmed: { label: "Confirmado", color: "#3b82f6", icon: <CheckCircle size={14} /> },
  shipped:   { label: "Enviado",    color: "#0ea5e9", icon: <Truck size={14} /> },
  delivered: { label: "Venta terminada", color: "#10b981", icon: <CheckCircle size={14} /> },
  returned:  { label: "Devuelto",   color: "#ef4444", icon: <RotateCcw size={14} /> },
};

type FilterTab = "all" | "pending" | "shipped" | "delivered" | "returned";

// ── Star picker ───────────────────────────────────────────────────────────────
function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="star-picker">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          className={`star-btn${n <= (hover || value) ? " active" : ""}`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
        >
          <Star size={24} fill={n <= (hover || value) ? "#f59e0b" : "none"} />
        </button>
      ))}
      {value > 0 && (
        <span className="star-label">{["", "Muy malo", "Malo", "Regular", "Bueno", "Excelente"][value]}</span>
      )}
    </div>
  );
}

// ── Bloque para calificar al comprador ────────────────────────────────────────
function RateBuyerBlock({
  order,
  token,
  onRated,
}: {
  order: SellerOrder;
  token: string | null;
  onRated: (orderId: string, data: RatingData) => void;
}) {
  const [rating,  setRating]  = useState(0);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  // Ya calificó
  if (order.buyerRating?.rating) {
    return (
      <div className="rate-block rate-block--done rate-block--buyer">
        <div className="rate-block-done-stars">
          {[1,2,3,4,5].map(n => (
            <Star key={n} size={16} fill={n <= (order.buyerRating?.rating ?? 0) ? "#60a5fa" : "none"} color={n <= (order.buyerRating?.rating ?? 0) ? "#60a5fa" : "#374151"} />
          ))}
        </div>
        <p className="rate-block-done-text">
          Calificaste a este comprador con <strong>{order.buyerRating.rating}/5</strong>
        </p>
        {order.buyerRating.comment && (
          <p className="rate-block-done-comment">"{order.buyerRating.comment}"</p>
        )}
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!rating) { setError("Seleccioná una calificación"); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API}/orders/${order._id}/rate-buyer`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ rating, comment }),
      });
      if (res.ok) {
        onRated(order._id, { rating, comment, ratedAt: new Date().toISOString() });
      } else {
        const d = await res.json();
        setError(d.message || "Error al calificar");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rate-block rate-block--buyer">
      <div className="rate-block-header">
        <span className="rate-block-icon">👤</span>
        <div>
          <p className="rate-block-title">Calificar a {order.buyer?.name || "el comprador"}</p>
          <p className="rate-block-subtitle">¿Cómo fue la experiencia con este comprador?</p>
        </div>
      </div>

      {/* Reputación actual del comprador */}
      {(order.buyer?.buyerTotalRatings ?? 0) > 0 && (
        <div className="rate-block-current">
          <Star size={13} fill="#60a5fa" color="#60a5fa" />
          <span>Reputación actual: <strong>{order.buyer?.buyerRating?.toFixed(1)}</strong> ({order.buyer?.buyerTotalRatings} calificaciones)</span>
        </div>
      )}

      <StarPicker value={rating} onChange={setRating} />

      <textarea
        className="rate-block-textarea"
        placeholder="Comentario opcional (ej: pagó rápido, buen comprador...)"
        value={comment}
        onChange={e => setComment(e.target.value)}
        rows={2}
      />

      {error && <p className="rate-block-error">{error}</p>}

      <button
        className={`rate-block-btn rate-block-btn--buyer${!rating ? " disabled" : ""}`}
        onClick={handleSubmit}
        disabled={!rating || loading}
      >
        {loading ? "Enviando..." : "Calificar comprador"}
      </button>
    </div>
  );
}

function PaymentStatusBox({
  order,
  onRefresh,
}: {
  order: SellerOrder;
  onRefresh: () => void;
}) {
  const payment = order.payment;
  if (!payment || payment.method === "direct") {
    return (
      <div style={{ marginTop: 10, padding: "9px 11px", borderRadius: 10, background: "#f8fafc", color: "#64748b", fontSize: 12 }}>
        Trato directo: el pago se coordina con el comprador.
      </div>
    );
  }

  const providerLabel = payment.method === "bna" ? "BNA +Pagos Nación" : payment.method === "santafe" ? "Banco Santa Fe / PlusPagos" : "Mercado Pago";
  const states: Record<string, { label: string; bg: string; color: string }> = {
    pending: { label: "Pago iniciado", bg: "#fff7ed", color: "#c2410c" },
    verifying: { label: "Esperando verificación", bg: "#eff6ff", color: "#1d4ed8" },
    paid: { label: "Pago confirmado", bg: "#ecfdf5", color: "#047857" },
    rejected: { label: "Pago no acreditado", bg: "#fef2f2", color: "#b91c1c" },
    refunded: { label: "Pago devuelto", bg: "#f8fafc", color: "#475569" },
    unpaid: { label: "Sin pago", bg: "#f8fafc", color: "#64748b" },
  };
  const state = states[payment.status || "unpaid"] || states.unpaid;
  const token = typeof window !== "undefined" ? localStorage.getItem("marketplace_token") : null;

  const action = async (kind: "confirm" | "reject" | "refunded") => {
    const Swal = (await import("sweetalert2")).default;
    const texts = {
      confirm: "Antes de confirmar, abrí tu banco o Mercado Pago y comprobá que el dinero realmente figure acreditado. No te guíes por capturas, comprobantes de WhatsApp ni mensajes del comprador.",
      reject: "Marcá como no acreditado solo si comprobaste que el pago no ingresó.",
      refunded: "Rosario Market no devuelve el dinero. Marcá esto solo después de hacer el reintegro en el proveedor.",
    };
    const ask = await Swal.fire({
      icon: kind === "confirm" ? "question" : "warning",
      title: kind === "confirm" ? "¿El dinero ya está en tu cuenta?" : kind === "reject" ? "¿Pago no acreditado?" : "¿Devolución realizada?",
      text: texts[kind],
      showCancelButton: true,
      confirmButtonText: kind === "confirm" ? "Sí, lo verifiqué en mi cuenta" : "Confirmar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: kind === "confirm" ? "#16a34a" : "#ef4444",
    });
    if (!ask.isConfirmed) return;

    const res = await fetch(`${API}/orders/${order._id}/payment/${kind}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      await Swal.fire({ icon: "error", title: data.message || "No se pudo actualizar el pago" });
      return;
    }
    onRefresh();
  };

  return (
    <div style={{ marginTop: 10, border: "1px solid #e5e7eb", borderRadius: 12, padding: 11, background: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 11, color: "#64748b" }}>{providerLabel}</div>
          <div style={{ fontSize: 12, fontWeight: 900, color: state.color }}>{state.label}</div>
        </div>
        <div style={{ background: state.bg, color: state.color, borderRadius: 99, padding: "5px 9px", fontSize: 10, fontWeight: 900 }}>
          {payment.status === "paid" ? <ShieldCheck size={12} style={{ verticalAlign: "middle", marginRight: 4 }} /> : null}
          {state.label}
        </div>
      </div>

      {payment.status !== "paid" && payment.status !== "refunded" && (
        <p style={{ margin: "8px 0 0", fontSize: 11, color: "#64748b", lineHeight: 1.45 }}>
          Antes de enviar, abrí tu banco o Mercado Pago y comprobá que el dinero figure realmente acreditado en tu cuenta. No aceptes como confirmación capturas, comprobantes por WhatsApp ni mensajes del comprador.
        </p>
      )}

      {payment.status === "verifying" && (
        <div style={{ display: "flex", gap: 7, marginTop: 9, flexWrap: "wrap" }}>
          <button onClick={() => action("confirm")} style={{ border: 0, borderRadius: 8, padding: "7px 10px", background: "#16a34a", color: "#fff", fontWeight: 800, cursor: "pointer", fontSize: 11 }}>
            Ya vi el dinero en mi cuenta
          </button>
          <button onClick={() => action("reject")} style={{ border: "1px solid #fecaca", borderRadius: 8, padding: "7px 10px", background: "#fff", color: "#b91c1c", fontWeight: 800, cursor: "pointer", fontSize: 11 }}>
            No acreditado
          </button>
        </div>
      )}

      {payment.refundStatus === "requested" && payment.status === "paid" && (
        <div style={{ marginTop: 9, background: "#fff7ed", borderRadius: 9, padding: 9, fontSize: 11, color: "#9a3412" }}>
          El comprador solicitó devolución. Procesá el reintegro en {providerLabel} y después registralo acá.
          <div><button onClick={() => action("refunded")} style={{ marginTop: 7, border: 0, borderRadius: 7, padding: "6px 9px", background: "#f97316", color: "#fff", fontWeight: 800, cursor: "pointer", fontSize: 10 }}>Marcar reintegro realizado</button></div>
        </div>
      )}
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────
export default function OrdenesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [orders,      setOrders]      = useState<SellerOrder[]>([]);
  const [fetching,    setFetching]    = useState(true);
  const [dispatching, setDispatching] = useState<string | null>(null);
  const [newOrderIds, setNewOrderIds] = useState<Set<string>>(new Set());
  const [filterTab,   setFilterTab]   = useState<FilterTab>("all");

  const prevOrderIds = useRef<Set<string>>(new Set());
  const token = typeof window !== "undefined" ? localStorage.getItem("marketplace_token") : null;

  useEffect(() => {
    if (!loading && !user) router.push("/login");
  }, [user, loading]);

  const fetchOrders = async (silent = false) => {
    if (!silent) setFetching(true);
    try {
      const res = await fetch(`${API}/orders/seller`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const raw = await res.json();
      const data: SellerOrder[] = Array.isArray(raw)
        ? raw.filter((o:any) => o && o._id).map((o:any) => ({
            ...o,
            _id: String(o._id),
            status: typeof o.status === "string" ? o.status : "pending",
            total: Number.isFinite(Number(o.total)) ? Number(o.total) : 0,
            date: o.date || o.createdAt || null,
            buyer: o.buyer && typeof o.buyer === "object" ? o.buyer : null,
            items: Array.isArray(o.items) ? o.items : [],
          }))
        : [];
      setOrders(data);

      // Abrir esta pantalla equivale a leer las notificaciones de pedidos.
      if(!document.hidden && data.some(o=>!(o as SellerOrder & {sellerSeenAt?:string}).sellerSeenAt)) { await fetch(`${API}/orders/seller/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);
      window.dispatchEvent(new Event("rm-orders-read")); }

      const incoming = new Set(data.map(o => o._id));
      const isNew    = new Set<string>();
      incoming.forEach(id => { if (!prevOrderIds.current.has(id)) isNew.add(id); });
      if (isNew.size > 0 && prevOrderIds.current.size > 0) {
        setNewOrderIds(isNew);
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          new Notification("📦 Nueva orden recibida", {
            body: `Tenés ${isNew.size} pedido${isNew.size > 1 ? "s" : ""} nuevo${isNew.size > 1 ? "s" : ""}`,
          });
        }
      }
      prevOrderIds.current = incoming;
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    fetchOrders();
    const interval = setInterval(() => fetchOrders(true), 5000);
    const refresh = () => void fetchOrders(true);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [user]);

  const handleShip = async (orderId: string,accept=false) => {
    setDispatching(orderId);
    try {
      const res = await fetch(`${API}/orders/${orderId}/${accept?"accept":"ship"}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      const Swal = (await import("sweetalert2")).default;
      if (res.ok) {
        setOrders(prev => prev.map(o => o._id === orderId ? { ...o, status: accept?"confirmed":"shipped" } : o));
        setNewOrderIds(prev => { const n = new Set(prev); n.delete(orderId); return n; });
        await Swal.fire({ icon: "success", title: accept?"Pedido aceptado":"Pedido despachado", text:data.pushAccepted?"El servicio de notificaciones aceptó el aviso al comprador.":"El cambio quedó en Mis compras. No se pudo confirmar el envío de la notificación al dispositivo.", timer: 4800, showConfirmButton: false });
      } else {
        await Swal.fire({ icon: "error", title: accept?"No se pudo aceptar":"No se pudo despachar", text: data.message || "Intentá nuevamente." });
      }
    } catch {
      const Swal = (await import("sweetalert2")).default;
      await Swal.fire({ icon: "error", title: "Sin conexión", text: "No se pudo actualizar el pedido." });
    } finally {
      setDispatching(null);
    }
  };

  const requestDeliveryReview = async (orderId: string) => {
    const res = await fetch(`${API}/orders/${orderId}/request-delivery-review`, {
      method: "PATCH", headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    const Swal = (await import("sweetalert2")).default;
    if (!res.ok) return void Swal.fire({ icon: "error", text: data.message || "No se pudo solicitar la revisión" });
    setOrders(prev => prev.map(o => o._id === orderId ? {
      ...o, needsDeliveryReview: true, deliveryReviewRequestedAt: data.deliveryReviewRequestedAt,
    } : o));
    await Swal.fire({ icon: "info", text: "Registramos que falta confirmar la entrega. Contactá al comprador para saber si recibió el producto." });
  };

  const handleDelete = async (orderId: string) => {
    if (await removeHistory(API, token, orderId, "seller")) {
      setOrders(prev => prev.filter(o => o._id !== orderId));
    }
  };

  // Actualiza buyerRating localmente tras calificar
  const handleBuyerRated = (orderId: string, data: RatingData) => {
    setOrders(prev =>
      prev.map(o => o._id === orderId ? { ...o, buyerRating: data } : o)
    );
  };

  if (loading || !user) return null;

  const pendingCount = orders.filter(o => (o.status || "pending") === "pending").length;

  const FILTER_TABS: { id: FilterTab; label: string }[] = [
    { id: "all",       label: `Todos (${orders.length})` },
    { id: "pending",   label: `Pendientes (${orders.filter(o => (o.status || "pending") === "pending").length})` },
    { id: "shipped",   label: `Enviados (${orders.filter(o => (o.status || "pending") === "shipped").length})` },
    { id: "delivered", label: `Entregados (${orders.filter(o => (o.status || "pending") === "delivered").length})` },
    { id: "returned",  label: `Devueltos (${orders.filter(o => (o.status || "pending") === "returned").length})` },
  ];

  const filtered = filterTab === "all" ? orders : orders.filter(o => o.status === filterTab);

  return (
    <MainLayout>
      <div className="ordenes-page">

        {/* Header */}
        <div className="ordenes-header">
          <div className="ordenes-header-icon"><Package size={22} color="#fff" /></div>
          <div>
            <h1 className="ordenes-header-title">Panel comercial</h1>
            <p className="ordenes-header-sub">{orders.length} pedido{orders.length !== 1 ? "s" : ""} en total</p>
          </div>
          {pendingCount > 0 && (
            <div className="ordenes-pending-badge">
              <Bell size={15} color="#f97316" />
              <span>{pendingCount} pendiente{pendingCount !== 1 ? "s" : ""}</span>
            </div>
          )}
          <button className="ordenes-refresh-btn" onClick={() => fetchOrders()}>
            <RefreshCw size={13} /> Actualizar
          </button>
        </div>

        <SalesSummary orders={orders}/>
        <PaymentSettingsPanel token={token} />

        {/* Filtros */}
        <div className="ordenes-tabs">
          {FILTER_TABS.map(t => (
            <button
              key={t.id}
              className={`ordenes-tab${filterTab === t.id ? " active" : ""}`}
              onClick={() => setFilterTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Contenido */}
        {fetching ? (
          <div className="ordenes-loading">
            <div className="ordenes-spinner" />
            <p>Cargando órdenes...</p>
          </div>
        ) : filtered.length === 0 ? (
<div className="ordenes-empty">
  <Package size={52} strokeWidth={1} />
  <h3>
    {filterTab === "all"
      ? "Sin pedidos aún"
      : "Sin pedidos en esta categoría"}
  </h3>
  <p>
    {filterTab === "all"
      ? "Cuando alguien compre tus productos, aparecerán acá."
      : "Probá con otro filtro."}
  </p>

  <div style={{ marginTop: "1rem", textAlign: "left" }}>
    <p style={{ fontWeight: 700, marginBottom: "0.5rem" }}>
      Información importante sobre el envío:
    </p>
    <ul style={{ paddingLeft: "1.2rem", fontSize: "0.9rem", lineHeight: "1.6" }}>
      <li>El envío se arregla directamente entre el vendedor (vos) y el comprador.</li>
      <li>El comprador debe contactarte primero para coordinar costos y detalles.</li>
      <li>Es fundamental que hayas cargado correctamente tu número de celular.</li>
      <li>Los costos y demás condiciones de entrega se definen por WhatsApp.</li>
    </ul>
  </div>
</div>
        ) : (
          <div className="ordenes-list">
            {filtered.map(order => {
              const status = order.status || "pending";
              const si    = STATUS_LABELS[status] || STATUS_LABELS.pending;
              const isNew = newOrderIds.has(order._id);
              return (
                <div key={order._id} className={`orden-card${isNew ? " is-new" : ""}`}>

                  {/* Cabecera */}
                  <div className="orden-card-head">
                    <div>
                      {isNew && <div className="orden-new-badge">🔔 NUEVO</div>}
                      <p className="orden-id">#{order._id.slice(-8).toUpperCase()}</p>
                      <p className="orden-buyer">{order.buyer?.name || "Comprador"}</p>
                      <p className="orden-meta">
                        {order.buyer?.email}{order.buyer?.email ? " · " : ""}
                        {order.date ? new Date(order.date).toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" }) : "Sin fecha"}
                      </p>
                      {/* Reputación comprador en cabecera */}
                      {(order.buyer?.buyerTotalRatings ?? 0) > 0 && (
                        <div className="orden-buyer-rep">
                          <Star size={11} fill="#60a5fa" color="#60a5fa" />
                          <span>{order.buyer?.buyerRating?.toFixed(1)} reputación ({order.buyer?.buyerTotalRatings} opiniones)</span>
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="orden-status-badge" style={{ background: `${si.color}18`, color: si.color }}>
                        {si.icon} {si.label}
                      </div>
                      {(status === "delivered" || status === "returned") && (
                        <button className="btn-borrar-orden" onClick={() => handleDelete(order._id)} aria-label="Quitar venta de mi historial" title="Quitar de mi historial">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <OrderTicket order={order} sale />
                  {["pending","confirmed","shipped"].includes(status)&&<CourierLink orderId={order._id} seller mode={order.deliveryMode}/>}
                  {status === "shipped" && <p>Cuando el comprador confirme la entrega, vas a poder calificar la operación.</p>}
                  <PaymentStatusBox order={order} onRefresh={() => fetchOrders(true)} />

                  {/* Acciones según estado */}
                  <div className="orden-actions">
                        {(status === "pending" || status === "confirmed") && (
                      <>
                        {status==="pending"&&<button type="button" disabled={!!dispatching} onClick={()=>handleShip(order._id,true)} style={{border:0,borderRadius:12,background:"#ff7915",color:"#102941",fontWeight:800,padding:"12px 16px",minHeight:46,cursor:"pointer"}}>Aceptar pedido</button>}
                        <button
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            backgroundColor: "#102e49",
                            color: "#fff",
                            border: "none",
                            padding: "8px 14px",
                            borderRadius: "6px",
                            cursor: "pointer",
                            fontSize: "14px",
                            fontWeight: "500",
                            opacity: dispatching === order._id ? 0.7 : 1,
                          }}
                          onClick={() => handleShip(order._id)}
                          disabled={!!dispatching || (!!order.payment?.method && order.payment.method !== "direct" && order.payment.status !== "paid")}>
                          <Truck size={15} />
                          {dispatching === order._id
                            ? "Despachando..."
                            : (!!order.payment?.method && order.payment.method !== "direct" && order.payment.status !== "paid")
                              ? "Esperando pago"
                              : "Despachar pedido"}
                        </button>
                        <p
                          style={{
                            marginTop: "8px",
                            backgroundColor: "#fff3cd",
                            color: "#856404",
                            padding: "8px 10px",
                            borderRadius: "6px",
                            fontSize: "13px",
                            fontWeight: "500",
                          }}>
                          ⚠️ Antes de despachar el pedido, asegurate de arreglar
                          el gasto de envío y todos los detalles logísticos con
                          el comprador, ya tiene tu numero de whatsapp si lo cargaste correctamente o contactalo por mail que esta debajo de su nombre.
                        </p>
                      </>
                    )}
                    {status === "delivered" && (
                      <p className="orden-delivered-msg">
                        ✅ Venta terminada — calificar al comprador es opcional y privado
                      </p>
                    )}
                    {status === "shipped" && (
                      <div className="orden-delivered-msg" style={{ color: "#0369a1", background: "#e0f2fe" }}>
                        🚚 Pedido despachado — esperando la confirmación del comprador.
                        {order.needsDeliveryReview && <p role="status" style={{ color: "#b45309" }}>⚠️ Entrega pendiente de revisión. Puede que el comprador aún no lo haya recibido o no haya vuelto a entrar.</p>}
                        {order.needsDeliveryReview && !order.deliveryReviewRequestedAt &&
                          <button type="button" onClick={() => requestDeliveryReview(order._id)}>Solicitar revisión de entrega</button>}
                        {order.deliveryReviewRequestedAt && <p>Revisión solicitada. Contactá al comprador para confirmar la entrega.</p>}
                      </div>
                    )}
                    {status === "returned" && (
                      <p className="orden-returned-msg">
                        ↩️ Devuelto — el stock fue restituido automáticamente
                      </p>
                    )}
                  </div>

                  {/* ── Calificar comprador — solo en delivered ── */}
                  {status === "delivered" && (
                    <RateBuyerBlock
                      order={order}
                      token={token}
                      onRated={handleBuyerRated}
                    />
                  )}
                  {status === "delivered" && order.sellerRating?.rating && (
                    <p className="orden-delivered-msg">Valoración privada del comprador: {order.sellerRating.rating}/5{order.sellerRating.comment ? ` · ${order.sellerRating.comment}` : ""}</p>
                  )}

                </div>
              );
            })}
          </div>
        )}

      </div>
    </MainLayout>
  );
}


function SalesSummary({orders}:{orders:SellerOrder[]}){
 const [days,setDays]=useState(0);
 const rows=orders.filter(o=>!days||!!o.date&&Date.parse(o.date)>=Date.now()-days*86400000);
 const sales=rows.filter(o=>o.status==="delivered"&&o.payment?.status!=="refunded"&&o.payment?.refundStatus!=="refunded");
 const money=(v:number)=>v.toLocaleString("es-AR",{style:"currency",currency:"ARS"});
 const sum=(a:SellerOrder[])=>a.reduce((n,o)=>n+(o.total??o.items?.reduce((v,i)=>v+i.quantity*i.price,0)??0),0);
 const totals=new Map<string,number>();
 sales.forEach(o=>o.items?.forEach(i=>totals.set(i.name,(totals.get(i.name)||0)+i.quantity)));
 const top=[...totals].sort((a,b)=>b[1]-a[1]).slice(0,5);
 return <section className="rmSales">
   <header><strong>Resumen de ventas</strong><select aria-label="Período del resumen" value={days} onChange={e=>setDays(Number(e.target.value))}><option value={0}>Todo el historial</option><option value={7}>Últimos 7 días</option><option value={30}>Últimos 30 días</option><option value={90}>Últimos 90 días</option></select></header>
   <div>{[["Ventas entregadas",money(sum(sales))],["Con pago confirmado",money(sum(sales.filter(o=>o.payment?.status==="paid")))],["Pedidos recibidos",rows.length],["Por despachar",rows.filter(o=>["pending","confirmed"].includes(o.status||"pending")).length],["Devueltos",rows.filter(o=>o.status==="returned").length],["Promedio por venta",sales.length?money(sum(sales)/sales.length):"—"]].map(([label,v])=><div key={label}>{label}<strong>{v}</strong></div>)}</div>
   <p>Según los pedidos visibles y su fecha de creación. Los importes excluyen devoluciones y reembolsos. El período solo afecta el resumen.</p>
   {top.length>0&&<><h3>Más vendidos</h3>{top.map(([name,n])=><article key={name}><span>{name}</span><b>{n} un.</b></article>)}</>}
   <footer><a href="/mis-productos">Inventario</a><a href="/videos/gestion">Videos Plus</a><a href="/negocio">Mi negocio</a></footer>
 </section>
}

