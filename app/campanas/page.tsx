"use client";
import {useCallback,useEffect,useState} from "react";
import {Lock,ShoppingBag,CalendarDays,FlaskConical,Palette,Check} from "lucide-react";
import MainLayout from "../componentes/MainLayout";
import {useAuth} from "../context/authContext";
import {Campaign,promoFetch,themes,titleOf,money} from "../lib/promo";
import {CampaignDisplay} from "../componentes/PromoBanner";
type Product={_id:string;name:string;price:number;discount?:number;stock:number;paused?:boolean;blocked?:boolean};
type Merchant={campaign:Campaign|null;products:Product[];hasBusiness:boolean;theme:string};
type Admin={real:Campaign|null;test:Campaign|null};
const statuses={IDLE:"Inactivo",RECRUITING:"Convocatoria",COUNTDOWN_24H:"Cuenta regresiva",LIVE:"En vivo",ENDED:"Finalizado"};
export default function Campaigns(){
 const {user,loading}=useAuth();
 const [merchant,setMerchant]=useState<Merchant|null>(null);const [admin,setAdmin]=useState<Admin|null>(null);
 const [type,setType]=useState<"CYBER"|"BLACK">("CYBER");const [end,setEnd]=useState("");const [min,setMin]=useState(10);
 const [discounts,setDiscounts]=useState<Record<string,number>>({});const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 const isSuper=user?.role==="admin"&&user.adminCommerce===true;
 const load=useCallback(async()=>{if(!user)return;const m=await promoFetch<Merchant>("/merchant");setMerchant(m);if(isSuper)setAdmin(await promoFetch<Admin>("/admin"));},[user,isSuper]);
 useEffect(()=>{load().catch(e=>setMessage(e.message));const t=setInterval(()=>load().catch(()=>{}),15000);return()=>clearInterval(t);},[load]);
 async function act(fn:()=>Promise<unknown>){setBusy(true);setMessage("");try{await fn();await load();setMessage("Cambios guardados.");}catch(e){setMessage(e instanceof Error?e.message:"Error inesperado.");}finally{setBusy(false);}}
 const start=(test:boolean)=>act(()=>promoFetch("/admin",{method:"POST",body:JSON.stringify({type,test,ends_at:new Date(end).toISOString(),min_products_trigger:min})}));
 const action=(id:string,a:string)=>act(()=>promoFetch("/merchant/"+id,{method:"PATCH",body:JSON.stringify({action:a,discount:discounts[id]||10})}));
 const c=merchant?.campaign;const live=c?.status==="LIVE";
 if(loading)return <MainLayout><p>Cargando…</p></MainLayout>;
 if(!user)return <MainLayout><div className="rm-settings"><h1>Campañas comerciales</h1><a className="rm-primary" href="/login">Ingresar a mi cuenta</a></div></MainLayout>;
 return <MainLayout><div className="rm-settings"><h1><ShoppingBag/> Campañas y tienda</h1><p role="status" className="rm-status">{message}</p>
 {isSuper&&<section className="rm-panel"><h2><CalendarDays/> Administración de eventos</h2>
 {admin?.real?<div><strong>{titleOf(admin.real)} · {statuses[admin.real.status]}</strong><p>{admin.real.count} productos · Fin: {new Date(admin.real.ends_at).toLocaleString("es-AR")}</p></div>:<p>No hay evento real activo.</p>}
 <div className="rm-fields"><label>Evento<select value={type} onChange={e=>setType(e.target.value as typeof type)}><option value="CYBER">Cyber Monday</option><option value="BLACK">Black Friday</option></select></label><label>Finalización (hora local)<input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label><label>Mínimo de productos<input type="number" min={1} max={100} value={min} onChange={e=>setMin(Number(e.target.value))}/></label></div>
 <div className="rm-actions"><button className="rm-primary" disabled={busy||!!admin?.real||!end} onClick={()=>{if(window.confirm("¿Activar convocatoria real para todos los comercios?"))void start(false);}}>Activar evento real</button><button className="rm-outline" disabled={busy||!!admin?.test||!end} onClick={()=>start(true)}><FlaskConical size={18}/> Prueba de {type==="CYBER"?"Cyber":"Black"}</button></div>
 {admin?.test&&<div className="rm-test"><h3>Prueba privada: {statuses[admin.test.status]}</h3><p>No envía avisos externos, no altera productos ni habilita compras. Simula productos y permite adelantar el reloj.</p><CampaignDisplay campaign={admin.test}/><div className="rm-merchant-list">{admin.test.entries.map(e=><article key={e.product}><strong>{e.name} · {money(e.promoPrice)}</strong>{admin.test?.status==="LIVE"?<button className="rm-outline" disabled={busy||e.soldOut} onClick={()=>act(()=>promoFetch("/admin/test/stock-"+e.product,{method:"POST"}))}><Lock size={16}/>{e.soldOut?"Sin stock":"Marcar sin stock"}</button>:<button className="rm-outline" disabled={busy} onClick={()=>act(()=>promoFetch("/admin/test/remove-"+e.product,{method:"POST"}))}>Quitar de prueba</button>}</article>)}</div><div className="rm-actions">{admin.test.status!=="LIVE"&&<button className="rm-outline" disabled={busy} onClick={()=>act(()=>promoFetch("/admin/test/add",{method:"POST"}))}>Sumar producto de prueba</button>}<button className="rm-primary" disabled={busy} onClick={()=>act(()=>promoFetch("/admin/test/advance",{method:"POST"}))}>Simular siguiente etapa</button><button className="rm-outline" disabled={busy} onClick={()=>act(()=>promoFetch("/admin/test/stop",{method:"POST"}))}>Desactivar prueba</button></div></div>}
 </section>}
 {merchant?.hasBusiness&&<><section className="rm-panel"><h2><ShoppingBag/> Participar en la campaña</h2>{c?<><p><b>{titleOf(c)} · {statuses[c.status]}</b> · {c.count}/{c.min_products_trigger} productos adheridos</p>{live&&<p className="rm-lock"><Lock size={18}/> No se permite subir precios, quitar productos ni desactivar la oferta. Solo marcar sin stock.</p>}
 <div className="rm-merchant-list">{merchant.products.map(p=>{const entry=c.entries.find(e=>e.product===p._id);const d=discounts[p._id]||10;return <article key={p._id}><div><strong>{p.name}</strong><p>{money(p.price*(1-(p.discount||0)/100))} · Stock: {p.stock}</p></div>{entry?<div><b>{money(entry.promoPrice)} · -{entry.discount}%</b>{live?<button className="rm-outline" disabled={busy||p.stock===0} onClick={()=>action(p._id,"stock")}><Lock size={16}/> Marcar sin stock</button>:<button className="rm-outline" disabled={busy} onClick={()=>action(p._id,"remove")}>Quitar</button>}</div>:!live?<div><label>Descuento %<input type="number" min={10} max={90} value={d} onChange={e=>setDiscounts(x=>({...x,[p._id]:Number(e.target.value)}))}/></label><button className="rm-primary" disabled={busy||p.paused||p.blocked||p.stock<1||d<10||d>90} onClick={()=>action(p._id,"add")}>Adherir</button></div>:<span>No adherido</span>}</article>;})}</div></>:<p>No hay una convocatoria abierta.</p>}</section>
 <section className="rm-panel"><h2><Palette/> Diseño de mi tienda</h2><p>Personalizá tu presentación conservando la identidad de Rosario Market.</p><div className="rm-theme-grid">{themes.map(t=><button key={t.id} disabled={busy} aria-pressed={merchant.theme===t.id} onClick={()=>act(()=>promoFetch("/theme",{method:"PUT",body:JSON.stringify({theme:t.id})}))}><span className="rm-store-swatch" style={{background:t.surface,borderBottom:"6px solid "+t.color}}><img src="/assets/navbarbolsa.png" alt=""/></span>{t.name}{merchant.theme===t.id&&<Check size={16}/>}</button>)}</div></section></>}
 {!isSuper&&merchant&&!merchant.hasBusiness&&<p>Creá un negocio para participar en eventos y personalizar tu tienda.</p>}
 </div></MainLayout>;
}
