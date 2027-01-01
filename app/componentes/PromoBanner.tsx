"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {Clock,ArrowRight} from "lucide-react";
import {Campaign,promoFetch,titleOf,money} from "../lib/promo";
import CampaignShareButton from "./CampaignShareButton";
import {campaignClosed,campaignMascot,campaignUrgency,secondsRemaining} from "../lib/promoVisual";

export function CampaignDisplay({campaign:c}:{campaign:Campaign}){
 const [now,setNow]=useState(()=>Date.now());
 const [offset,setOffset]=useState(0);
 useEffect(()=>{setOffset(c.serverNow-Date.now());setNow(Date.now());},[c.serverNow]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t);},[]);
 const serverNow=now+offset;
 const closed=campaignClosed(c,serverNow);
 if(closed&&!c.test)return null;
 const sec=secondsRemaining(c,serverNow);
 const parts=[Math.floor(sec/86400),Math.floor(sec/3600)%24,Math.floor(sec/60)%60,sec%60];
 const live=c.status==="LIVE"&&!closed;
 const closingDate=new Date(c.ends_at).toLocaleString("es-AR",{timeZone:"America/Argentina/Cordoba",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 const mascot=campaignMascot(c,serverNow);
 const urgent=campaignUrgency(c,serverNow);
 return <section id={c.test?undefined:"campana-destacada"} className={"rm-promo-banner "+(c.type==="BLACK"?"rm-black":"rm-cyber")+(urgent?" rm-promo-urgent":"")}>
   {c.test&&<p className="rm-promo-preview">PRUEBA PRIVADA · SIN COMPRAS</p>}
   <div className="rm-promo-hero">
     <div className="rm-promo-copy">
       <span className="rm-promo-kicker">{closed?"Evento finalizado":live?"¡Ya llegó el":"¡Llega el"}</span>
       <h2>{titleOf(c)}{!closed?"!":""}</h2>
       <p>{urgent==="end"?"¡Últimas horas! Aprovechá las ofertas antes de que termine.":live?"Encontrá oportunidades en tus comercios de Rosario.":urgent==="start"?"¡Falta muy poco! Prepará tus compras.":c.status==="COUNTDOWN_24H"?"Las mejores ofertas de los negocios de Rosario llegan en:":c.status==="RECRUITING"?"Estamos preparando los comercios participantes.":"Gracias por acompañarnos."}</p>
     </div>
     <div className="rm-promo-mascot"><img src={mascot} alt="Carpincho de la campaña" width={615} height={820}/></div>
   </div>
   {!closed&&(live||c.status==="COUNTDOWN_24H")&&<><div className="rm-counter" aria-label={live?"Tiempo restante hasta finalizar":"Tiempo hasta el inicio"}>{parts.map((v,i)=><div key={i}><strong>{String(v).padStart(2,"0")}</strong><small>{["DÍAS","HORAS","MIN","SEG"][i]}</small></div>)}</div><span className="rm-promo-note"><Clock size={16}/>{urgent==="end"?"¡Últimas 2 horas!":live?"Hasta el cierre definitivo":urgent==="start"?"¡Menos de 2 horas para comenzar!":"Hasta el inicio de las ofertas"}</span></>}
   {!closed&&<p style={{fontSize:".9rem",marginTop:12}}>Finaliza el {closingDate} (hora de Rosario). {c.status==="COUNTDOWN_24H"?"La cuenta actual indica cuándo comienza.":""}</p>}
   {live&&c.test&&<div className="rm-promo-products">{c.entries.map(e=><article key={e.product}>
     <img src={e.image||"/assets/navbarbolsa.png"} alt={e.name} loading="lazy"/>
     <span className="rm-promo-label">-{e.discount}% · {titleOf(c)}</span><strong>{e.name}</strong><del>{money(e.reference)}</del><b>{money(e.promoPrice)}</b>
     {e.soldOut?<span>Sin stock</span>:c.test?<small>Demostración</small>:<Link className="rm-primary" href={"/negocio/"+e.business+"?p="+e.product}>Ver producto <ArrowRight size={15}/></Link>}
   </article>)}</div>}
   {live&&!c.test&&<Link className="rm-primary" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,width:'100%',marginTop:16,whiteSpace:'normal',textAlign:'center'}} href="/?campana=1#offers">Mostrar productos <ArrowRight size={18}/></Link>}
   {live&&!c.entries.length&&<p>No hay productos disponibles en este momento.</p>}
   {!c.test&&!closed&&<CampaignShareButton type={c.type}/>}
 </section>;
}

export function usePublicCampaign(){
 const [campaign,setCampaign]=useState<Campaign|null>(null);
 useEffect(()=>{
   let active=true,inFlight=false;
   let current:Campaign|null=null,receivedAt=0;
   const expiredIds=new Set<string>();
   let expiryTimer:ReturnType<typeof setTimeout>|undefined;
   const controller=new AbortController();
   const serverClock=()=>current?current.serverNow+Math.max(0,performance.now()-receivedAt):0;
   const expire=()=>{
     if(!current||!campaignClosed(current,serverClock()))return false;
     expiredIds.add(current.id);
     current=null;
     if(active)setCampaign(null);
     return true;
   };
   const scheduleExpiry=()=>{
     if(expiryTimer!==undefined)clearTimeout(expiryTimer);
     if(!current)return;
     const ms=Date.parse(current.ends_at)-serverClock();
     expiryTimer=setTimeout(()=>{if(expire())void load();else scheduleExpiry();},Math.max(1,Math.min(ms+1,2147483647)));
   };
   const load=async()=>{
     if(!active)return;
     expire(); // includes waking up after backgrounding or offline use
     if(inFlight||document.hidden)return;
     inFlight=true;
     try{
       const c=await promoFetch<Campaign|null>("/public",{signal:controller.signal});
       if(active){
         receivedAt=performance.now();
         current=c&&!expiredIds.has(c.id)&&!campaignClosed(c,c.serverNow)&&!c.pausedAt?c:null;
         setCampaign(current);
         scheduleExpiry();
       }
     }
     catch{/* Never keep an expired campaign visible while retrying. */expire();}
     finally{inFlight=false;}
   };
   void load();
   const timer=setInterval(load,30000);
   document.addEventListener("visibilitychange",load);
   window.addEventListener("focus",load);
   window.addEventListener("online",load);
   window.addEventListener("rm-promo-updated",load);
   return()=>{active=false;controller.abort();clearInterval(timer);if(expiryTimer!==undefined)clearTimeout(expiryTimer);document.removeEventListener("visibilitychange",load);window.removeEventListener("focus",load);window.removeEventListener("online",load);window.removeEventListener("rm-promo-updated",load);};
 },[]);
 return campaign;
}

export default function PromoBanner(){
 const campaign=usePublicCampaign();
 return campaign?<CampaignDisplay campaign={campaign}/>:null;
}

