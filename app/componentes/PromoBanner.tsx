"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {Clock,ShoppingBag,Sparkles,ArrowRight} from "lucide-react";
import {Campaign,promoFetch,titleOf,money} from "../lib/promo";
export function CampaignDisplay({campaign:c}:{campaign:Campaign}){
 const [now,setNow]=useState(Date.now());
 const [offset,setOffset]=useState(0);
 useEffect(()=>{setOffset(c.serverNow-Date.now());setNow(Date.now());},[c.serverNow]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t);},[]);
 const end=c.status==="LIVE"?c.ends_at:c.live_starts_at;
 const sec=Math.max(0,Math.floor((new Date(end||c.ends_at).getTime()-now-offset)/1000));
 const parts=[Math.floor(sec/86400),Math.floor(sec/3600)%24,Math.floor(sec/60)%60,sec%60];
 const live=c.status==="LIVE";
 return <section className={"rm-promo-banner "+(c.type==="BLACK"?"rm-black":"rm-cyber")}>
   <div className="rm-promo-head"><img src="/assets/navbarbolsa.png" alt="Rosario Market"/><span>{c.test?"PRUEBA PRIVADA · SIN COMPRAS":"ROSARIO MARKET"}</span><Sparkles size={22}/></div>
   <h2>{titleOf(c)}</h2>
   <p>{live?"¡Las ofertas ya empezaron!":c.status==="COUNTDOWN_24H"?"Las mejores ofertas de los negocios de Rosario llegan en:":c.status==="RECRUITING"?"Estamos preparando los comercios participantes.":"Evento finalizado."}</p>
   {(live||c.status==="COUNTDOWN_24H")&&<><div className="rm-counter" aria-label={live?"Tiempo restante":"Tiempo hasta el inicio"}>{parts.map((v,i)=><div key={i}><strong>{String(v).padStart(2,"0")}</strong><small>{["DÍAS","HORAS","MIN","SEG"][i]}</small></div>)}</div><span className="rm-promo-note"><Clock size={16}/>{live?"Hasta el cierre":"Cuenta regresiva"}</span></>}
   {live&&<div className="rm-promo-products">{c.entries.map(e=><article key={e.product}>
     <img src={e.image||"/assets/navbarbolsa.png"} alt={e.name} loading="lazy"/>
     <span className="rm-promo-label">-{e.discount}% · {titleOf(c)}</span><strong>{e.name}</strong><del>{money(e.reference)}</del><b>{money(e.promoPrice)}</b>
     {e.soldOut?<span>Sin stock</span>:c.test?<small>Demostración</small>:<Link className="rm-primary" href={"/negocio/"+e.business+"?p="+e.product}>Ver producto <ArrowRight size={15}/></Link>}
   </article>)}</div>}
   {live&&!c.entries.length&&<p>No hay productos disponibles en este momento.</p>}
 </section>;
}
export default function PromoBanner(){
 const [campaign,setCampaign]=useState<Campaign|null>(null);
 useEffect(()=>{let active=true;const load=()=>promoFetch<Campaign|null>("/public").then(c=>{if(active)setCampaign(c);}).catch(()=>{});load();const t=setInterval(load,10000);return()=>{active=false;clearInterval(t);};},[]);
 return campaign?<CampaignDisplay campaign={campaign}/>:null;
}
