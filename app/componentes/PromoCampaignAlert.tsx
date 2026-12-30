"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname,useRouter} from "next/navigation";
import {X,ArrowRight} from "lucide-react";
import CampaignShareButton from "./CampaignShareButton";
import {promoFetch} from "../lib/promo";
import {CampaignVisual,campaignAlertKey,campaignMascot} from "../lib/promoVisual";

const opened=new Set<string>();
const alreadyOpened=(key:string)=>{
 if(opened.has(key))return true;
 try{return localStorage.getItem(key)==="1";}catch{return false;}
};
const remember=(key:string)=>{
 opened.add(key);
 try{localStorage.setItem(key,"1");}catch{/* still dismiss for this session */}
};

export default function PromoCampaignAlert(){
 const path=usePathname()||"/";
 const router=useRouter();
 const eligible=!/^\/(admin|campana|campanas|pago|chatpage|login|register|verify|forgotpassword)(\/|$)/.test(path);
 const [notice,setNotice]=useState<{campaign:CampaignVisual;key:string;receivedAt:number}|null>(null);
 const [now,setNow]=useState(()=>Date.now());
 const dialog=useRef<HTMLDialogElement>(null);

 useEffect(()=>{
   if(!eligible){setNotice(null);return;}
   let active=true;
   let inFlight=false;
   const controller=new AbortController();
   const load=async()=>{
     if(inFlight||document.hidden)return;
     inFlight=true;
     try{
       const c=await promoFetch<CampaignVisual|null>("/public/announcement",{signal:controller.signal});
       if(!active||document.hidden)return;
       const key=c?campaignAlertKey(c):null;
       const receivedAt=Date.now();
       if(!c||!key){setNotice(null);return;}
       setNow(receivedAt);
       setNotice(prev=>prev?.key===key?{campaign:c,key,receivedAt}:alreadyOpened(key)?null:{campaign:c,key,receivedAt});
     }catch{/* retry next poll without interrupting the user */}
     finally{inFlight=false;}
   };
   void load();
   const interval=setInterval(load,20000);
   document.addEventListener("visibilitychange",load);
   window.addEventListener("focus",load);
   return()=>{active=false;controller.abort();clearInterval(interval);document.removeEventListener("visibilitychange",load);window.removeEventListener("focus",load);};
 },[eligible]);

 const noticeKey=notice?.key;
 useEffect(()=>{
   if(noticeKey&&dialog.current){
     if(!dialog.current.open)dialog.current.showModal();
     remember(noticeKey);
   }
 },[noticeKey]);
 useEffect(()=>{
   if(!noticeKey)return;
   const interval=setInterval(()=>setNow(Date.now()),1000);
   return()=>clearInterval(interval);
 },[noticeKey]);

 if(!notice||!eligible)return null;
 const c=notice.campaign;
 const live=c.status==="LIVE";
 const name=c.type==="BLACK"?"Black Friday":"Cyber Monday";
 const mascot=campaignMascot(c,c.serverNow+now-notice.receivedAt);
 const close=()=>{dialog.current?.close();setNotice(null);};
 const explore=()=>{
   close();
   if(path==="/")document.getElementById("campana-destacada")?.scrollIntoView({behavior:"smooth",block:"start"});
   else router.push("/#campana-destacada");
 };
 return <dialog ref={dialog} className={"rm-promo-dialog "+(c.type==="BLACK"?"rm-black":"rm-cyber")} aria-labelledby="rm-promo-alert-title" aria-describedby="rm-promo-alert-description" onClose={()=>setNotice(null)} onClick={e=>{if(e.target===e.currentTarget)close();}}>
   <div className="rm-promo-dialog-content">
     <button type="button" className="rm-promo-dialog-close" aria-label="Cerrar aviso" onClick={close}><X size={24}/></button>
     <img className="rm-promo-dialog-mascot" src={mascot} alt="Carpincho de la campaña" width={615} height={820}/>
     <div className="rm-promo-dialog-copy">
       <span className="rm-promo-kicker">{live?"¡Ya llegó el":"¡Llega el"}</span>
       <h2 id="rm-promo-alert-title">{name}!</h2>
       <p id="rm-promo-alert-description">{live?"Descubrí las ofertas de los comercios participantes.":"Los comercios de Rosario están preparando sus mejores ofertas. ¡No te las pierdas!"}</p>
       <button type="button" className="rm-promo-dialog-action" onClick={live||c.status==="COUNTDOWN_24H"?explore:close}>{live?"Ver ofertas":c.status==="COUNTDOWN_24H"?"Ver cuenta regresiva":"¡Entendido!"}{(live||c.status==="COUNTDOWN_24H")&&<ArrowRight size={19}/>}</button>
       <CampaignShareButton type={c.type} compact/>
     </div>
   </div>
 </dialog>;
}
