"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import LodgingInstitutionDistances from "./LodgingInstitutionDistances";
import LodgingIcon from "./LodgingIcon";
import { Heart, Share2, MapPin, Star, ShieldCheck, MessageCircle, GraduationCap } from "lucide-react";
import {useState} from "react";
import {type Lodging,money,distanceLabel,whatsapp,lodgingFetch} from "../lib/lodging";
import {HOSPEDAJE_PATH,HOSPEDAJE_SITE} from "../lib/hospedajeSeo";
export default function HospedajeCard({item,typeName,favorite,onFavorite,reference,showInstitutions=true}:{item:Lodging;typeName:string;favorite:boolean;onFavorite:()=>void;reference?:string;showInstitutions?:boolean}){
 const [notice,setNotice]=useState("");
 const [contactBusy,setContactBusy]=useState(false);const router=useRouter();
 async function chat(){if(!localStorage.getItem("marketplace_token")){router.push("/login");return;}setContactBusy(true);try{const {participantId}=await lodgingFetch<{participantId:string}>(`/lodging/${item._id}/contact`,{},true);if(!participantId)throw new Error("Contacto no disponible");const conv=await lodgingFetch<{_id:string}>("/chat/start",{method:"POST",body:JSON.stringify({participantId})},true);if(!conv._id)throw new Error("No se pudo abrir el chat");router.push("/chatpage?conversationId="+encodeURIComponent(conv._id));}catch(e){setNotice(e instanceof Error?e.message:"No se pudo abrir el chat.");}finally{setContactBusy(false);}}
 const [failed,setFailed]=useState(false),[photo,setPhoto]=useState(0);const photos=Array.from(new Set((item.photos?.length?item.photos:[item.image]).filter(Boolean))).slice(0,3);
 const href=`${HOSPEDAJE_PATH}/${item._id}`;
 const number=whatsapp(item.business?.phone);
 async function share(){
  const url=HOSPEDAJE_SITE+href;
  try{if(navigator.share)await navigator.share({title:item.name,text:"Alojamiento en Rosario · Rosario Market",url});else{await navigator.clipboard.writeText(url);setNotice("Enlace copiado");}}
  catch(e){if(e instanceof Error&&e.name==="AbortError")return;setNotice("Copiá este enlace: "+url);}
 }
 return <article className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm">
  <div className="relative aspect-[16/10] bg-slate-100">
   <Link href={href} className="block h-full w-full">{!failed&&photos[photo]?<img src={photos[photo]} alt={item.name+" · foto "+(photo+1)} loading="lazy" decoding="async" onError={()=>setFailed(true)} className="h-full w-full object-cover object-center"/>:<div className="flex h-full items-center justify-center text-slate-400"><LodgingIcon size={42}/></div>}</Link>
   <button type="button" aria-label={favorite?"Quitar de favoritos":"Guardar en favoritos"} aria-pressed={favorite} onClick={onFavorite} className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white text-[#EA580C] shadow"><Heart size={22} fill={favorite?"currentColor":"none"}/></button>
  </div>
  {photos.length>1&&<div className="grid grid-cols-3 gap-1.5 px-3 pt-2" aria-label="Fotos del alojamiento">{photos.map((url,i)=><button type="button" key={url} aria-label={["Ver frente","Ver habitación","Ver otro ambiente"][i]} aria-pressed={photo===i} onClick={()=>{setPhoto(i);setFailed(false);}} className={`aspect-[4/3] min-w-0 overflow-hidden rounded-lg border-2 ${photo===i?"border-[#EA580C]":"border-transparent"}`}><img src={url} alt={["Frente","Habitación","Otro ambiente"][i]} loading="lazy" className="h-full w-full object-cover"/></button>)}</div>}
  <div className="grid min-w-0 gap-3 p-4">
   <div className="flex flex-wrap items-center gap-2 text-xs font-semibold"><span className="rounded-full bg-orange-50 px-2.5 py-1 text-orange-800">{typeName}</span>{item.addressVerified&&<span className="inline-flex items-center gap-1 text-emerald-800"><ShieldCheck size={16}/> Domicilio, fotos y documentos revisados</span>}</div>
   <Link href={href} className="break-words text-xl font-bold leading-tight text-[#12344d]">{item.name}</Link>
   <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600"><MapPin size={16} className="shrink-0 text-[#EA580C]"/>{item.neighborhood||item.address}</p>
   {typeof item.distanceMeters==="number"&&reference&&<p className="text-sm font-semibold text-[#12344d]">A {distanceLabel(item.distanceMeters)} de {reference} <span className="font-normal text-slate-500">(línea recta)</span></p>}
   {showInstitutions&&<LodgingInstitutionDistances item={item}/>}
   <div className="flex flex-wrap items-center gap-1 text-sm">{item.reviewCount>0?<><Star size={17} className="fill-amber-400 text-amber-700"/><strong>{item.rating.toFixed(1)}</strong><span className="text-slate-600">({item.reviewCount} {item.reviewCount===1?"valoración":"valoraciones"})</span></>:<span className="text-slate-600">Sin valoraciones todavía</span>}</div>
   <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#12344d]">{item.isStudentFriendly&&<span className="inline-flex items-center gap-1"><GraduationCap size={17}/> Estudiantes</span>}{item.flexible&&<span>Trato flexible</span>}</div>
   <div className="text-xl font-extrabold text-[#12344d]">{item.price?<>{money(item.price.amount)}<span className="text-sm font-medium text-slate-600"> / {item.price.unit==="month"?"mes":"noche"}</span></>:"Consultar precio"}</div>
   <div className="ld-card-actions grid grid-cols-[minmax(0,1fr)_44px] gap-2">
    {number?<a href={number?`https://wa.me/${number}?text=${encodeURIComponent("Hola, vi "+item.name+" en Rosario Market y quisiera consultar disponibilidad.")}`:`/hospedaje-en-rosario/${item._id}`} target={number?"_blank":undefined} rel={number?"noopener noreferrer":undefined} className="flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-2 py-2 text-center text-sm font-bold text-white"><MessageCircle size={19} className="shrink-0"/><span>WhatsApp</span></a>:<button type="button" onClick={()=>void chat()} disabled={contactBusy} className="flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-2 py-2 text-center text-sm font-bold text-white"><MessageCircle size={19} className="shrink-0"/><span>{contactBusy?"Abriendo…":"Contacto directo"}</span></button>}
    <button type="button" aria-label="Compartir alojamiento" title="Compartir" onClick={()=>void share()} className="flex items-center justify-center rounded-xl border border-slate-300 text-[#12344d]"><Share2 size={20}/></button>
   </div>
   {number&&<button onClick={()=>void chat()} disabled={contactBusy} className="min-h-10 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-[#12344d]">{contactBusy?"Abriendo chat…":"Chat de Rosario Market"}</button>}
   <Link href={href+"#inscripcion"} className="min-h-11 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2.5 text-center font-bold text-orange-900">Solicitar vacante</Link>
   {notice&&<p role="status" className="break-all text-xs text-slate-700">{notice}</p>}
  </div>
 </article>
}

