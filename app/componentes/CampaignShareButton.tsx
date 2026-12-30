"use client";
import {useState} from "react";
import {Share2,Copy,Check} from "lucide-react";
import {CAMPAIGN_SHARE,campaignShareUrl,type CampaignType} from "../lib/promoShare";

type NativeShare={share?:(title:string,text:string,url:string)=>void;shareStore?:(name:string,url:string,jpeg:string)=>void};
export default function CampaignShareButton({type,compact=false}:{type:CampaignType;compact?:boolean}){
 const [feedback,setFeedback]=useState<"idle"|"copied"|"link">("idle");
 const config=CAMPAIGN_SHARE[type];
 const url=campaignShareUrl(type);
 const title=config.name+" · Rosario Market";
 const message="¡Descubrí "+config.name+" en Rosario Market!";
 const copy=async()=>{
   try{await navigator.clipboard.writeText(url);setFeedback("copied");}
   catch{setFeedback("link");}
 };
 const share=async()=>{
   try{
     const native=(window as unknown as {RosarioMarketAndroid?:NativeShare}).RosarioMarketAndroid;
     // Only send the real URL. Messaging apps obtain their image from Open Graph.
     if(native?.share){native.share(title,message,url);return;}
     if(native?.shareStore){native.shareStore(title,url,"");return;}
     if(navigator.share){await navigator.share({title,text:message,url});return;}
     await copy();
   }catch(e){if(e instanceof Error&&e.name==="AbortError")return;await copy();}
 };
 return <div className={"rm-campaign-share"+(compact?" rm-campaign-share-compact":"")}>
   <button type="button" className="rm-campaign-share-main" onClick={share}><Share2 size={18}/> Compartir campaña</button>
   <button type="button" className="rm-campaign-share-copy" aria-label="Copiar enlace de la campaña" title="Copiar enlace" onClick={copy}>{feedback==="copied"?<Check size={18}/>:<Copy size={18}/>}</button>
   {feedback==="copied"&&<span className="rm-campaign-share-feedback" role="status">¡Enlace copiado!</span>}
   {feedback==="link"&&<label className="rm-campaign-share-feedback">Copiá este enlace:<input readOnly value={url} onFocus={e=>e.currentTarget.select()}/></label>}
 </div>;
}
