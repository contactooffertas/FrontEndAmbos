"use client";
import {OfficialBadge,OfficialBusinessLink,OfficialStoreSpotlight,isOfficialSearch,useOfficialBusiness} from "./OfficialIdentity";
import MarketImage from "./MarketImage";
import StoreAction, {StoreLink} from "./StoreAction";
import {CourierHomeLink} from "./CourierUI";
import { WantedBanner } from "../busquedas/Entry";
import {ProductView,PersonalProducts,markProductOpen} from "./ProductInterest";
import near from "./Nearby.module.css";

// app/componentes/HomeContent.tsx
// Antes vivía en app/page.tsx. Se movió acá para que app/page.tsx pueda ser
// un server component con metadata + JSON-LD para SEO, sin tocar nada de
// la lógica ni la UI de este archivo.

import { useEffect, useState, useRef, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import CatalogResults, {type Directory} from "./CatalogResults";
import MainLayout from "./MainLayout";
import {CampaignDisplay,usePublicCampaign} from "./PromoBanner";
import {type CampaignEntry,type Campaign} from "../lib/promo";
import { useAuth } from "../context/authContext";
import { useCart } from "../context/cartContext";
import CategoryIcon from "./cateroryicon";
import { useMarketCategories } from "../hooks/useMarketCategories";
import { useNearbyLocation } from "../hooks/useNearbyLocation";
import { containsForbiddenContent } from "../lib/contentPolicy";
import ReportModal from "./reportModal";
import {
  Tag,
  Crown,
  Users,
  MapPin,
  Bell,
  Store,
  TrendingUp,
  Clock,
  Search,
  ShoppingCart,
  Package,
  CheckCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Share2,
  Zap,
  Navigation,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import "../styles/home.css";

const API = "https://new-backend-lovat.vercel.app/api";
const BACKEND_ORIGIN = "https://new-backend-lovat.vercel.app";

interface FlashOffer {
  active: boolean;
  discount: number;
  endDate?: string;
}

interface Product {
  _id: string;
  name: string;
  description?: string;
  price: number;
  campaign?: CampaignEntry & {type:Campaign['type']};
  originalPrice?: number;
  discount?: number;
  image?: string;
  imageUrl?: string;
  photo?: string;
  thumbnail?: string;
  images?: string[];
  category?: string;
  stock?: number;
  _outOfRange?: boolean;
  _isFeatured?: boolean;
  _featuredSource?: "product" | "business";
  cuotaSuscriptor?: boolean;
  flashOffer?: FlashOffer;
  flashOfferSecondsLeft?: number;
  business?: {
    _id: string;
    name: string;
    city: string;
    logo?: string;
    verified?: boolean;
    followers?: string[];
    rating?: number;
    totalRatings?: number;
    phone?: string;
    featuredPaid?: boolean;
    cuotaSuscriptor?: boolean;
    featuredUntil?: string;
  };
}

interface FeaturedBusiness {
  _id: string;
  type: string;
  endDate: string;
  business: {
    _id: string;
    name: string;
    city: string;
    logo?: string;
    verified?: boolean;
    rating?: number;
    totalRatings?: number;
    totalProducts?: number;
    description?: string;
    followers?: string[];
  };
}

interface PublicStats {
  totalProducts: number;
  totalBusinesses: number;
}

interface NearbyHomeBusiness {
  _id: string;
  name: string;
  logo?: string;
  city?: string;
  address?: string;
  rating?: number;
  totalRatings?: number;
  verified?: boolean;
  categories?: string[];
  virtualStore?: boolean;
  distanceMeters: number;
  distanceLabel: string;
  location?: { type: string; coordinates: [number, number] };
}

type NearbyGeoStatus = "idle" | "loading" | "ok" | "denied" | "error";

interface SearchRadiusInfo {
  requested: number;
  effective: number;
  expanded: boolean;
}

const HOME_RADIUS_OPTIONS = [
  { label: "3 km", value: 3000 },
  { label: "5 km", value: 5000 },
  { label: "10 km", value: 10000 },
  { label: "Todo el país", value: 0 },
];

const NEARBY_FETCH_THRESHOLD_METERS = 100;

const imgUrl = (url?: string) =>
  url || "/assets/navbarbolsa.png";

const getProductImage = (product: Product): string | undefined =>
  product.image ||
  product.imageUrl ||
  product.photo ||
  product.thumbnail ||
  product.images?.find(Boolean);
const getProductDisplayImage = (product: Product): string =>
  getProductImage(product) || product.business?.logo || "/assets/navbarbolsa.png";
const logoUrl = (name: string, url?: string) =>
  url ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&size=300&background=f97316&color=fff`;

const shareUrlFor = (productId: string) => `${BACKEND_ORIGIN}/p/${productId}`;

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function dedupeById<T extends { _id: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  items.forEach((it) => map.set(it._id, it));
  return Array.from(map.values());
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function flashBasePrice(product: Product): number {
  return product.originalPrice ?? product.price;
}

function computeFlashFinalPrice(product: Product): number {
  const discount = product.flashOffer?.discount ?? 0;
  return flashBasePrice(product) * (1 - discount / 100);
}

function formatFlashTime(seconds?: number): string {
  if (!seconds || seconds <= 0) return "Terminando";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return "< 1m";
}

function formatClockCountdown(seconds?: number): string {
  const s = Math.max(0, Math.floor(seconds ?? 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function PartialStar({ fill, size = 14 }: { fill: number; size?: number }) {
  const id = `ps-${Math.random().toString(36).slice(2, 7)}`;
  const pct = `${Math.max(0, Math.min(1, fill)) * 100}%`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          <stop offset={pct} stopColor="#f97316" />
          <stop offset={pct} stopColor="#e5e7eb" />
          <stop offset="100%" stopColor="#e5e7eb" />
        </linearGradient>
      </defs>
      <polygon
        points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
        fill={`url(#${id})`}
        stroke={fill > 0.05 ? "#f97316" : "#d1d5db"}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StarRow({ rating = 0, size = 13 }: { rating?: number; size?: number }) {
  return (
    <span style={{ display: "inline-flex", gap: 1, alignItems: "center" }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <PartialStar key={s} fill={Math.min(1, Math.max(0, rating - (s - 1)))} size={size} />
      ))}
    </span>
  );
}

function CampaignLabel({product}:{product:Product}){
 const promo=product.campaign;
 if(!promo)return null;
 return <span style={{display:"inline-flex",alignSelf:"flex-start",maxWidth:"100%",whiteSpace:"normal",overflowWrap:"normal",padding:"4px 8px",borderRadius:7,fontSize:".75rem",fontWeight:800,lineHeight:1.3,color:promo.type==="BLACK"?"#fff":"#142d42",backgroundColor:promo.type==="BLACK"?"#182432":"#ffb968"}}>{promo.type==="BLACK"?"Black Friday":"Cyber Monday"} · -{promo.discount}%</span>;
}

function catalogOrder(items: Product[]) {
  const shops = new Map<string, Product[]>();
  for (const item of shuffleArray(items)) {
    const key = item.business?._id;
    if (!key || !item.name || !Number.isFinite(item.price) || item.stock === 0) continue;
    if (!shops.has(key)) shops.set(key, []);
    shops.get(key)!.push(item);
  }
  const result: Product[] = [];
  while (shops.size) {
    for (const [id, group] of shops) {
      result.push(group.pop()!);
      if (!group.length) shops.delete(id);
    }
  }
  return result;
}

function HeroSlider({ products }: { products: Product[] }) {
  const [brokenImageIds, setBrokenImageIds] = useState<Set<string>>(new Set());
  const [order,setOrder] = useState<Product[]>([]);
  const [idx,setIdx] = useState(0);
  const [paused,setPaused] = useState(false);
  const [hover,setHover] = useState(false);
  const [wide,setWide] = useState(false);
  const touch = useRef<number|null>(null);
  const poolKey=products.map(p=>JSON.stringify([p._id,p.price,p.flashOffer,p.campaign?.type,p.campaign?.discount,p.stock])).join(",");
  const latest=useRef(products);
  useEffect(()=>{latest.current=products},[products]);
  useEffect(()=>{setOrder(catalogOrder(latest.current));setIdx(0)},[poolKey]);
  useEffect(()=>{
    const mq=window.matchMedia("(min-width: 961px)");
    const sync=()=>setWide(mq.matches);
    sync();
    setPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    mq.addEventListener("change",sync);
    return ()=>mq.removeEventListener("change",sync);
  },[]);
  const pool=order.filter(p=>!brokenImageIds.has(p._id));
  const count=pool.length;
  const [fading,setFading]=useState(false);
  const pending=useRef<number|null>(null);
  const transition=useCallback((dir:number)=>{
    if(count<2||pending.current!==null)return;
    const swap=()=>{setIdx(i=>(i+dir+count)%count);setFading(false);pending.current=null};
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)swap();
    else{setFading(true);pending.current=window.setTimeout(swap,210)}
  },[count]);
  useEffect(()=>()=>{if(pending.current!==null)window.clearTimeout(pending.current);pending.current=null},[]);
  useEffect(()=>{
    if(count<2 || paused || hover)return;
    const id=window.setInterval(()=>{if(!document.hidden)transition(1)},7000);
    return ()=>window.clearInterval(id);
  },[count,paused,hover,transition]);
  if(!count)return null;
  const move=(direction:number)=>{setPaused(true);transition(direction)};
  const slice=Array.from({length:Math.min(wide?2:1,count)},(_,i)=>pool[(idx+i)%count]);
  return (
    <section className="rmCatalog" onKeyDown={e=>{if(count>1&&["ArrowRight","ArrowLeft"].includes(e.key)){e.preventDefault();move(e.key==="ArrowRight"?1:-1)}}} aria-label="Selección de los catálogos" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
      onFocus={e=>{if(e.target.matches("a"))setPaused(true)}}>
      <div className="rmCatalogBar">
        <span>En catálogo</span>
        {count>1 && <div>
          <button className="rmStep" type="button" aria-label={`Producto ${idx%count+1} de ${count}. Ver siguiente`} onClick={()=>move(1)}>{idx%count+1} / {count}</button>
          <button type="button" aria-label={paused?"Reanudar rotación":"Pausar rotación"} onMouseDown={e=>e.preventDefault()} onClick={()=>setPaused(v=>!v)}>{paused?"▶":"Ⅱ"}</button>
        </div>}
      </div>
      <div className="rmShowcase" data-fading={fading} onTouchStart={e=>{touch.current=e.touches[0].clientX}}
        onTouchEnd={e=>{if(touch.current!==null && count>1){const d=e.changedTouches[0].clientX-touch.current;if(Math.abs(d)>48)move(d<0?1:-1)}touch.current=null}}>
      {slice.map(p=>{
        const bizId=p.business?._id;
        return <article key={`${idx}-${p._id}`} className="rmSpot">
          <div className="rmSpotPhoto">
            <MarketImage decoding="async" alt={p.name} src={getProductDisplayImage(p)} onError={event=>{
              if(!event.currentTarget.src.endsWith("/assets/navbarbolsa.png")){
                event.currentTarget.src="/assets/navbarbolsa.png";return;
              }
              setBrokenImageIds(current=>new Set(current).add(p._id));
            }}/>
          </div>
          <div className="rmSpotInfo">
            {(p.business?.name||p._isFeatured||p.business?.cuotaSuscriptor) && <div className="rmSpotMerchant">
              <Store size={19} aria-hidden="true"/>
              <span>{p.business?.name||"Rosario Market"}</span><OfficialBadge businessId={bizId}/>
            </div>}
            {(p.business?.cuotaSuscriptor||p._isFeatured) && <small>{p.business?.cuotaSuscriptor?"Promocionado":"Destacado"}</small>}
            <CampaignLabel product={p}/>
            <strong>{p.name}</strong>
            <div className="rmSpotActions">
              <b>${(p.flashOffer?.active?computeFlashFinalPrice(p):p.price).toLocaleString("es-AR")}</b>
              {p.campaign&&<del style={{color:"#64748b",fontSize:".85rem"}}>${p.campaign.reference.toLocaleString("es-AR")}</del>}
              {bizId && <StoreLink href={`/negocio/${bizId}?p=${p._id}`} onClick={()=>markProductOpen(p._id)} aria-label={`Entrar a la tienda para ver ${p.name}`}><StoreAction/></StoreLink>}
            </div>
          </div>
        </article>
      })}
    </div>
    </section>
  );
}


function BusinessCard({ featured }: { featured: FeaturedBusiness }) {
  const b = featured.business;
  const followers = b.followers?.length ?? 0;
  return (
    <div className="biz-card" style={{ border: "1.5px solid rgba(249,115,22,0.4)" }}>
      <Link href={`/negocio/${b._id}`} className="biz-card-banner">
        <MarketImage decoding="async" src={logoUrl(b.name, b.logo)} alt={b.name} loading="lazy" className="biz-card-banner-img" />
        <div className="biz-card-banner-overlay" />
        <span className="biz-card-featured-badge"><Crown size={10} style={{ marginRight: 3 }} /> Destacado</span>
        {b.verified && <span className="biz-card-verified-dot"><CheckCircle size={13} /></span>}
        <div className="biz-card-banner-name">
          <span className="biz-card-name">{b.name}</span><OfficialBadge businessId={b._id}/>
          <span className="biz-card-city"><MapPin size={11} />{b.city}</span>
        </div>
      </Link>
      <div className="biz-card-body">
        {b.description && <p className="biz-card-desc">{b.description}</p>}
        <div className="biz-card-stats">
          <div className="biz-card-meta-row">
            {followers > 0 && <span className="biz-card-meta-item"><Users size={12} />{followers} seguidores</span>}
            {(b.totalProducts ?? 0) > 0 && <span className="biz-card-meta-item"><Package size={12} />{b.totalProducts} {b.totalProducts===1?"producto":"productos"}</span>}
          </div>
        </div>
        <div className="biz-card-actions">
          <StoreLink href={`/negocio/${b._id}`} className="biz-card-visit-btn"><StoreAction/></StoreLink>
        </div>
      </div>
    </div>
  );
}

function FeaturedBusinessesSlider({ businesses }: { businesses: FeaturedBusiness[] }) {
  const SHOW = 3;
  const total = businesses.length;
  const [startIdx, setStartIdx] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    if (total <= SHOW) return;
    const t = setInterval(() => advance(1), 10_000);
    return () => clearInterval(t);
  }, [total, startIdx]);

  const advance = (dir: number) => {
    setFade(false);
    setTimeout(() => {
      setStartIdx((i) => (i + dir + total) % total);
      setFade(true);
    }, 280);
  };

  if (total === 0) return null;
  const visible = Array.from({ length: Math.min(SHOW, total) }, (_, i) => businesses[(startIdx + i) % total]);
  const showDots = total > SHOW && total <= 10;

  return (
    <div className="featured-biz-slider">
      <div className="featured-biz-slider__header">
        <div><h2 className="section-title"><span className="section-title-icon"><Crown size={20} /></span>Negocios destacados</h2><p className="section-subtitle">Comercios que quieren mostrarse primero</p></div>
        {total > SHOW && <div className="featured-biz-slider__controls"><button className="fbs-nav-btn" onClick={() => advance(-1)} aria-label="Anterior"><ChevronLeft size={18} /></button><button className="fbs-nav-btn" onClick={() => advance(1)} aria-label="Siguiente"><ChevronRight size={18} /></button></div>}
      </div>
      <div className="featured-biz-slider__track" style={{ opacity: fade ? 1 : 0 }}>
        {visible.map((b) => <BusinessCard key={b._id} featured={b} />)}
      </div>
      {showDots && <div className="fbs-dots">{businesses.map((b, i) => <button key={b._id} className={`fbs-dot ${i === startIdx ? "active" : ""}`} onClick={() => setStartIdx(i)} aria-label={`Ir a ${i + 1}`} />)}</div>}
      <div className="fbs-ver-todos-bottom"><Link href="/destacados" className="fbs-ver-todos-link">Ver todos <ArrowRight size={14} /></Link></div>
    </div>
  );
}

function FlashOffersSection({ products }: { products: Product[] }) {
  const flashProducts = products.filter((p) => p.flashOffer?.active);
  if (!flashProducts.length) return null;
  return <section className="section flash-section"><div className="flash-section-header"><div><h2 className="section-title flash-section-title"><span className="flash-section-icon"><Zap size={17} fill="#fff" color="#fff" /></span>Ofertas flash</h2><p className="section-subtitle">Precios especiales por tiempo limitado</p></div></div><div className="flash-grid">{flashProducts.map((p) => <FlashCard key={p._id} product={p} />)}</div></section>;
}

function FlashCard({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const [secondsLeft, setSecondsLeft] = useState(product.flashOfferSecondsLeft ?? 0);
  useEffect(() => { const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000); return () => clearInterval(t); }, []);
  const finalPrice = computeFlashFinalPrice(product);
  return <div className="flash-card"><Link href={product.business?._id ? `/negocio/${product.business._id}` : "#"} className="flash-card-content"><div className="flash-card-img-wrap"><MarketImage decoding="async" src={imgUrl(product.image)} alt={product.name} loading="lazy" className="flash-card-img" onError={(e) => { e.currentTarget.src = "/assets/offerton.png"; }} /><span className="flash-card-badge"><Zap size={10} fill="#fff" />-{product.flashOffer?.discount ?? 0}%</span><span className={`flash-card-timer ${secondsLeft <= 300 ? "urgent" : ""}`}><Clock size={10} />{formatClockCountdown(secondsLeft)}</span></div><div className="flash-card-body"><span className="flash-card-biz">{product.business?.name}</span><OfficialBadge businessId={product.business?._id}/><span className="flash-card-name">{product.name}</span><div className="flash-card-prices"><span className="flash-card-price-final">${finalPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span><span className="flash-card-price-orig">${flashBasePrice(product).toLocaleString()}</span></div></div></Link><div className="flash-card-footer"><button className="flash-card-cart-btn" onClick={() => addToCart({ _id: product._id, productId: product._id, name: product.name, price: finalPrice, image: product.image, businessId: product.business?._id, businessName: product.business?.name, stock: product.stock || 99 } as any)}><ShoppingCart size={14} />Agregar</button></div></div>;
}

function FlashOverlayCard({ product, secondsLeft, onAdd, justAdded }: { product: Product; secondsLeft: number; onAdd: (p: Product) => void; justAdded: boolean }) {
  const finalPrice = computeFlashFinalPrice(product);
  return <div className="flash-overlay-card"><div className="flash-overlay-card-media"><MarketImage decoding="async" src={imgUrl(product.image)} alt={product.name} className="flash-overlay-card-img" onError={(e) => { e.currentTarget.src = "/assets/offerton.png"; }} /><span className="flash-overlay-card-badge">-{product.flashOffer?.discount ?? 0}%</span>{justAdded && <span className="flash-overlay-added-toast">✓</span>}</div><div className="flash-overlay-card-body"><span className="flash-overlay-card-biz">{product.business?.name}</span><OfficialBadge businessId={product.business?._id}/><span className="flash-overlay-card-name">{product.name}</span><span className="flash-overlay-card-timer"><Clock size={10} />{formatClockCountdown(secondsLeft)}</span><div className="flash-overlay-card-prices"><span className="flash-overlay-card-final">${finalPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span><span className="flash-overlay-card-orig">${flashBasePrice(product).toLocaleString()}</span></div></div><button className="flash-overlay-card-btn" onClick={() => onAdd(product)}><ShoppingCart size={13} />Agregar</button></div>;
}

function FlashOfferOverlay({ products }: { products: Product[] }) {
  const pool = products.filter((p) => p.flashOffer?.active);
  const [idx, setIdx] = useState(0);
  const [closed, setClosed] = useState(false);
  const [countdowns, setCountdowns] = useState<Record<string, number>>({});
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const { addToCart } = useCart();
  useEffect(() => { const initial: Record<string, number> = {}; pool.forEach((p) => initial[p._id] = p.flashOfferSecondsLeft ?? 0); setCountdowns(initial); }, [products.length]);
  useEffect(() => { const t = setInterval(() => setCountdowns((prev) => { const next = { ...prev }; Object.keys(next).forEach((k) => next[k] = Math.max(0, next[k] - 1)); return next; }), 1000); return () => clearInterval(t); }, []);
  if (!pool.length || closed) return null;
  const safeIdx = idx % pool.length;
  const current = pool[safeIdx];
  const goTo = (d: number) => setIdx((i) => (i + d + pool.length) % pool.length);
  const handleAdd = (p: Product) => { addToCart({ _id: p._id, productId: p._id, name: p.name, price: computeFlashFinalPrice(p), image: p.image, businessId: p.business?._id, businessName: p.business?.name, stock: p.stock || 99 } as any); setJustAddedId(p._id); setTimeout(() => setJustAddedId(null), 1200); };
  return <div className="flash-overlay"><div className="flash-overlay-header"><span className="flash-overlay-title"><Zap size={14} fill="#fff" />Oferta flash</span><button className="flash-overlay-close" onClick={() => setClosed(true)}>✕</button></div><div className="flash-overlay-body">{pool.length > 1 && <button className="flash-overlay-nav-btn" onClick={() => goTo(-1)}><ChevronLeft size={18} /></button>}<div className="flash-overlay-slide"><FlashOverlayCard product={current} secondsLeft={countdowns[current._id] ?? current.flashOfferSecondsLeft ?? 0} onAdd={handleAdd} justAdded={justAddedId === current._id} /></div>{pool.length > 1 && <button className="flash-overlay-nav-btn" onClick={() => goTo(1)}><ChevronRight size={18} /></button>}</div>{pool.length > 1 && <div className="flash-overlay-dots">{pool.map((p, i) => <span key={p._id} className={`flash-overlay-dot ${i === safeIdx ? "active" : ""}`} style={{ width: i === safeIdx ? 20 : 8, height: 8, background: i === safeIdx ? "#fff" : "rgba(255,255,255,0.4)" }} />)}</div>}</div>;
}

function NearbyBusinessCard({ biz }: { biz: NearbyHomeBusiness }) {
  const identifiedOfficial = useOfficialBusiness(biz._id);
  const official = identifiedOfficial || biz.virtualStore === true;
  const coords = official ? undefined : biz.location?.coordinates;
  const routeHref = coords
    ? `/recorrido/${biz._id}?lat=${coords[1]}&lng=${coords[0]}&name=${encodeURIComponent(biz.name)}`
    : null;
  const href = `/negocio/${biz._id}`;
  return <article className={near.card}>
    <Link href={href} className={near.info}>
      <MarketImage framing="adaptive" className={near.logo} src={logoUrl(biz.name, biz.logo)} alt="" decoding="async" loading="lazy" />
      <div className={near.copy}>
        {!official && <span className={near.distance}><Navigation size={15} aria-hidden /> A {biz.distanceLabel}</span>}
        <h3 className={near.name}>{biz.name}{biz.verified && <CheckCircle size={18} aria-label="Negocio verificado" />}<OfficialBadge businessId={biz._id}/></h3>
        {!!biz.categories?.length && <p className={near.category}>{biz.categories.slice(0, 2).join(" · ")}</p>}
        {(official || biz.address) && <p className={near.address}><MapPin size={16} aria-hidden />{official ? "Rosario" : biz.address}</p>}
      </div>
    </Link>
    <div className={near.actions}>
      <StoreLink href={href} aria-label={`Entrar a la tienda de ${biz.name}`}><StoreAction/></StoreLink><OfficialBusinessLink businessId={biz._id}/>
      {routeHref && <Link href={routeHref} className={near.route} aria-label={`Cómo llegar a ${biz.name}`}><Navigation size={17} aria-hidden />Cómo llegar</Link>}
    </div>
  </article>;
}

function NearbyBusinessesSection({ geoStatus, businesses, loading, error, radius, onRadiusChange, onRequestLocation, live, radiusNotice }: { geoStatus: NearbyGeoStatus; businesses: NearbyHomeBusiness[]; loading: boolean; error: string; radius: number; onRadiusChange: (v: number) => void; onRequestLocation: () => void; live?: boolean; radiusNotice?: string }) {
  const PAGE_SIZE = 3;
  const [page, setPage] = useState(1);
  const radiusLabel = HOME_RADIUS_OPTIONS.find((o) => o.value === radius)?.label || "3 km";
  const showPrompt = geoStatus === "idle" || geoStatus === "denied" || geoStatus === "error";
  const totalPages = Math.max(1, Math.ceil(businesses.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleBusinesses = businesses.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [radius, businesses.length]);

  const goToPage = (nextPage: number) => {
    setPage(Math.max(1, Math.min(totalPages, nextPage)));
  };

  const paginationItems = (() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const items: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];
    if (safePage > 3) items.push("ellipsis-left");
    for (let p = Math.max(2, safePage - 1); p <= Math.min(totalPages - 1, safePage + 1); p++) items.push(p);
    if (safePage < totalPages - 2) items.push("ellipsis-right");
    items.push(totalPages);
    return items;
  })();

  const results = showPrompt ? (
    <div className="nearby-prompt">
      <div className="nearby-prompt-icon"><MapPin size={24} /></div>
      <div>
        <p className="nearby-prompt-title">{geoStatus === "denied" ? "Ubicación bloqueada" : geoStatus === "error" ? "Buscando señal GPS" : "Descubrí lo que tenés cerca"}</p>
        <p className="nearby-prompt-desc">{geoStatus === "denied" ? "Habilitá el permiso de ubicación desde los ajustes del dispositivo o navegador." : geoStatus === "error" ? "No pudimos obtener la ubicación. Reintentaremos automáticamente mientras la app esté abierta." : "Activá tu ubicación y te mostramos, con distancia incluida, los negocios más cercanos a vos."}</p>
      </div>
      {geoStatus !== "denied" && <button className="btn btn-primary nearby-prompt-btn" onClick={onRequestLocation}><Navigation size={15} /> {geoStatus === "error" ? "Reintentar ubicación" : "Ver negocios cerca tuyo"}</button>}
    </div>
  ) : geoStatus === "loading" || loading ? (
    <div className={near.grid}>{[...Array(3)].map((_, i) => <div key={i} className={near.placeholder} />)}</div>
  ) : error ? (
    <p className="nearby-error-text">{error}</p>
  ) : businesses.length === 0 ? (
    <div className="nearby-empty"><Store size={32} strokeWidth={1} className="nearby-empty-icon" /><p>No encontramos negocios en {radiusLabel}. Probá con un radio más amplio.</p></div>
  ) : (
    <>
      <div className={near.grid} key={`${radius}-${safePage}`}>
        {visibleBusinesses.map((biz) => <NearbyBusinessCard key={biz._id} biz={biz} />)}
      </div>
      {totalPages > 1 && (
        <div className="nearby-pagination" aria-label="Paginación de negocios cercanos">
          <button className="nearby-page-arrow" onClick={() => goToPage(safePage - 1)} disabled={safePage === 1} aria-label="Página anterior"><ChevronLeft size={17} /></button>
          <div className="nearby-page-numbers">
            {paginationItems.map((item, index) => typeof item === "number" ? (
              <button key={item} className={`nearby-page-btn ${item === safePage ? "active" : ""}`} onClick={() => goToPage(item)} aria-current={item === safePage ? "page" : undefined}>{item}</button>
            ) : <span key={`${item}-${index}`} className="nearby-page-ellipsis">…</span>)}
          </div>
          <button className="nearby-page-arrow" onClick={() => goToPage(safePage + 1)} disabled={safePage === totalPages} aria-label="Página siguiente"><ChevronRight size={17} /></button>
          <span className="nearby-page-summary">Página {safePage} de {totalPages}</span>
        </div>
      )}
    </>
  );

  return (
    <section className="section" id="negocios-cerca">
      <div className="nearby-section-header">
        <div className="nearby-section-header-text">
          <h2 className="section-title"><span className="section-title-icon"><Navigation size={20} strokeWidth={2} /></span>Negocios cerca tuyo</h2>
          <p className="section-subtitle">{geoStatus === "ok" ? <>{businesses.length} negocio{businesses.length !== 1 ? "s" : ""} - {radiusLabel} a la redonda{live && <span style={{ marginLeft: 8, color: "#137446", fontSize: "0.85rem", fontWeight: 700 }}>● en vivo</span>}</> : "Encontrá un comercio cercano y llegá desde Rosario Market"}</p>
        </div>
        {geoStatus === "ok" && (
          <div className="nearby-radius-group">
            {HOME_RADIUS_OPTIONS.map((opt) => <button key={opt.value} onClick={() => onRadiusChange(opt.value)} className={`nearby-radius-btn ${opt.value === radius ? "active" : ""}`}>{opt.label}</button>)}
            <button onClick={onRequestLocation} title="Actualizar ubicación" style={{ background: "none", border: "1px solid rgba(249,115,22,0.3)", borderRadius: 8, padding: "0.35rem 0.55rem", color: "#f97316", cursor: "pointer", display: "flex", alignItems: "center" }}><RefreshCw size={13} style={{ animation: loading ? "spin 1s linear infinite" : "none" }} /></button>
          </div>
        )}
      </div>
      {radiusNotice && (
        <div role="status" className="nearby-radius-notice">
          {radiusNotice}
        </div>
      )}
      <OfficialStoreSpotlight/>
      {results}
    </section>
  );
}

const LOCAL_SEARCH_ROOTS: Record<string, string[]> = {
  "ropa-moda": [
    "ropa","moda","tienda de ropa","calzado","zapatillas","zapatos","botas","sandalias",
    "remera","camisa","pantalon","jean","pollera","vestido","campera","buzo","gorra","gorro",
    "chalina","bermuda","chaleco","cartera","mochila","medias","medias de hombre","medias de niños",
    "medias de niñas","medias de nenes","medias de nenas","medias de futbol","medias para deportes",
    "camiseta de futbol","boxer","boxer para hombres","boxer para niños","ropa interior hombre",
    "ropa interior niños","ropa interior mujer","ropa interior niñas","bombachas para nenas",
    "ropa interior para nenas","ropa interior para nenes","ropa para regalo","para regalo",
    "tanga","tanga roja","tanga azul","tanga verde","tanga negra","tanga blanca",
    "culote","culote rojo","culote azul","culote verde","culote negro","culote blanco"
  ],
  electronica: ["electronica","televisor","tv","auriculares","parlante","cargador","camara","radio","microfono","proyector"],
  tecnologia: ["tecnologia","celular","telefono","smartphone","notebook","laptop","computadora","pc","monitor","tablet","teclado","mouse","impresora","router","hardware","software","ssd","memoria ram","procesador","placa de video","consola","joystick"],
  hogar: ["mesa","silla","sillon","mueble","colchon","cama","almohada","cortina","lampara","decoracion","heladera","microondas","termo","mate"],
  deportes: ["pelota","futbol","botines","bicicleta","pesas","gimnasio","running","raqueta"],
  alimentos: ["alimentos","comida","pan","panaderia","panadería","panadero","panificados","facturas","medialunas","bizcochos","torta","cafe","yerba","frutas","verduras","carne","asado","chorizo","chorizos","pollo","pollos","carniceria","carnicería","polleria","pollería","almacen","almacén","supermercado","queso","bebidas"],
  "salud-belleza": ["perfume","maquillaje","crema","shampoo","jabon","belleza","cosmetica","peluqueria"],
  automotriz: ["auto","moto","cubierta","neumatico","bateria","aceite","repuesto","taller"],
  juguetes: ["juguete","muñeca","peluche","rompecabezas","bloques","autito","juego"],
  libros: ["libro","novela","cuento","comic","manga","revista","libreria"],
  mascotas: [
    "mascota","mascotas","perro","perros","gato","gatos","animales","correa","collar","veterinaria",
    "comida para perros","comida para gatos","comida para animales","alimento para perros","alimento para gatos","alimento para animales","alimentos para mascotas",
    "alimento para mascotas","alimento perro","alimento gato","ropa de mascotas","ropa para mascotas"
  ],
};

function normalizeSearchText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function inferLocalCategory(query: string): string {
  const q = normalizeSearchText(query);
  let best = { category: "", specificity: 0 };
  for (const [category, roots] of Object.entries(LOCAL_SEARCH_ROOTS)) {
    for (const root of roots) {
      const normalizedRoot = normalizeSearchText(root);
      if (q.includes(normalizedRoot) && normalizedRoot.length > best.specificity) {
        best = { category, specificity: normalizedRoot.length };
      }
    }
  }
  return best.category;
}

function localSearchSuggestions(query: string, limit = 8) {
  const q = normalizeSearchText(query);
  if (!q) return [];

  // Las sugerencias distinguen intención de PRODUCTO y de LUGAR.
  // Ej.: "pan" es un producto; "panadería" es un comercio del rubro Alimentos.
  const placeSuggestions: Record<string, { category: string; phrases: string[] }> = {
    panaderia: {
      category: "alimentos",
      phrases: [
        "panadería",
        "panadería cerca",
        "panadería en la zona",
        "panadería cerca de mí",
        "panadería abierta",
        "panadería con delivery",
      ],
    },
    asado: {
      category: "alimentos",
      phrases: ["carnicería cerca", "carnicería en la zona", "dónde comprar asado", "carne para asado", "supermercado con carnicería"],
    },
    chorizo: {
      category: "alimentos",
      phrases: ["carnicería cerca", "dónde comprar chorizos", "chorizos para asado", "carnicería en la zona", "supermercado con carnicería"],
    },
    chorizos: {
      category: "alimentos",
      phrases: ["carnicería cerca", "dónde comprar chorizos", "chorizos para asado", "carnicería en la zona", "supermercado con carnicería"],
    },
    carne: {
      category: "alimentos",
      phrases: ["carnicería cerca", "carnicería en la zona", "dónde comprar carne", "carne para asado", "supermercado con carnicería"],
    },
    pollo: {
      category: "alimentos",
      phrases: ["pollería cerca", "carnicería cerca", "dónde comprar pollo", "pollería en la zona", "supermercado con pollería"],
    },
    pollos: {
      category: "alimentos",
      phrases: ["pollería cerca", "carnicería cerca", "dónde comprar pollo", "pollería en la zona", "supermercado con pollería"],
    },
  };

  for (const [place, config] of Object.entries(placeSuggestions)) {
    if (place.startsWith(q) || q.includes(place)) {
      return config.phrases
        .filter((text) => normalizeSearchText(text).startsWith(q) || normalizeSearchText(text).includes(q))
        .slice(0, limit)
        .map((text) => ({ text, category: config.category }));
    }
  }

  const productPrefixes = ["quiero comprar", "donde comprar", "comprar", "busco", "necesito"];
  const out: { text: string; category?: string }[] = [];
  for (const [category, roots] of Object.entries(LOCAL_SEARCH_ROOTS)) {
    for (const root of roots) {
      // No generamos frases absurdas como "dónde comprar panadería":
      // panadería representa un tipo de negocio, no un producto.
      if (normalizeSearchText(root) === "panaderia") continue;
      const candidates = [root, ...productPrefixes.map((prefix) => `${prefix} ${root}`)];
      for (const text of candidates) {
        const normalized = normalizeSearchText(text);
        if (normalized.startsWith(q) || normalized.includes(q)) {
          out.push({ text, category });
          if (out.length >= limit) return out;
        }
      }
    }
  }
  return out;
}
function HeroSmartSearch({ initialValue = "" }: { initialValue?: string }) {
  const router = useRouter();
  const {categories:searchCategories}=useMarketCategories();
  const [value, setValue] = useState(initialValue);
  const [cursor,setCursor]=useState(-1);
  const focused=useRef(false);
  const [suggestions, setSuggestions] = useState<{ text: string; category?: string; source?:string }[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2 || containsForbiddenContent(q)) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    // Si el valor del input ya es la búsqueda enviada que está en la URL,
    // el desplegable no debe volver a abrirse al renderizar la página de resultados.
    if (
      initialValue &&
      normalizeSearchText(q) === normalizeSearchText(initialValue)
    ) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    const local = localSearchSuggestions(q, 8).filter(item=>!item.category||searchCategories.some(c=>c.slug===item.category));
    setSuggestions(local);
    setOpen(focused.current && local.length > 0);

    const controller = new AbortController();
    const abortTimer = window.setTimeout(() => controller.abort(), 1800);
    const timer = window.setTimeout(() => {
      fetch(`${API}/search/suggest?q=${encodeURIComponent(q)}&limit=8`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const remote = Array.isArray(data?.suggestions) ? data.suggestions : [];
          if(controller.signal.aborted)return;
          const merged = [...remote,...local].filter(
            (item,index,all)=>item.text && (!item.category||searchCategories.some(c=>c.slug===item.category)) && all.findIndex(other=>normalizeSearchText(other.text)===normalizeSearchText(item.text))===index
          ).slice(0,8);
          setSuggestions(merged);
          setOpen(focused.current && merged.length > 0);
        })
        .catch(() => {})
        .finally(() => window.clearTimeout(abortTimer));
    }, 240);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(abortTimer);
      controller.abort();
    };
  }, [value,searchCategories]);
  const submit = (term?: string) => {
    const q = String(term ?? value).trim();
    if (!q) return;
    if (containsForbiddenContent(q)) {
      setValue("");
      setSuggestions([]);
      setOpen(false);
      return;
    }

    // Al confirmar una búsqueda retraemos por completo las sugerencias.
    focused.current=false;
    setCursor(-1);
    setValue(q);
    setSuggestions([]);
    setOpen(false);
    if(searchCategories.some(c=>c.slug==="hospedaje")&&/\b(hospedaje|hotel|hoteles|apart|pension|pensiones|residencia|residencias|alquiler estudiantes|alquiler temporario|habitacion|habitaciones)\b/i.test(normalizeSearchText(q))){router.push(`/hospedaje-en-rosario?q=${encodeURIComponent(q)}`);return;}
    router.push(`/?search=${encodeURIComponent(q)}#offers`);
  };

  return (
    <div
      className="rmLandingSearch"
      style={{
        position: "relative",
        marginTop: 16,
        width: "min(100%, 620px)",
        zIndex: 9999,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          background: "rgba(255,255,255,.97)",
          border: "2px solid rgba(249,115,22,.9)",
          borderRadius: 16,
          boxShadow: "0 12px 34px rgba(0,0,0,.24)",
          overflow: "hidden",
        }}
      >
        <Search size={20} color="#f97316" style={{ marginLeft: 15, flexShrink: 0 }} />
        <input
          value={value}
          onChange={(event) => {
            focused.current=true;
            setCursor(-1);
            const nextValue = event.target.value;
            setValue(nextValue);

            if (!nextValue.trim()) {
              setSuggestions([]);
              setOpen(false);
              if (initialValue) router.replace("/", { scroll: false });
              return;
            }

            setOpen(true);
          }}
          role="combobox" aria-expanded={open&&suggestions.length>0}
          aria-autocomplete="list" aria-controls={open?"rm-search-options":undefined}
          aria-activedescendant={open&&cursor>=0?"rm-search-"+cursor:undefined}
          onBlur={()=>{focused.current=false;setOpen(false);setCursor(-1)}}
          onFocus={() => {
            focused.current=true;
            const q = value.trim();
            const isSubmittedSearch =
              !!initialValue &&
              normalizeSearchText(q) === normalizeSearchText(initialValue);
            if (!isSubmittedSearch && suggestions.length) setOpen(true);
          }}
          onKeyDown={(event) => {
            if(event.nativeEvent.isComposing)return;
            if(event.key==="Enter"){event.preventDefault();submit(open?suggestions[cursor]?.text:undefined)}
            if(event.key==="Escape"){focused.current=false;setCursor(-1);setOpen(false)}
            if(suggestions.length&&(event.key==="ArrowDown"||event.key==="ArrowUp")){
              event.preventDefault();
              setOpen(true);
              const next=event.key==="ArrowDown"?(cursor+1)%suggestions.length:cursor<=0?suggestions.length-1:cursor-1;
              setCursor(next);
              requestAnimationFrame(()=>document.getElementById("rm-search-"+next)?.scrollIntoView({block:"nearest"}));
            }
          }}
          placeholder="¿Qué estás buscando?"
          maxLength={120} aria-label="Buscar productos, negocios y servicios"
          style={{
            minWidth: 0,
            flex: 1,
            border: 0,
            outline: 0,
            padding: "14px 10px",
            fontSize: 15,
            fontWeight: 650,
            color: "#142033",
            background: "transparent",
          }}
        />
        <button
          type="button"
          onClick={() => submit()}
          style={{
            border: 0,
            alignSelf: "stretch",
            padding: "0 18px",
            background: "#f97316",
            color: "#fff",
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          Buscar
        </button>
      </div>

      {open && suggestions.length > 0 && (
        <div id="rm-search-options" role="listbox"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "calc(100% + 6px)",
            background: "#fff",
            color: "#142033",
            borderRadius: 14,
            border: "1px solid #e5e7eb",
            boxShadow: "0 18px 50px rgba(15,23,42,.22)",
            overflow: "hidden",
            zIndex: 10000,
            pointerEvents: "auto",
          }}
        >
          {suggestions.map((item, index) => (
            <button
              type="button"
              role="option" tabIndex={-1} id={"rm-search-"+index} aria-selected={cursor===index}
              key={`${item.text}-${index}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => submit(item.text)}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                gap: 10,
                border: 0,
                borderBottom: index < suggestions.length - 1 ? "1px solid #f1f5f9" : 0,
                background: cursor===index?"#e4f1ff":"#fff",
                padding: "11px 13px",
                textAlign: "left",
                color: "#1f2937",
                cursor: "pointer",
              }}
            >
              <Search size={14} color="#f97316" />
              <span style={{ fontSize: 13, fontWeight: 700 }}>{item.text}</span>{item.source&&["Producto","Negocio","Servicio"].includes(item.source)&&<small style={{marginLeft:"auto"}}>{item.source}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function HomeHero({ showRegister = true, children, searchValue = "" }: { showRegister?: boolean; children?: React.ReactNode; searchValue?: string }) {
  return (
    <section className="hero rmLandingHero">
      <div className="hero-inner">
        <div className="hero-copy">
          <h1><span>Todo Rosario,</span><em>en un solo lugar</em></h1>
          <div className="rmLandingIntro">
            <div className="rmLandingLead">
              <p className="hero-desc">Explorá productos, ofertas y servicios de los negocios de tu barrio.</p>
              <div className="hero-actions">
                <button type="button" className="btn btn-primary" onClick={() => document.getElementById("negocios-cerca")?.scrollIntoView({ behavior: "smooth" })}><Navigation size={20} aria-hidden="true" /> Ver negocios cerca</button>
                {showRegister && <a href="/register" className="btn btn-outline">Registrarse gratis</a>}
              </div>
            </div>
            <img className="rmLandingCapi" src="/assets/capi-landing.webp" width={339} height={780} alt="" aria-hidden="true" decoding="async" />
          </div>
          <HeroSmartSearch initialValue={searchValue} />
        </div>
        {children}
      </div>
    </section>
  );
}

function HomePageBody() {
  const { user, updateUser, enableNotifications } = useAuth();
  const { categories } = useMarketCategories();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawSearchParam = searchParams?.get("search") ?? null;
  // Un query vacío o compuesto sólo por espacios no es una búsqueda real.
  // Algunos WebView restauran esa URL al volver a abrir la app y antes eso
  // dejaba portada, negocios y productos atrapados en "sin resultados".
  const searchParam = (rawSearchParam || "").trim().slice(0,120);
  const [directory,setDirectory]=useState<Directory>({businesses:[],services:[],approximate:false});
  const [searchError,setSearchError]=useState("");
  const [retry,setRetry]=useState(0);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [publicHeroProducts, setPublicHeroProducts] = useState<Product[]>([]);
  const campaign=usePublicCampaign();
  const prevLiveCampaign=useRef<Campaign|null>(null);
  const [promoRefresh,setPromoRefresh]=useState(0);
  useEffect(()=>{
    const previous=prevLiveCampaign.current;
    const next=campaign?.status==="LIVE"?campaign:null;
    prevLiveCampaign.current=next;
    if(!previous||previous.id===next?.id)return;
    const oldIds=new Set(previous.entries.map(e=>e.product));
    setAllProducts(list=>list.filter(p=>!oldIds.has(p._id)));
    setPublicHeroProducts(list=>list.filter(p=>!oldIds.has(p._id)));
    setPromoRefresh(n=>n+1);
  },[campaign]);

  const campaignOnly=searchParams?.get("campana")==="1";
  useEffect(()=>{if(campaignOnly&&campaign?.status==="LIVE")document.getElementById("offers")?.scrollIntoView({block:"start"});},[campaignOnly,campaign?.status]);
  const [featuredBusinesses, setFeaturedBusinesses] = useState<FeaturedBusiness[]>([]);
  const [publicStats, setPublicStats] = useState<PublicStats>({ totalProducts: 0, totalBusinesses: 0 });
  const [activeCategory, setActiveCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchRadiusInfo, setSearchRadiusInfo] = useState<SearchRadiusInfo | null>(null);
  const [reportedProductIds, setReportedProductIds] = useState<Set<string>>(new Set());
  const [geoBannerDismissed, setGeoBannerDismissed] = useState<boolean>(() => { if (typeof window === "undefined") return false; return localStorage.getItem("geo_banner_dismissed") === "true"; });
  const [notifBannerDismissed, setNotifBannerDismissed] = useState<boolean>(() => { if (typeof window === "undefined") return false; return localStorage.getItem("notif_banner_dismissed") === "true"; });
  const dismissGeoBanner = () => { localStorage.setItem("geo_banner_dismissed", "true"); setGeoBannerDismissed(true); };
  const dismissNotifBanner = () => { localStorage.setItem("notif_banner_dismissed", "true"); setNotifBannerDismissed(true); };
  const notifAlreadyGranted = typeof window !== "undefined" && typeof Notification !== "undefined" && Notification.permission === "granted";
  const currentUserId = (user as any)?._id || (user as any)?.id;
  const userLat = (user as any)?.lat;
  const userLng = (user as any)?.lng;
  const profileHasLoc = !!(user?.locationEnabled && Number.isFinite(userLat) && Number.isFinite(userLng));
  const {status:nearbyGeoStatus,lat:nearbyLat,lng:nearbyLng,request:requestNearbyLocation}=useNearbyLocation(!!user?.locationEnabled);
  const userHasLoc=nearbyGeoStatus==="ok"&&nearbyLat!==null&&nearbyLng!==null;
  const [userRadius] = useState<number>(() => { if (typeof window === "undefined") return 3000; const saved = localStorage.getItem("nearbyRadius"); return saved ? parseInt(saved) : 3000; });
  const buildLocationParams = (extra: Record<string, string> = {}): string => { const p = new URLSearchParams(extra); if (userHasLoc) { p.set("lat", String(nearbyLat)); p.set("lng", String(nearbyLng)); p.set("userRadius", userRadius.toString()); } if (currentUserId) p.set("userId", currentUserId); return p.toString(); };

  const [nearbyBizList, setNearbyBizList] = useState<NearbyHomeBusiness[]>([]);
  const [nearbyBizLoading, setNearbyBizLoading] = useState(false);
  const [nearbyBizError, setNearbyBizError] = useState("");
  const [nearbyBizRadius, setNearbyBizRadius] = useState<number>(() => { if (typeof window === "undefined") return 3000; const saved = localStorage.getItem("nearbyRadius"); return saved ? parseInt(saved) : 3000; });
  const geoSyncedRef = useRef<string|null>(null);
  const lastFetchedNearbyCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const nearbyRequestRevision = useRef(0);

  useEffect(() => {
    if (rawSearchParam !== null && !searchParam) {
      router.replace("/", { scroll: false });
    }
  }, [rawSearchParam, searchParam, router]);

  // The first real position enables this session and persists the profile.
  // GeoPushSync/native FCM continue to use the existing account configuration.
  useEffect(()=>{
    if(!currentUserId||!userHasLoc||nearbyLat===null||nearbyLng===null)return;
    if(geoSyncedRef.current===currentUserId)return;
    const token=localStorage.getItem("marketplace_token");
    if(!token)return;
    geoSyncedRef.current=currentUserId;
    const coords={lat:nearbyLat,lng:nearbyLng};
    if(!profileHasLoc)updateUser({locationEnabled:true,...coords});
    void fetch(API+"/push/location",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(coords)})
      .then(r=>{if(!r.ok)geoSyncedRef.current=null;}).catch(()=>{geoSyncedRef.current=null;});
    if(/RosarioMarketAndroid\//i.test(navigator.userAgent))void fetch(API+"/push-geo/location",{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(coords)}).catch(()=>{});
  },[currentUserId,userHasLoc,nearbyLat,nearbyLng,profileHasLoc,updateUser]);
  useEffect(()=>{
    if(nearbyGeoStatus==="denied"||nearbyGeoStatus==="idle"){
      nearbyRequestRevision.current++;lastFetchedNearbyCoordsRef.current=null;setNearbyBizList([]);setNearbyBizError("");setNearbyBizLoading(false);
    }
  },[nearbyGeoStatus]);
  const handleNearbyRadiusChange = (value: number) => { setSearchRadiusInfo(null); setNearbyBizRadius(value); localStorage.setItem("nearbyRadius", String(value)); lastFetchedNearbyCoordsRef.current = null; };

  const selectCategory = (slug: string) => {
    if(slug==="hospedaje"){router.push("/hospedaje-en-rosario");return;}
    // Categoría y búsqueda de texto son modos excluyentes.
    // Al elegir cualquier categoría (incluida "Todas"), limpiamos ?search=.
    if (searchParam) router.replace("/#offers", { scroll: false });
    setActiveCategory(slug);
    setNearbyBizList([]);
    setNearbyBizError("");
    lastFetchedNearbyCoordsRef.current = null;
  };

  useEffect(() => {
    // Una búsqueda nueva siempre parte de "Todas".
    if (searchParam) {
      setActiveCategory("");
      setNearbyBizList([]);
      setNearbyBizError("");
    }
    lastFetchedNearbyCoordsRef.current = null;
  }, [searchParam]);

  useEffect(() => { lastFetchedNearbyCoordsRef.current = null; }, [activeCategory]);

  useEffect(() => {
    if (searchParam || nearbyLat === null || nearbyLng === null) return;
    const last = lastFetchedNearbyCoordsRef.current;
    const moved = !last || haversineMeters(last.lat, last.lng, nearbyLat, nearbyLng) >= NEARBY_FETCH_THRESHOLD_METERS;
    if (!moved) return;
    const revision=++nearbyRequestRevision.current;
    setNearbyBizLoading(true); setNearbyBizError("");
    const effectiveRadius = nearbyBizRadius === 0 ? 999999999 : nearbyBizRadius;
    const nearbyParams = new URLSearchParams({
      lat: String(nearbyLat),
      lng: String(nearbyLng),
      radius: String(effectiveRadius),
    });
    if (activeCategory) nearbyParams.set("category", activeCategory);
    fetch(`${API}/business/nearby?${nearbyParams.toString()}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((data: NearbyHomeBusiness[]) => {
        if(revision!==nearbyRequestRevision.current)return;
        setNearbyBizList(Array.isArray(data) ? data : []);
        lastFetchedNearbyCoordsRef.current = { lat: nearbyLat, lng: nearbyLng };
      })
      .catch(() => {if(revision===nearbyRequestRevision.current)setNearbyBizError("No pudimos cargar los negocios cercanos.");})
      .finally(() => {if(revision===nearbyRequestRevision.current)setNearbyBizLoading(false);});
  }, [nearbyLat?.toFixed(4), nearbyLng?.toFixed(4), nearbyBizRadius, activeCategory, searchParam]);

  const liveNearbyBizList = nearbyBizList.map((biz) => { if (nearbyGeoStatus !== "ok" || nearbyLat === null || nearbyLng === null || !biz.location?.coordinates) return biz; const [bizLng, bizLat] = biz.location.coordinates; const distanceMeters = haversineMeters(nearbyLat, nearbyLng, bizLat, bizLng); const distanceLabel = distanceMeters < 1000 ? `${Math.round(distanceMeters)} m` : `${(distanceMeters / 1000).toFixed(1)} km`; return { ...biz, distanceMeters, distanceLabel }; });

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), searchParam ? 19000 : 7000);
    let active = true;
    setLoading(true);

    if (searchParam) {
      setSearchError("");
      setAllProducts([]);
      setDirectory({businesses:[],services:[],approximate:false});
      const params = new URLSearchParams({ q: searchParam, limit: "60" });
      const searchLat = nearbyLat;
      const searchLng = nearbyLng;
      if (searchLat !== null && searchLng !== null && Number.isFinite(searchLat) && Number.isFinite(searchLng)) {
        params.set("lat", String(searchLat));
        params.set("lng", String(searchLng));
        params.set("radius", String(nearbyBizRadius === 0 ? 999999999 : nearbyBizRadius));
      }
      if (currentUserId) params.set("userId", currentUserId);
      const searchToken = typeof window !== "undefined" ? localStorage.getItem("marketplace_token") : null;

      // Retry only transient failures. Changing the query cancels both attempts.
      const loadCatalog = async () => {
        for (let attempt = 0; attempt < 2; attempt++) {
          const request = new AbortController();
          const cancel = () => request.abort();
          controller.signal.addEventListener("abort", cancel, {once:true});
          const timer = setTimeout(cancel, attempt ? 10000 : 8000);
          try {
            const response = await fetch(`${API}/search?${params.toString()}`, {
              signal: request.signal,
              cache: "no-store",
              headers: searchToken ? { Authorization: `Bearer ${searchToken}` } : undefined,
            });
            if (response.ok) return await response.json();
            if (response.status < 500 && response.status !== 408) break;
          } catch (err) {
            if (!active || controller.signal.aborted || attempt) throw err;
          } finally {
            clearTimeout(timer);
            controller.signal.removeEventListener("abort", cancel);
          }
          if (!active || controller.signal.aborted) break;
        }
        throw new Error("Búsqueda no disponible");
      };
      loadCatalog()
        .then((data) => {
          if (!active) return;
          setAllProducts(Array.isArray(data?.products) ? dedupeById(data.products) : []);
          setSearchRadiusInfo(data?.radius?.expanded ? data.radius as SearchRadiusInfo : null);
          setDirectory({businesses:Array.isArray(data.businesses)?data.businesses:[],
            services:Array.isArray(data.services)?data.services:[],approximate:!!data.approximate});
        })
        .catch(() => {
          if (!active) return;
          setSearchRadiusInfo(null);
          setSearchError("No pudimos completar la búsqueda.");
        })
        .finally(() => {
          if (active) setLoading(false);
          clearTimeout(timeout);
        });

      return () => {
        active = false;
        clearTimeout(timeout);
        controller.abort();
      };
    }

    setSearchRadiusInfo(null);
    const filters: Record<string, string> = {};
    if (activeCategory) filters.category = activeCategory;
    if (searchParam) filters.search = searchParam;
    const readProducts = async (kind: string, limit: string): Promise<Product[]> => {
      const response = await fetch(
        `${API}/products/${kind}?${buildLocationParams({ ...filters, limit })}`,
        { signal: controller.signal, cache:"no-store" }
      );
      if (!response.ok) throw new Error(`Products: ${response.status}`);
      const data = await response.json();
      return Array.isArray(data.products) ? data.products : [];
    };
    // Start both independent reads together. Featured entries win deduplication.
    const featuredRequest = readProducts("featured", "60");
    const randomRequest = readProducts("random", "40");
    const genericRequest = fetch(
      `${API}/products?${buildLocationParams({ ...filters, limit: "50" })}`,
      { signal: controller.signal, cache:"no-store" }
    )
      .then((response) => response.ok ? response.json() : null)
      .then((data) => Array.isArray(data?.products) ? data.products as Product[] : []);

    void Promise.allSettled([featuredRequest, randomRequest, genericRequest]).then(([featuredResult, randomResult, genericResult]) => {
      if (!active) return;
      const featured = featuredResult.status === "fulfilled"
        ? featuredResult.value.filter((p) => !activeCategory || p.category === activeCategory) : [];
      const random = randomResult.status === "fulfilled" ? randomResult.value : [];
      const generic = genericResult.status === "fulfilled" ? genericResult.value : [];
      setAllProducts(dedupeById([...featured, ...random, ...generic]));
      setLoading(false);
    }).finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [currentUserId, userHasLoc, userRadius, activeCategory, searchParam, retry, promoRefresh, searchParam ? nearbyBizRadius : 0, nearbyLat?.toFixed(3), nearbyLng?.toFixed(3)]);
  useEffect(() => { if (!allProducts.length) return; const token = typeof window !== "undefined" ? localStorage.getItem("marketplace_token") : null; if (!token) { setReportedProductIds(new Set()); return; } const productIds = allProducts.filter((p) => !p._isFeatured).map((p) => p._id); if (!productIds.length) return; fetch(`${API}/reports/batch-check`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ productIds }) }).then((r) => (r.ok ? r.json() : null)).then((data) => { if (data?.reportedIds) setReportedProductIds(new Set(data.reportedIds as string[])); }).catch(() => {}); }, [allProducts]);
  useEffect(() => {
    let active = true;
    const controllers = new Set<AbortController>();

    const readList = async (url: string, timeoutMs: number) => {
      const controller = new AbortController();
      controllers.add(controller);
      const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) return [];
        const data = await response.json();
        return Array.isArray(data?.products) ? data.products : Array.isArray(data) ? data : [];
      } catch {
        return [];
      } finally {
        window.clearTimeout(timeout);
        controllers.delete(controller);
      }
    };

    const loadPublicHero = async () => {
      const firstAttempt = await Promise.all([
        readList(`${API}/products/random?limit=18`, 6500),
        readList(`${API}/products/featured?limit=18`, 6500),
        readList(`${API}/products?limit=50`, 6500),
      ]);
      let merged = dedupeById(firstAttempt.flat());

      // El backend puede tardar más en responder durante un arranque en frío.
      // Si las tres lecturas fallan juntas, hacemos una lectura pública más
      // larga para que el hero no desaparezca por un fallo transitorio.
      if (!merged.length && active) {
        merged = dedupeById(await readList(`${API}/products?limit=50`, 12000));
      }
      if (active && merged.length) setPublicHeroProducts(merged);
    };

    void loadPublicHero();

    return () => {
      active = false;
      controllers.forEach((controller) => controller.abort());
      controllers.clear();
    };
  }, [promoRefresh]);

  useEffect(() => { fetch(`${API}/products/featured-businesses`).then((r) => r.json()).then((data) => setFeaturedBusinesses(Array.isArray(data) ? data : [])).catch(() => setFeaturedBusinesses([])); }, []);

  const handleRequestGeo = () => { requestNearbyLocation(); dismissGeoBanner(); };
  const handleRequestNotifications = async () => { const Swal = (await import("sweetalert2")).default; if (typeof Notification === "undefined" && !(window as any).RosarioMarketPermissions?.requestPushOnly) { Swal.fire({ icon: "info", title: "No disponible", text: "Tu navegador no soporta notificaciones push." }); dismissNotifBanner(); return; } const r = await Swal.fire({ title: "Activar notificaciones", icon: "info", showCancelButton: true, html: "Recibí ofertas y hasta un recordatorio de producto por semana. Guardamos tus interacciones por hasta 30 días para personalizar el inicio. Queda activo hasta que lo desactives en tu perfil.", confirmButtonText: "Activar", cancelButtonText: "Ahora no", confirmButtonColor: "var(--primary)" }); if (r.isConfirmed) { const ok = await enableNotifications(); if (!ok) Swal.fire({ icon: "warning", title: "Permisos denegados", text: "Habilitá las notificaciones desde la configuración." }); } dismissNotifBanner(); };

  const radiusLabel = userRadius === 0 ? "todo el país" : userRadius >= 1000 ? `${userRadius / 1000} km` : `${userRadius} m`;
  const categoryName = categories.find((c) => c.slug === activeCategory)?.name || activeCategory;
  const liveCampaign=campaign?.status==="LIVE"&&!campaign.test?campaign:null;
  const campaignTitle=liveCampaign?.type==="BLACK"?"Black Friday":"Cyber Monday";
  const sectionTitle = campaignOnly&&liveCampaign?`Ofertas de ${campaignTitle}`:searchParam ? `Resultados para "${searchParam}"` : activeCategory ? `${categoryName} - Ofertas` : userHasLoc ? `Ofertas en ${radiusLabel}` : "Ofertas del día";
  // El hero nunca repite productos para completar lugares.
  // En inicio usa un pool público aleatorio; si hay 4 o más, el slider
  // va rotando de a 3 entre productos distintos.
  const entries=new Map((liveCampaign?.entries||[]).map(e=>[e.product,e]));
  const decorate=(p:Product):Product=>{
    const e=entries.get(p._id);
    return e&&liveCampaign?{...p,price:e.promoPrice,discount:e.discount,originalPrice:e.reference,stock:e.soldOut?0:e.stock??p.stock,flashOffer:undefined,campaign:{...e,type:liveCampaign.type}}:p;
  };
  const known=new Map(dedupeById([...allProducts,...publicHeroProducts]).map(p=>[p._id,p]));
  const campaignProducts=(liveCampaign?.entries||[]).map(e=>decorate(known.get(e.product)||{
    _id:e.product,name:e.name,price:e.reference,image:e.image,stock:e.soldOut?0:e.stock,category:e.category,
    business:{_id:e.business,name:e.businessName||"Comercio participante",city:e.businessCity||"",logo:e.businessLogo,verified:e.businessVerified}
  }));
  const heroProducts = dedupeById([...(searchParam&&allProducts.length?[...allProducts,...publicHeroProducts]:[...publicHeroProducts,...allProducts]).map(decorate),...campaignProducts])
    .filter(p=>!reportedProductIds.has(p._id));
  const hasFeatured = allProducts.some((p) => p._isFeatured);
  const gridProducts = dedupeById(campaignOnly&&liveCampaign?campaignProducts:[...allProducts.map(decorate),...(!searchParam&&!activeCategory?campaignProducts:[])]).filter(p=>!reportedProductIds.has(p._id));
  const formatRadius = (meters: number) => meters === 0
    ? "todo el país"
    : meters >= 1000
      ? `${meters / 1000} km`
      : `${meters} m`;
  const radiusExpansionMessage = searchRadiusInfo?.expanded
    ? searchRadiusInfo.effective === 0
      ? `No encontramos resultados a ${formatRadius(searchRadiusInfo.requested)}. Ampliamos esta búsqueda a todo el país.`
      : `No encontramos resultados a ${formatRadius(searchRadiusInfo.requested)}. Ampliamos esta búsqueda a ${formatRadius(searchRadiusInfo.effective)}.`
    : "";
  const displayedNearbyRadius = searchRadiusInfo?.expanded
    ? searchRadiusInfo.effective
    : nearbyBizRadius;
  const showNotifBanner = !!user && user.productAlerts===undefined && !user.notificationsEnabled && !notifBannerDismissed && !notifAlreadyGranted;

  if (searchParam) return <MainLayout>
    <HomeHero showRegister={!user} searchValue={searchParam}/>
    {isOfficialSearch(searchParam)&&<div className="section" style={{paddingBottom:0}}><OfficialStoreSpotlight/></div>}
    <CatalogResults key={searchParam} query={searchParam} products={gridProducts} directory={directory}
      card={p=><ProductCard key={p._id} product={p} currentUserId={currentUserId}/>}
      loading={loading} error={searchError} retry={()=>setRetry(v=>v+1)}
      radius={nearbyBizRadius} onRadius={handleNearbyRadiusChange} notice={radiusExpansionMessage}
      located={!!userHasLoc || (nearbyLat!==null && nearbyLng!==null)}/>
    <WantedBanner/>
  </MainLayout>;

  return <MainLayout><style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style><HomeHero showRegister={!user} searchValue={searchParam}>{heroProducts.length > 0 && <HeroSlider products={heroProducts} />}</HomeHero>{campaign&&<CampaignDisplay campaign={campaign}/>}<WantedBanner/><CourierHomeLink/>{!searchParam && <PersonalProducts/>}<NearbyBusinessesSection geoStatus={nearbyGeoStatus} businesses={liveNearbyBizList} loading={nearbyBizLoading} error={nearbyBizError} radius={displayedNearbyRadius} radiusNotice={radiusExpansionMessage} onRadiusChange={handleNearbyRadiusChange} onRequestLocation={requestNearbyLocation} live={nearbyGeoStatus === "ok"} />{nearbyGeoStatus === "idle" && !geoBannerDismissed && <div style={{ padding: "1.5rem 1.5rem 0" }}><div className="geo-banner"><span className="geo-banner-icon"><MapPin size={26} /></span><div className="geo-banner-text"><h3>¿Querés ver ofertas cerca tuyo?</h3><p>Activá tu ubicación y te mostramos los mejores productos de tu zona.</p></div><div className="geo-banner-actions"><button className="btn btn-primary" onClick={handleRequestGeo}>Activar ubicación</button><button className="btn btn-ghost" style={{ color: "rgba(255,255,255,0.5)" }} onClick={dismissGeoBanner}>✕</button></div></div></div>}{showNotifBanner && <div style={{ padding: "1rem 1.5rem 0" }}><div className="geo-banner"><span className="geo-banner-icon"><Bell size={26} /></span><div className="geo-banner-text"><h3>Activá las notificaciones</h3><p>Hola {user.name.split(" ")[0]}, no te pierdas ofertas exclusivas de tus favoritos.</p></div><div className="geo-banner-actions"><button className="btn btn-primary" onClick={handleRequestNotifications}>Activar</button><button className="btn btn-ghost" onClick={dismissNotifBanner}>✕</button></div></div></div>}<FlashOffersSection products={allProducts.filter(p=>!entries.has(p._id))} />{featuredBusinesses.length > 0 && <section className="section"><FeaturedBusinessesSlider businesses={featuredBusinesses} /></section>}<section className="section"><div className="section-header"><div><h2 className="section-title">Categorías</h2><p className="section-subtitle">Explorá por rubro</p></div></div><div className="categories-grid"><div className={`category-card ${!activeCategory ? "active" : ""}`} onClick={() => selectCategory("")}><Tag size={30} /><span className="category-name">Todas</span></div>{categories.map((cat) => <div key={cat.slug} className={`category-card ${activeCategory === cat.slug ? "active" : ""}`} onClick={() => selectCategory(cat.slug)}><CategoryIcon name={cat.iconName} size={24} /><span className="category-name">{cat.name}</span></div>)}</div></section><section className="section" id="offers" style={{scrollMarginTop:"95px"}}><div className="section-header"><div><h2 className="section-title"><span className="section-title-icon">{hasFeatured ? <Crown size={20} style={{ color: "#f97316" }} /> : userHasLoc ? <MapPin size={20} /> : <TrendingUp size={20} />}</span>{sectionTitle}</h2><p className="section-subtitle">{gridProducts.length} {gridProducts.length===1?"producto":"productos"}</p></div></div>{liveCampaign&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:16}}><Link className={campaignOnly?"btn btn-outline":"btn btn-primary"} href="/#offers">Todos los productos</Link><Link className={campaignOnly?"btn btn-primary":"btn btn-outline"} href="/?campana=1#offers">{campaignTitle}</Link></div>}{loading&&!campaignOnly ? <div style={{ textAlign: "center", padding: "3rem" }}><Clock size={32} /><p>Cargando ofertas...</p></div> : gridProducts.length === 0 ? <div style={{ textAlign: "center", padding: "3rem" }}><Search size={48} /><h3>No encontramos resultados</h3></div> : <div className="products-grid">{gridProducts.map((p, i) => <ProductCard key={`${p._id}-${i}`} product={p} currentUserId={currentUserId} />)}</div>}</section><div className="banner" style={{ margin: "0 1.5rem" }}><div><h2>¿Tenés un negocio?</h2><p>Publicá tus productos y hacé que más personas de Rosario te encuentren.</p></div><a href="/register" className="btn btn-white">Empezar gratis</a></div><FlashOfferOverlay products={allProducts.filter(p=>!entries.has(p._id))} /></MainLayout>;
}

function ProductCard({ product, currentUserId }: { product: Product; currentUserId?: string }) {
  const { addToCart } = useCart();
  const [liked, setLiked] = useState(false);
  const [justShared, setJustShared] = useState(false);
  const isFeatured = product._isFeatured === true;
  const isOutOfRange = product._outOfRange === true;
  const isFlash = product.flashOffer?.active === true;
  const bizId = product.business?._id;
  const bizName = product.business?.name;
  const bizCity = product.business?.city;
  const followers = product.business?.followers?.length ?? 0;
  const rating = product.business?.rating ?? 0;
  const totalRatings = product.business?.totalRatings ?? 0;
  const flashDiscount = product.flashOffer?.discount ?? 0;
  const flashBase = flashBasePrice(product);
  const flashFinalPrice = isFlash ? computeFlashFinalPrice(product) : product.price;

  const handleCart = () => product.stock===0?undefined:addToCart({ _id: product._id, productId: product._id, name: product.name, price: isFlash ? Number(flashFinalPrice.toFixed(2)) : product.price, originalPrice: isFlash ? flashBase : product.originalPrice, discount: isFlash ? flashDiscount : product.discount, image: product.image, businessId: bizId, businessName: bizName, businessPhone: product.business?.phone || "", stock: product.stock ?? 99, isFlashOffer: isFlash } as any);
  const handleLike = async (e: React.MouseEvent) => { e.preventDefault(); if (!currentUserId) { const Swal = (await import("sweetalert2")).default; Swal.fire({ icon: "info", title: "Iniciá sesión", timer: 2000, showConfirmButton: false }); return; } setLiked((v) => !v); };
  const handleShare = async (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); const url = shareUrlFor(product._id); const shareData = { title: product.name, text: `${product.name} - $${product.price.toLocaleString()}`, url }; if (typeof navigator !== "undefined" && (navigator as any).share) { try { await (navigator as any).share(shareData); } catch {} return; } try { await navigator.clipboard.writeText(url); setJustShared(true); setTimeout(() => setJustShared(false), 1800); } catch { const Swal = (await import("sweetalert2")).default; Swal.fire({ icon: "info", title: "Enlace para compartir", text: url }); } };

  return (
    <article className={`product-card ${isFeatured ? "product-card--featured" : ""} ${isFlash ? "product-card--flash" : ""}`}>
      <ProductView business={bizId} product={product._id} />
      <div className="product-image-wrap">
        <MarketImage decoding="async" src={imgUrl(product.image)} alt={product.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} onError={(e) => { e.currentTarget.src = "/assets/offerton.png"; e.currentTarget.classList.add("is-fallback"); e.currentTarget.style.objectFit = "contain"; e.currentTarget.style.padding = "12px"; e.currentTarget.style.background = "#f8fafc"; }} />
        {!isFlash && !product.campaign && product.discount ? <span className="product-discount-badge">-{product.discount}%</span> : null}
        {isFlash && <span className="product-flash-badge"><Zap size={10} fill="#111" strokeWidth={0} /> FLASH -{flashDiscount}%</span>}
        {!isFlash && isFeatured && <span className="product-featured-badge"><Crown size={10} /> Destacado</span>}
        <div className="product-image-actions">
          <button className="product-fav-btn product-fav-btn--always" onClick={handleShare} aria-label="Compartir producto" title="Compartir"><Share2 size={16} style={{ color: justShared ? "#22c55e" : "#6b7280" }} /></button>
          <button className="product-fav-btn product-fav-btn--always" onClick={handleLike} aria-label="Guardar producto" title="Guardar"><span style={{ fontSize: "1.08rem", color: liked ? "#ef4444" : "#6b7280" }}>{liked ? "♥" : "♡"}</span></button>
        </div>
        {justShared && <span className="product-share-toast">¡Enlace copiado!</span>}
      </div>

      {isFlash && <div className="product-flash-strip"><Zap size={10} fill="#f59e0b" strokeWidth={0} /><span>Oferta por tiempo limitado · {formatFlashTime(product.flashOfferSecondsLeft)}</span></div>}
      {!isFlash && isFeatured && isOutOfRange && <div className="product-out-range"><Sparkles size={11} /><span>No está cerca, pero te lo acercamos</span></div>}

      <div className="product-body">
        <div className="product-store-row">
          {bizId ? <Link href={`/negocio/${bizId}`} className="product-business">{bizName}{bizCity ? ` · ${bizCity}` : ""}{product.business?.verified && <CheckCircle size={12} />}</Link> : <span className="product-business">{bizName}{bizCity ? ` · ${bizCity}` : ""}</span>}
          <OfficialBadge businessId={bizId}/>
        </div>

        <div className="product-rating-row">
          {followers > 0 && <span className="product-followers"><Users size={11} /> {followers} {followers===1?"seguidor":"seguidores"}</span>}
        </div>

        <CampaignLabel product={product}/>
        <h3 className="product-name">{product.name}</h3>
        <div className="product-prices">
          {isFlash ? <><span className="product-price product-price--flash">${flashFinalPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span><span className="product-original">${flashBase.toLocaleString()}</span></> : <><span className="product-price">${product.price.toLocaleString()}</span>{product.originalPrice && <span className="product-original">${product.originalPrice.toLocaleString()}</span>}</>}
        </div>
      </div>

      <div className="product-card-footer">
        <button className="btn btn-primary product-cart-btn" onClick={handleCart} disabled={product.stock===0}><ShoppingCart size={16} /> {product.stock===0?"Sin stock":"Agregar al carrito"}</button>
        {bizId && <StoreLink href={`/negocio/${bizId}`} productId={product._id} className="product-secondary-btn product-visit-btn"><StoreAction/></StoreLink>}
        <div className="product-report-row"><ReportModal targetType="product" targetId={product._id} targetName={product.name} token={typeof window !== "undefined" ? localStorage.getItem("marketplace_token") || "" : ""} onRequireAuth={async () => { const Swal = (await import("sweetalert2")).default; Swal.fire({ icon: "info", title: "Iniciá sesión para reportar", timer: 2000, showConfirmButton: false }); }} /></div>
      </div>
    </article>
  );
}

export default function HomeContent() {
  return <Suspense fallback={<MainLayout><HomeHero /></MainLayout>}><HomePageBody /></Suspense>;
}



