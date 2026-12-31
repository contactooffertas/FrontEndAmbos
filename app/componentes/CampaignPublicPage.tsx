"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ArrowLeft} from "lucide-react";
import {Campaign,promoFetch} from "../lib/promo";
import type {CampaignVisual} from "../lib/promoVisual";
import {CAMPAIGN_SHARE,type CampaignType} from "../lib/promoShare";
import {CampaignDisplay} from "./PromoBanner";
import CampaignShareButton from "./CampaignShareButton";

export default function CampaignPublicPage({type}:{type:CampaignType}){
 const [campaign,setCampaign]=useState<Campaign|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState(false);
 const config=CAMPAIGN_SHARE[type];
 useEffect(()=>{
   let active=true,inFlight=false;
   const controller=new AbortController();
   const load=async()=>{
     if(!active||inFlight||document.hidden)return;
     inFlight=true;
     try{
       const summary=await promoFetch<CampaignVisual|null>("/public/announcement",{signal:controller.signal});
       let result:Campaign|null=null;
       if(summary?.type===type&&!summary.test&&!summary.pausedAt){
         if(summary.status==="RECRUITING")result={...summary,count:0,min_products_trigger:0,entries:[]};
         else if(summary.status==="COUNTDOWN_24H"||summary.status==="LIVE"){
           const full=await promoFetch<Campaign|null>("/public",{signal:controller.signal});
           if(full?.id===summary.id&&full.type===type&&!full.test&&!full.pausedAt)result=full;
         }
       }
       if(active){setCampaign(result);setError(false);setLoading(false);}
     }catch{if(active){setError(true);setLoading(false);}}
     finally{inFlight=false;}
   };
   void load();
   const interval=setInterval(load,30000);
   document.addEventListener("visibilitychange",load);
   window.addEventListener("focus",load);
   window.addEventListener("online",load);
   return()=>{active=false;controller.abort();clearInterval(interval);document.removeEventListener("visibilitychange",load);window.removeEventListener("focus",load);window.removeEventListener("online",load);};
 },[type]);
 return <div className="rm-campaign-public">
   <Link href="/" className="rm-campaign-back"><ArrowLeft size={17}/> Volver al inicio</Link>
   {campaign?<><CampaignDisplay campaign={campaign}/>{error&&<p className="rm-campaign-status" role="status">No pudimos actualizar la información. Reintentando…</p>}</>:<section className={"rm-promo-banner "+(type==="BLACK"?"rm-black":"rm-cyber")}>
     <div className="rm-promo-hero">
       <div className="rm-promo-copy"><h1>{config.name}</h1><p role="status">{loading?"Consultando la campaña…":error?"No pudimos consultar la campaña. Reintentando…":"Por el momento no hay una campaña activa de "+config.name+". Volvé pronto para conocer las próximas ofertas."}</p></div>
       <div className="rm-promo-mascot"><img src={config.mascot} alt={"Carpincho de "+config.name}/></div>
     </div>
     <CampaignShareButton type={type}/>
   </section>}
 </div>;
}
