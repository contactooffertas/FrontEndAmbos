"use client";
import MarketImage from "./MarketImage";
import { WantedLink, useWantedCount } from "../busquedas/Entry";

import { useEffect, useRef, useState } from "react";
import {useSuggestion} from "../mis-productos/DiscountSuggestion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../context/authContext";
import { useCart } from "../context/cartContext";
import CategoryIcon from "./cateroryicon";
import { useMarketCategories } from "../hooks/useMarketCategories";
import { containsForbiddenContent } from "../lib/contentPolicy";
import "../styles/navbar.css";
import "./marketMobile.css";
import LodgingIcon from "./LodgingIcon";
import { X, Heart, Clapperboard, Home, Search, User, Package, Store, LogOut, ChevronDown, ShoppingCart, Bell, MessageCircle, Handshake, Shield, MapPin, Wrench, Smartphone, CalendarDays } from "lucide-react";

// Navbar validado para Turbopack.
const API="https://new-backend-lovat.vercel.app/api";
const noticeKind=(kind?:string)=>kind==="seller-order"?"Ventas":kind==="buyer-order"?"Compras":kind==="chat"?"Mensajes":kind==="announcement"?"Novedades":kind==="promo"?"Campañas":kind==="lodging"?"Hospedaje":kind==="courier"?"Cadetería":"Avisos";
type Notice={id:string;title:string;body:string;url?:string;kind?:"announcement"|"chat"|"seller-order"|"buyer-order"|"promo"|"lodging"|"courier";invitation?:boolean};

export default function Navbar(){
  const {user,logout}=useAuth();
  const wantedCount=useWantedCount(!!user);
  const pathname=usePathname() || "/";
  const [dockTab,setDockTab]=useState("");
  useEffect(()=>{
    const sync=()=>setDockTab(location.pathname==="/panel"&&new URLSearchParams(location.search).get("tab")==="favorites"?"favorites":location.pathname==="/"&&location.hash==="#negocios-cerca"?"near":"");
    sync();
    window.addEventListener("hashchange",sync);
    window.addEventListener("popstate",sync);
    return ()=>{window.removeEventListener("hashchange",sync);window.removeEventListener("popstate",sync)}
  },[pathname]);
  const {categories:NAV_CATEGORIES}=useMarketCategories();
  const {cartCount}=useCart();

  const router=useRouter();
  const [dropdownOpen,setDropdownOpen]=useState(false);
  const [searchQuery,setSearchQuery]=useState("");
  const [choices,setChoices]=useState<string[]>([]);
  useEffect(()=>{
    const q=searchQuery.trim();
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      if(q.length<2 || containsForbiddenContent(q))return;
      try{
        const response=await fetch(API+"/search/suggest?q="+encodeURIComponent(q)+"&limit=8",{signal:controller.signal});
        if(!response.ok)return;
        const data=await response.json();
        if(!controller.signal.aborted)setChoices(data.suggestions.map((item:{text:string})=>item.text));
      }catch{/* La búsqueda manual sigue disponible. */}
    },260);
    return ()=>{clearTimeout(timer);controller.abort()};
  },[searchQuery]);
  const [highlight,setHighlight]=useState<Notice|null>(null);
  useEffect(()=>{if(!highlight)return;const timer=setTimeout(()=>setHighlight(null),6500);return()=>clearTimeout(timer)},[highlight]);
  const [regular,setNotices]=useState<Notice[]>([]);
  const offer=useSuggestion(user?.role==="seller"?user.id:undefined);
  const notices:Notice[]=offer?[{id:"discount-"+offer.key,title:"Sugerencia para tu negocio",body:offer.name+" · Revisá un 5 % por 24 h",url:"/mis-productos"},...regular]:regular;
  const [notifOpen,setNotifOpen]=useState(false);
  const [chatUnread,setChatUnread]=useState(0);
  const [pendingOrders,setPendingOrders]=useState(0);
  const dropdownRef=useRef<HTMLDivElement>(null);
  const notifRef=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    const close=(e:MouseEvent)=>{
      if(dropdownRef.current&&!dropdownRef.current.contains(e.target as Node))setDropdownOpen(false);
      if(notifRef.current&&!notifRef.current.contains(e.target as Node))setNotifOpen(false);
    };
    document.addEventListener("mousedown",close);
    return()=>document.removeEventListener("mousedown",close);
  },[]);

  useEffect(()=>{setDropdownOpen(false);setNotifOpen(false)},[pathname]);

  useEffect(()=>{
    setHighlight(null);setNotices([]);setPendingOrders(0);setChatUnread(0);
    if(!user)return;
    const token=localStorage.getItem("marketplace_token");
    if(!token)return;
    let cancelled=false;
    let previous=new Set<string>();
    let sequence=0;
    let loadedOnce=false;
    let lodgingCache:Notice[]=[];
    let lodgingCheckedAt=0;

    const loadCenter=async()=>{
      if(document.hidden)return;
      const run=++sequence;
      try{
        const checkLodging=Date.now()-lodgingCheckedAt>=30000;
        const [annRes,chatRes,ordersRes,purchaseRes,promoRes,lodgingRes]=await Promise.all([
          fetch(`${API}/announcements/active`,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"}),
          fetch(`${API}/chat/conversations`,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"}),
          fetch(`${API}/orders/${(user.role==="seller"||user.adminCommerce)?"seller":"my"}`,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"})
          ,(user.role==="seller"||user.adminCommerce)?fetch(API+"/orders/my",{headers:{Authorization:"Bearer "+token},cache:"no-store"}):null,
          fetch(API+"/promo/updates",{headers:{Authorization:"Bearer "+token},cache:"no-store"}),
          checkLodging?fetch(API+"/lodging/notices",{headers:{Authorization:"Bearer "+token},cache:"no-store"}):null
        ].map(async request=>{try{return await request}catch{return null}}));

        if(cancelled||run!==sequence)return;
        const annData=annRes?.ok?await annRes.json():{announcements:[]};
        const chats=chatRes?.ok?await chatRes.json():[];
        const purchases=purchaseRes?.ok?await purchaseRes.json():[];
        const sellerOrders=ordersRes && ordersRes.ok ? await ordersRes.json() : [];
        if(cancelled||run!==sequence)return;

        const invitation=promoRes?.ok?await promoRes.json():null;
        if(lodgingRes?.ok){const rows=await lodgingRes.json();if(Array.isArray(rows)){lodgingCache=rows;lodgingCheckedAt=Date.now();}}
        if(cancelled||run!==sequence)return;
        const announcements=Array.isArray(annData?.announcements)?annData.announcements:[];
        const unseenAnnouncements=announcements.filter((x:any)=>!localStorage.getItem(`rm_nav_ann_seen_${x._id}`));
        const chatItems=Array.isArray(chats)?chats.filter((c:any)=>Number(c.unreadCount||0)>0):[];
        const unreadTotal=chatItems.reduce((sum:number,c:any)=>sum+Number(c.unreadCount||0),0);
        setChatUnread(unreadTotal);
        const sales=(user.role==="seller"||user.adminCommerce)&&Array.isArray(sellerOrders)?sellerOrders.filter(o=>!o.sellerSeenAt&&(["pending","delivered","returned"].includes(o.status)||o.payment?.status==="verifying"||o.payment?.refundStatus==="requested"||o.deliveryReviewRequestedAt)):[];
        const mine=(user.role==="seller"||user.adminCommerce)?purchases:sellerOrders;
        const bought=Array.isArray(mine)?mine.filter(o=>!o.buyerStatusSeenAt&&(["confirmed","shipped","delivered","returned"].includes(o.status)||o.payment?.status==="rejected")):[];
        setPendingOrders(sales.length);

        const annNotices:Notice[]=unseenAnnouncements.slice(0,20).map((x:any)=>({
          id:String(x._id),
          title:String(x.title||"Aviso de Rosario Market"),
          body:String(x.message||""),
          url:x.link,
          kind:"announcement"
        }));
        const chatNotices:Notice[]=chatItems.slice(0,10).map((c:any)=>({
          id:`chat-${c._id}-${c.lastMessage?._id||c.updatedAt||c.unreadCount}`,
          title:`Mensaje de ${c.other?.name||"un usuario"}`,
          body:c.lastMessage?.text?String(c.lastMessage.text):"Te enviaron una imagen",
          url:`/chatpage?conversationId=${c._id}`,
          kind:"chat"
        }));
        function orderNotice(o:any,seller:boolean):Notice{
          const title=seller?
            o.status==="delivered"?"Entrega confirmada":o.status==="returned"?"Pedido devuelto":o.payment?.refundStatus==="requested"?"Reintegro solicitado":o.payment?.status==="verifying"?"Pago para verificar":o.deliveryReviewRequestedAt?"Revisar entrega":"Nueva compra"
            :o.payment?.status==="refunded"?"Reintegro informado":o.payment?.status==="rejected"?"Revisá tu pago":o.status==="shipped"?"Pedido despachado":o.status==="confirmed"?(o.payment?.status==="paid"?"Pago confirmado":"Pedido aceptado"):o.status==="delivered"?"Pedido entregado":"Pedido devuelto";
          return {id:"order-"+o._id+"-"+title,title,body:(seller?o.buyer?.name||"Comprador":o.businessName||"Negocio")+" · #"+String(o._id).slice(-8).toUpperCase(),url:seller?"/ordenes":"/panel?tab=purchases",kind:seller?"seller-order":"buyer-order"};
        }
        const promoNotices:Notice[]=invitation?.id&&(invitation.invitation||!localStorage.getItem(`rm_promo_seen_${user.id}_${invitation.id}`))?[{...invitation,kind:"promo"}]:[];
        const events:Notice[]=[...lodgingCache,...promoNotices,...bought.map(o=>orderNotice(o,false)),...sales.map(o=>orderNotice(o,true)),...chatNotices];
        // Native FCM and an opted-in web browser already display chat notifications.
        // Keep the inbox and its badge, but do not issue a second popup.
        const native=!!(window as any).RosarioMarketPush;
        const webPush=typeof Notification!=="undefined"&&Notification.permission==="granted";
        const fresh=events.find(n=>!previous.has(n.id)&&((n.kind!=="chat"&&n.kind!=="lodging"&&n.kind!=="courier")||(!native&&!webPush)));
        if(loadedOnce&&fresh&&!document.hidden)setHighlight(fresh);
        loadedOnce=true;
        previous=new Set(events.map(n=>n.id));
        setNotices([...events,...annNotices]);
      }catch{}
    };

    void loadCenter();
    const interval=setInterval(loadCenter,10000);
    const onFocus=()=>{lodgingCheckedAt=0;void loadCenter()};
    const onOrdersRead=()=>void loadCenter();
    window.addEventListener("focus",onFocus);
    document.addEventListener("visibilitychange",onFocus);
    window.addEventListener("rm-orders-read",onOrdersRead);
    window.addEventListener("rm-chat-push",onFocus);
    window.addEventListener("rm-promo-updated",onFocus);
    window.addEventListener("rm-lodging-notice-read",onFocus);
    return()=>{cancelled=true;clearInterval(interval);window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onFocus);window.removeEventListener("rm-orders-read",onOrdersRead);window.removeEventListener("rm-chat-push",onFocus);window.removeEventListener("rm-promo-updated",onFocus);window.removeEventListener("rm-lodging-notice-read",onFocus)};
  },[user?.id,user?.role,user?.adminCommerce]);

  const openNotice=async(n:Notice)=>{
    setHighlight(null);
    setNotices(prev=>prev.filter(x=>x.id!==n.id));
    setNotifOpen(false);
    const token=localStorage.getItem("marketplace_token");
    if(token && (n.kind==="seller-order"||n.kind==="buyer-order")){
      void fetch(`${API}/orders/${n.kind==="seller-order"?"seller":"my"}/read`,{method:"PATCH",headers:{Authorization:`Bearer ${token}`}}).catch(()=>null);
      setPendingOrders(0);
    }
    if(token&&(n.kind==="lodging"||n.kind==="courier")){await fetch(API+"/lodging/notices/"+encodeURIComponent(n.id)+"/read",{method:"PATCH",headers:{Authorization:"Bearer "+token}}).catch(()=>null);window.dispatchEvent(new Event("rm-lodging-notice-read"));}
    if(n.kind==="promo") localStorage.setItem(`rm_promo_seen_${user?.id}_${n.id}`,"1");
    if(n.kind==="announcement") localStorage.setItem(`rm_nav_ann_seen_${n.id}`,"1");
    if(n.url) router.push(n.url);
  };

  const handleSearch=(e:React.FormEvent)=>{e.preventDefault();const q=searchQuery.trim();if(containsForbiddenContent(q)){setSearchQuery("");return;}if(q)router.push(`/?search=${encodeURIComponent(q)}#offers`)};
  const currentSlug=pathname.startsWith("/categoria/")?(pathname.split("/categoria/")[1]?.split("?")[0]??""):"";

  return <>
    {user&&highlight&&!notifOpen&&!dropdownOpen&&<div role="status" className="rmNoticeToast"><button onClick={()=>void openNotice(highlight)}><img className="rmAlertMark" src="/assets/navbarbolsa.png" alt=""/><span><em className="rmAlertKind">Rosario Market · {noticeKind(highlight.kind)}</em><strong>{highlight.title}</strong><small>{highlight.kind==="chat"?"Abrir conversación":highlight.body}</small></span></button><button aria-label="Descartar aviso" onClick={()=>setHighlight(null)}><X size={19}/></button></div>}
    <header className="navbar"><div className="navbar-inner">
      <Link href="/" className="navbar-logo" aria-label="Rosario Market — Ir al inicio">
        <span className="navbar-logo-badge"><img src="/assets/navbarbolsa.png" alt="" className="navbar-logo-badge-img"/></span>
        <span className="navbar-logo-wordmark"><span className="navbar-logo-word-main">Rosario</span><span className="navbar-logo-word-accent">Market</span></span>
      </Link>
      <form className="navbar-search" onSubmit={handleSearch}><Search size={16} className="navbar-search-icon"/><input placeholder="¿Qué estás buscando?" aria-label="Buscar productos, negocios y servicios" maxLength={120} list="rm-catalog-suggestions" autoComplete="off" value={searchQuery} onChange={e=>{setChoices([]);setSearchQuery(e.target.value)}}/><datalist id="rm-catalog-suggestions">{choices.map(text=><option key={text} value={text}/>)}</datalist></form>
      <div className="navbar-actions">
        {user&&<div ref={notifRef} style={{position:"relative"}}>
          <button className="bell-btn" aria-expanded={notifOpen} onClick={()=>setNotifOpen(v=>!v)} title="Notificaciones" aria-label="Notificaciones"><Bell size={22}/>{notices.length>0&&<span className="badge">{notices.length>9?"9+":notices.length}</span>}</button>
          {notifOpen&&<div className="notif-panel"><div className="notif-head"><img className="rmAlertMark" src="/assets/navbarbolsa.png" alt=""/><div><em className="rmAlertKind">Rosario Market</em><b>Notificaciones</b></div></div>{notices.length===0?<div className="notif-empty">No tenés notificaciones</div>:notices.map(n=><button key={n.id} className="notif-row" onClick={()=>void openNotice(n)}><em className="rmAlertKind">{noticeKind(n.kind)}</em><b>{n.title}</b><span>{n.body}</span>{n.kind==="promo"&&<strong style={{color:"#b45309"}}>{n.invitation?"Ver invitación":"Ver campaña"}</strong>}</button>)}</div>}
        </div>}
        {user&&<Link href="/panel?tab=cart" className="cart-button" aria-label="Carrito"><ShoppingCart size={23}/>{cartCount>0&&<span className="cart-badge">{cartCount}</span>}</Link>}
        {user?<div className="user-menu" ref={dropdownRef}>
          <button className="user-button" aria-label="Menú de cuenta" aria-expanded={dropdownOpen} onClick={()=>setDropdownOpen(v=>!v)}>{user.avatar?<MarketImage src={user.avatar} alt=""/>:<User size={18}/>}<span>{user.name||"Mi cuenta"}</span><ChevronDown size={15}/></button>
          {dropdownOpen&&<div className="user-dropdown rmAccount" onKeyDown={e=>{if(e.key==="Escape"){setDropdownOpen(false);dropdownRef.current?.querySelector("button")?.focus()}}}>
            <div className="rmAccountHead"><strong>{user.name||"Mi cuenta"}</strong><button type="button" aria-label="Cerrar menú" onClick={()=>setDropdownOpen(false)}><X size={21}/></button></div>
            <div className="rmAccountLinks" onClick={e=>{if((e.target as Element).closest("a"))setDropdownOpen(false)}}>
            {user.role==="admin"&&<><Link className="rmAdminLink" href="/admin"><Shield size={19}/>Panel de administración</Link><Link href="/hospedaje/admin"><LodgingIcon size={23}/>Revisar hospedajes</Link><Link href="/cadeteria/admin"><Package size={17}/>Administrar cadetería</Link></>}
            <Link href="/profile"><User size={15}/>Mi perfil</Link>
            <Link href="/apariencia"><Smartphone size={15}/>Icono de la app</Link>
            {(user.role==="seller"||user.adminCommerce||user.role==="admin")&&<Link href="/campanas"><CalendarDays size={15}/>Campañas</Link>}
            <Link href="/#negocios-cerca"><MapPin size={15}/>Negocios cerca</Link>
            <Link href="/chatpage"><MessageCircle size={15}/>Mensajes</Link>
            <Link href="/servicios"><Wrench size={15}/>Profesionales</Link>
            <Link href="/hospedaje/gestion"><LodgingIcon size={23}/>Mis hospedajes</Link><Link href="/cadeteria"><Package size={17}/>Cadetería</Link>
            <Link href="/programa-afiliados"><Handshake size={15}/>Afiliados</Link>
            {(user.role==="seller"||user.adminCommerce)&&<><Link href="/negocio"><Store size={15}/>Mi negocio</Link><Link href="/videos/gestion"><Clapperboard size={18}/>Mis videos{!user.adminCommerce?" · Plus":""}</Link><Link href="/mis-productos"><Package size={15}/>Mis productos</Link><Link href="/ordenes"><Package size={15}/>Panel comercial{pendingOrders>0&&<span className="badge" style={{position:"static",marginLeft:"auto"}}>{pendingOrders>9?"9+":pendingOrders}</span>}</Link></>}
            <Link href="/panel?tab=favorites"><Heart size={17}/>Favoritos</Link><Link href="/panel?tab=purchases"><Package size={15}/>Mis compras</Link>
            <Link href="/eliminaUsuario"><Shield size={15}/>Eliminar cuenta</Link>
            </div><button type="button" className="rmExit" onClick={()=>{setDropdownOpen(false);void logout();router.replace("/")}}><LogOut size={20}/>Cerrar sesión</button>
          </div>}
        </div>:<div className="auth-buttons"><Link href="/login" className="login-link">Iniciar sesión</Link><Link href="/register" className="register-button">Registrarse</Link></div>}
      </div>
    </div></header>
    <nav className="rmDock" aria-label="Menú principal">
      <Link href="/" onClick={()=>setDockTab("")} aria-current={!notifOpen&&pathname==="/"&&dockTab!=="near"?"page":undefined}><Home/>Inicio</Link>
      <Link href="/#negocios-cerca" onClick={()=>setDockTab("near")} aria-current={!notifOpen&&pathname==="/"&&dockTab==="near"?"location":undefined}><Store/>Negocios</Link>
      <WantedLink count={wantedCount} dock current={!notifOpen&&pathname==="/busquedas"}/>
      <Link href={user?"/panel?tab=favorites":"/login"} onClick={()=>setDockTab("favorites")} aria-current={!notifOpen&&pathname==="/panel"&&dockTab==="favorites"?"page":undefined}><Heart/>Favoritos</Link>
      <Link href="/videos" aria-current={!notifOpen&&pathname.startsWith("/videos")?"page":undefined}><Clapperboard aria-hidden="true"/>Videos</Link>
      <Link href={user?"/profile":"/login"} aria-current={!notifOpen&&pathname==="/profile"?"page":undefined}><User/>Mi cuenta</Link>
    </nav>
    <nav className="category-bar"><div className="category-bar-inner"><WantedLink count={wantedCount}/>{NAV_CATEGORIES.some(c=>c.slug==="hospedaje")&&<Link href="/hospedaje-en-rosario" className={`category-item ${pathname.startsWith("/hospedaje")?"active":""}`} title="Hospedaje" aria-label="Hospedaje" style={{display:"flex",flexDirection:"column",gap:2,fontSize:".68rem",fontWeight:700}}><LodgingIcon size={34} className="rm-brand-nav-icon"/>Hospedaje</Link>}<Link className={`category-item rm-video-nav ${pathname.startsWith("/videos")?"active":""}`} href="/videos" aria-label="Videos"><img src="/assets/cadeteria/video.webp" className="rm-brand-nav-icon" alt="" aria-hidden="true"/></Link><Link href="/servicios" className={`category-item ${pathname.startsWith("/servicios")?"active":""}`} title="Profesionales" aria-label="Profesionales"><img src="/assets/cadeteria/professionals.webp" className="rm-brand-nav-icon" alt="" aria-hidden="true"/></Link>{user?.role==="seller"&&<Link href="/ordenes" className={`category-item ${pathname==="/ordenes"?"active":""}`} title="Órdenes"><img src="/assets/cadeteria/package.webp" className="rm-brand-nav-icon" alt="" aria-hidden="true"/>{pendingOrders>0&&<span className="badge">{pendingOrders>9?"9+":pendingOrders}</span>}</Link>}{NAV_CATEGORIES.filter(c=>c.slug!=="hospedaje").map(c=><Link key={c.id} href={c.slug==="hospedaje"?"/hospedaje-en-rosario":`/categoria/${c.slug}`} className={`category-item ${currentSlug===c.slug?"active":""}`} title={c.name} aria-label={c.name}><CategoryIcon name={c.iconName} size={29}/></Link>)}</div></nav>
    <style>{`.bell-btn{position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:8px;border:1.5px solid #f97316;background:#1c1c1c;color:#f97316;cursor:pointer}.badge{position:absolute;top:-5px;right:-5px;background:#ef4444;color:#fff;border-radius:99px;font-size:9px;padding:2px 4px}.notif-panel{position:fixed;top:4.5rem;left:.5rem;right:.5rem;max-width:340px;margin-left:auto;max-height:70vh;overflow:auto;background:#111;border:1px solid #ffffff1a;border-radius:14px;z-index:99999;color:white}.notif-head{display:flex;justify-content:space-between;padding:.75rem 1rem}.notif-head button,.notif-row{background:none;border:0;color:inherit}.notif-row{width:100%;display:flex;flex-direction:column;text-align:left;padding:.75rem 1rem;border-top:1px solid #ffffff12}.notif-empty{padding:1rem;color:#aaa}`}</style>
  </>;
}



