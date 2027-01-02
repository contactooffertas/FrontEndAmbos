"use client";
import MarketImage from "../componentes/MarketImage";

import { useEffect, useState, useCallback } from "react";
import {promoFetch,Campaign} from "../lib/promo";
import DiscountSuggestion from "./DiscountSuggestion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Pencil, Lock,
  Trash2,
  Plus,
  PackageOpen,
  Tag,
  MapPin,
  Pause, Play, Store, Clapperboard,

  Zap,
  ZapOff,
} from "lucide-react";
import MainLayout from "../componentes/MainLayout";
import ProductModal from "../componentes/ProductModal";
import { useAuth } from "../context/authContext";
import {
  getMyProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  setFlashOffer,
  setProductPause,
  cancelFlashOffer,
  CATEGORIES,
  type Product,
} from "../lib/productService";
import "../styles/misproductos.css";

const API = "https://new-backend-lovat.vercel.app/api";
const SUPERMARKET_SLUG = "supermercado";

// ── Celda de precio (reutilizable) ──────────────────────────
// Si hay oferta flash vigente, esa es la que manda sobre el descuento normal.
function getProductImage(product: Product): string | undefined {
  const p = product as Product & {
    imageUrl?: string;
    photo?: string;
    thumbnail?: string;
    images?: string[];
  };
  return p.image || p.imageUrl || p.photo || p.thumbnail || p.images?.find(Boolean);
}

function PriceDisplay({ product }: { product: Product }) {
  const { price, discount } = product;
  const flashActive = product.flashOffer?.active;
  const effectiveDiscount = flashActive ? product.flashOffer!.discount : discount;

  if (!effectiveDiscount || effectiveDiscount === 0) {
    return <span className="mp-price">${price.toLocaleString()}</span>;
  }

  const final = (price * (1 - effectiveDiscount / 100)).toFixed(2);
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
      <span className="mp-price-final">${Number(final).toLocaleString()}</span>
      <span className="mp-price-original-strike">${price.toLocaleString()}</span>
      <span
        className="mp-discount-pill"
        style={flashActive ? { background: "#facc15", color: "#111" } : undefined}
      >
        -{effectiveDiscount}%
      </span>
    </span>
  );
}

// ── Badge de oferta flash con tiempo restante ───────────────
function formatRestante(seconds?: number): string {
  if (!seconds || seconds <= 0) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function FlashBadge({ product }: { product: Product }) {
  if (!product.flashOffer?.active) return null;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "3px",
        fontSize: "0.7rem",
        fontWeight: 700,
        color: "#b45309",
        background: "#fef3c7",
        padding: "2px 6px",
        borderRadius: "999px",
        marginTop: "2px",
      }}
    >
      <Zap size={11} /> Flash · {formatRestante(product.flashOfferSecondsLeft)} restantes
    </span>
  );
}

export default function MisProductosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [promo,setPromo]=useState<Campaign|null>(null);
  useEffect(()=>{if(!user){setPromo(null);return;}let active=true;const refresh=()=>promoFetch<{campaign:Campaign|null;accepted:boolean}>("/merchant").then(m=>{if(active)setPromo(m.accepted?m.campaign:null);}).catch(()=>{if(active)setPromo(null);});void refresh();const t=setInterval(refresh,15000);window.addEventListener("focus",refresh);return()=>{active=false;clearInterval(t);window.removeEventListener("focus",refresh);};},[user?.id]);
  const [changing,setChanging]=useState<string|null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [fetching, setFetching] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [businessCategories, setBusinessCategories] = useState<string[] | null>(null);

  useEffect(() => {
    if (!loading && !user) router.push("/login");
  }, [user, loading, router]);

  const fetchProducts = useCallback(async () => {
    try {
      setFetching(true);
      const data = await getMyProducts();
      setProducts(data);
    } catch {
      setProducts([]);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetchProducts();
    const token = localStorage.getItem("marketplace_token");
    fetch(`${API}/business/my-business`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((business) => { if (active) setBusinessCategories(Array.isArray(business.categories) ? business.categories : []); })
      .catch(() => { if (active) setBusinessCategories(prev => prev ?? []); });
    return () => { active = false; };
  }, [user?.id, user?.businessId, fetchProducts]);

  const openCreate = () => { setEditTarget(null); setModalOpen(true); };
  const openEdit   = (p: Product) => { setEditTarget(p); setModalOpen(true); };

  const handleSubmit = async (formData: FormData) => {
    const Swal = (await import("sweetalert2")).default;
    try {
      setSaving(true);

      const position: any = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 5000
        });
      }).catch((err) => {
        console.warn("No se pudo obtener la ubicación:", err);
        return null;
      });

      if (position) {
        formData.append("lat", position.coords.latitude.toString());
        formData.append("lng", position.coords.longitude.toString());
      } else if (!editTarget) {
        console.log("Creando producto sin coordenadas específicas.");
      }

      if (editTarget) {
        const updated = await updateProduct(editTarget._id, formData);
        setProducts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
      } else {
        const created = await createProduct(formData);
        setProducts((prev) => [created, ...prev]);
      }

      setModalOpen(false);
      Swal.fire({
        icon: "success",
        title: editTarget ? "Producto actualizado" : "¡Producto agregado!",
        timer: 1800,
        showConfirmButton: false,
        toast: true,
        position: "top-end"
      });
    } catch (e: any) {
      Swal.fire({ icon: "error", title: e.message || "Error al guardar" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    const Swal = (await import("sweetalert2")).default;
    const { isConfirmed } = await Swal.fire({
      title: "¿Eliminar producto?",
      text: `"${product.name}" será eliminado permanentemente.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#ef4444",
    });
    if (!isConfirmed) return;
    try {
      await deleteProduct(product._id);
      setProducts((prev) => prev.filter((p) => p._id !== product._id));
      Swal.fire({ icon: "success", title: "Eliminado", timer: 1500, showConfirmButton: false, toast: true, position: "top-end" });
    } catch (e: any) {
      Swal.fire({ icon: "error", title: e.message || "Error al eliminar" });
    }
  };

  // ── Oferta Flash: activar / cancelar ───────────────────────
  const handleFlashOffer = async (product: Product) => {
    const Swal = (await import("sweetalert2")).default;

    if (product.flashOffer?.active) {
      const { isConfirmed } = await Swal.fire({
        title: "¿Cancelar oferta flash?",
        text: `"${product.name}" volverá a su precio normal.`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Cancelar oferta",
        cancelButtonText: "Volver",
        confirmButtonColor: "#ef4444",
      });
      if (!isConfirmed) return;
      try {
        const updated = await cancelFlashOffer(product._id);
        setProducts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
        Swal.fire({ icon: "success", title: "Oferta flash cancelada", timer: 1500, showConfirmButton: false, toast: true, position: "top-end" });
      } catch (e: any) {
        Swal.fire({ icon: "error", title: e.message || "Error al cancelar la oferta" });
      }
      return;
    }

    const { value: formValues } = await Swal.fire({
      title: "Oferta flash ⚡",
      html: `
        <div style="text-align:left; display:flex; flex-direction:column; gap:0.75rem; margin-top:0.5rem;">
          <label style="font-size:0.85rem; font-weight:600;">
            Duración (1 a 24 horas)
            <input id="flash-hours" type="number" min="1" max="24" value="6"
              style="width:100%; padding:0.5rem; border-radius:8px; border:1px solid #ddd; margin-top:4px;" />
          </label>
          <label style="font-size:0.85rem; font-weight:600;">
            Descuento (%)
            <input id="flash-discount" type="number" min="1" max="90" value="20"
              style="width:100%; padding:0.5rem; border-radius:8px; border:1px solid #ddd; margin-top:4px;" />
          </label>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Activar oferta",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#f97316",
      preConfirm: () => {
        const hours = parseFloat((document.getElementById("flash-hours") as HTMLInputElement).value);
        const discount = parseFloat((document.getElementById("flash-discount") as HTMLInputElement).value);
        if (!hours || hours < 1 || hours > 24) {
          Swal.showValidationMessage("La duración debe ser entre 1 y 24 horas");
          return;
        }
        if (!discount || discount < 1 || discount > 90) {
          Swal.showValidationMessage("El descuento debe ser entre 1% y 90%");
          return;
        }
        return { hours, discount };
      },
    });

    if (!formValues) return;

    try {
      const updated = await setFlashOffer(product._id, formValues.hours, formValues.discount);
      setProducts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
      Swal.fire({
        icon: "success",
        title: `¡Oferta flash activada por ${formValues.hours}hs!`,
        timer: 1800,
        showConfirmButton: false,
        toast: true,
        position: "top-end",
      });
    } catch (e: any) {
      Swal.fire({ icon: "error", title: e.message || "Error al activar la oferta" });
    }
  };

  const getCategoryLabel = (value: string) =>
    CATEGORIES.find((c) => c.value === value)?.label ?? value;

  if (loading || !user) return null;
  const creator = user.id;
  const pausedCount = products.filter(p=>p.paused).length;

  async function togglePause(p:Product){
    if(changing || p.user!==creator)return;
    const Swal=(await import("sweetalert2")).default;
    const pause=!p.paused;
    const answer=await Swal.fire({
      title:pause?"¿Pausar este producto?":"¿Reactivar este producto?",
      text:pause
        ? "Se ocultará del catálogo y no se podrá comprar. Conservás su precio y stock. Las ofertas flash mantienen su vencimiento."
        : "Se quita la pausa. Se mantienen las condiciones de stock, ofertas y moderación.",
      confirmButtonText:pause?"Pausar":"Reactivar",cancelButtonText:"Cancelar",
      showCancelButton:true,confirmButtonColor:"#123958",reverseButtons:true
    });
    if(!answer.isConfirmed)return;
    setChanging(p._id);
    try{
      const result=await setProductPause(p._id,pause);
      setProducts(prev=>prev.map(row=>row._id===p._id?{...row,paused:result.paused}:row));
      void Swal.fire({icon:"success",title:result.paused?"Producto en pausa":"Producto reactivado",
        toast:true,position:"top-end",timer:1800,showConfirmButton:false});
    }catch(error){
      void Swal.fire({icon:"error",title:"No se pudo guardar",text:error instanceof Error?error.message:"Intentá de nuevo."});
    }finally{setChanging(null)}
  }
  function status(p:Product){
    const label=p.paused?"En pausa":p.blocked?"Bloqueado":p.stock===0?"Sin stock":"Activo";
    return <span className="mp-state" data-active={label==="Activo"}>{label}</span>;
  }
  function actions(p:Product){
    if("promoReservation" in p && p.promoReservation)return <Link className="mp-promo-lock" href="/campanas"><Lock size={16}/> Campaña · Gestionar</Link>;
    const mine=p.user===creator;
    const pending=changing===p._id;
    const flash=p.flashOffer?.active;
    return <div className="mp-tools" role="group" aria-label={"Acciones de "+p.name} aria-busy={pending}>
      <button type="button" className="mp-flash" disabled={pending||!!(p.paused&&!flash)}
        title={flash?"Cancelar oferta flash":"Activar oferta flash"} onClick={()=>handleFlashOffer(p)}>
        {flash?<ZapOff size={18}/>:<Zap size={18}/>}{flash?"Cancelar":"Oferta"}
      </button>
      {mine&&promo&&!promo.pausedAt&&["RECRUITING","COUNTDOWN_24H"].includes(promo.status)&&!p.paused&&!p.blocked&&p.stock>0&&<Link className="mp-promo" aria-label={"Participar en campaña con "+p.name} href={"/campanas#producto-"+p._id}><Tag size={18}/>Campaña</Link>}
      <button type="button" disabled={pending} onClick={()=>openEdit(p)}><Pencil size={18}/>Editar</button>
      {mine&&<button type="button" disabled={!!changing} className={p.paused?"mp-restart":"mp-pause"}
        onClick={()=>togglePause(p)}>{p.paused?<Play size={18}/>:<Pause size={18}/>}{pending?"Guardando":p.paused?"Reactivar":"Pausar"}</button>}
      {mine&&<button type="button" className="mp-remove" disabled={pending} onClick={()=>handleDelete(p)}><Trash2 size={18}/>Eliminar</button>}
    </div>;
  }

  return (
    <MainLayout>
      <div className="mp-page">
        {/* ── Topbar ── */}
        <div className="mp-topbar">
          <div className="mp-summary">
            <div><h1 className="mp-title">Mis productos</h1>
              <p className="mp-subtitle" aria-live="polite">{fetching?"Actualizando…":products.length+" "+(products.length===1?"producto":"productos")+" · "+pausedCount+" en pausa"}</p>
            </div>
            <Link href="/negocio" className="ng-btn-manage"><Store size={18}/>Mi negocio</Link>
          </div>
          <div className="mp-shortcuts">
            <Link href="/campanas" className="ng-btn-manage">Campañas</Link>
            <Link href="/videos/gestion" className="mp-btn-add mp-videos"><Clapperboard size={17}/>Mis videos {!user?.adminCommerce&&<small>Plus</small>}</Link>
            {(products.length<20||user?.adminCommerce)&&<button className="mp-btn-add" onClick={openCreate}><Plus size={18}/>Nuevo producto</button>}
          </div>
        </div>

        {/* ── Contenido ── */}
        {user?.id && <DiscountSuggestion key={user.id} owner={user.id} refresh={fetchProducts}/>}
        <div className="mp-table-card">
          {fetching ? (
            <div className="mp-loading">
              <div className="mp-spinner" />
              <p>Cargando productos...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="mp-empty">
              <PackageOpen size={56} strokeWidth={1} className="mp-empty-icon" />
              <h3>Aún no tenés productos</h3>
              <p>Publicá tu primer producto y empezá a vender por cercanía.</p>
              <button className="mp-btn-add" style={{ marginTop: "1rem" }} onClick={openCreate}>
                <Plus size={16} /> Agregar producto
              </button>
            </div>
          ) : (
            <>
              {/* TABLA (Desktop) */}
              <div className="mp-table-wrap">
                <table className="mp-table">
                  <thead>
                    <tr>
                      <th>Imagen</th>
                      <th>Nombre</th>
                      <th>Categoría</th>
                      <th>Precio</th>
                      <th>Stock</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p._id}>
                        <td>
                          <MarketImage
                            src={getProductImage(p) || "/assets/navbarbolsa.png"}
                            alt={p.name}
                            className="mp-table-img"
                          />
                        </td>
                        <td>
                          <div className="mp-product-name">{p.name}</div>
                          <div className="mp-product-desc">
                            {p.deliveryRadius ? (
                              <span style={{ fontSize: '0.7rem', color: '#f97316', display: 'flex', alignItems: 'center', gap: '2px' }}>
                                <MapPin size={10}/> Radio: {p.deliveryRadius}km
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.7rem', color: '#666' }}>Alcance: Nacional</span>
                            )}
                          </div>
                          {status(p)} <FlashBadge product={p} />
                        </td>
                        <td><span className="mp-badge">{getCategoryLabel(p.category)}</span></td>
                        <td><PriceDisplay product={p} /></td>
                        <td>
                          <span className={`mp-stock ${(p.stock || 0) < 5 ? "low" : "ok"}`}>
                            {p.stock ?? "—"}
                          </span>
                        </td>
                        <td>
                          {actions(p)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* CARDS (Mobile) */}
              <div className="mp-mobile-list">
                {products.map((p) => (
                  <div key={p._id} className="mp-card-item" data-paused={!!p.paused}>
                    <MarketImage
                       src={getProductImage(p) || "/assets/navbarbolsa.png"}
                       alt={p.name}
                       className="mp-card-img"
                    />
                    <div className="mp-card-body">
                      <div className="mp-card-name">{p.name}</div>
                      {status(p)} <FlashBadge product={p} />
                      <div className="mp-card-meta">
                        <PriceDisplay product={p} />
                      </div>
                      <div className="mp-card-meta">
                         <span className="mp-badge">{getCategoryLabel(p.category)}</span>
                         <small>Stock: {p.stock ?? "—"}</small>
                         {p.deliveryRadius > 0 && (
                            <span style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px', color: '#f97316' }}>
                               <MapPin size={12}/> {p.deliveryRadius}km
                            </span>
                         )}
                      </div>
                    </div>
                    {actions(p)}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <ProductModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
        initial={editTarget}
        loading={saving}
        allowedCategorySlugs={businessCategories?.includes(SUPERMARKET_SLUG) ? undefined : businessCategories || []}
      />
    </MainLayout>
  );
}
