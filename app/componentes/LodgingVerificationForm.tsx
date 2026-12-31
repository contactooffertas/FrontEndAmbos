"use client";
import {useState} from "react";
import {LODGING_API,lodgingFetch} from "../lib/lodging";
export type ProofKind="address"|"authorization"|"safety"|"front"|"room"|"common";
export type Verification={verificationStatus?:"draft"|"pending"|"approved"|"rejected";reviewNote?:string;verifiedUntil?:string;proofs?:ProofKind[]};
const photoTypes:[ProofKind,string,string][]=[
 ["front","1. Frente y entrada","Foto propia del frente o acceso del lugar, idealmente con numeración visible."],
 ["room","2. Habitación","Mostrá una habitación real disponible, sin personas ni pertenencias privadas."],
 ["common","3. Otro ambiente","Mostrá cocina, baño, comedor o un ambiente distinto."]
];
async function resizePhoto(file:File,photo:boolean):Promise<File>{
 if(!file.type.startsWith("image/")||file.size>20*1024*1024)throw new Error("Elegí una imagen de hasta 20 MB.");
 if(!photo&&["image/jpeg","image/png"].includes(file.type)&&file.size<=750*1024)return file;
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const max=photo?1400:1800,scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement("canvas");canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("No pudimos preparar la foto.");
  ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [0.88,0.76,0.64,0.52]){
   const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
   if(blob&&blob.size<=750*1024)return new File([blob],"foto.jpg",{type:"image/jpeg"});
  }
  throw new Error("La imagen es demasiado grande. Probá otra foto.");
 }finally{URL.revokeObjectURL(url);}
}
const proofTypes:[ProofKind,string,string][]=[
 ["address","Domicilio y derecho a ofrecer el lugar","Documento que vincule el establecimiento con esa dirección y a quien lo ofrece."],
 ["authorization","Habilitación o constancia aplicable","Habilitación de la actividad o documento que acredite por qué no corresponde."],
 ["safety","Condiciones de seguridad","Informe de seguridad, inspección o constancia técnica aplicable al tipo de alojamiento."]
];
export default function LodgingVerificationForm({id,item,onRefresh}:{id:string;item:Verification;onRefresh:()=>Promise<void>}){
 const [accepted,setAccepted]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const status=item.verificationStatus||"draft";
 async function upload(kind:ProofKind,file:File){setBusy(true);setMessage("");try{
  const prepared=await resizePhoto(file,photoTypes.some(p=>p[0]===kind));
  const body=new FormData();body.append("proof",prepared);
  const response=await fetch(LODGING_API+"/lodging/mine/"+id+"/evidence/"+kind,{method:"POST",headers:{Authorization:"Bearer "+localStorage.getItem("marketplace_token")},body});
  if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(result.message||"No se pudo adjuntar el documento.");}
  await onRefresh();setMessage("Comprobante guardado.");
 }catch(e){setMessage(e instanceof Error?e.message:"No se pudo adjuntar.");}finally{setBusy(false);}}
 async function submit(){setBusy(true);setMessage("");try{await lodgingFetch("/lodging/mine/"+id+"/submit",{method:"POST",body:JSON.stringify({accepted})},true);await onRefresh();setMessage("Inscripción enviada al administrador. Te avisaremos al aprobarla.");}catch(e){setMessage(e instanceof Error?e.message:"No se pudo enviar.");}finally{setBusy(false);}}
 if(status==="pending")return <p className="text-sm font-semibold text-amber-800">En revisión por Rosario Market. Todavía no está publicado. Te avisaremos por correo y notificación cuando se habilite.</p>;
 if(status==="approved")return <p className="text-sm font-semibold text-emerald-800">Verificación documental {item.verifiedUntil&&new Date(item.verifiedUntil)>new Date()?"vigente hasta "+new Date(item.verifiedUntil).toLocaleDateString("es-AR"):"vencida. Editá la ficha para renovarla."}</p>;
 return <div className="grid w-full gap-3 rounded-xl border border-orange-200 bg-orange-50 p-3">
  <strong>Inscripción · tres fotografías reales</strong>{item.reviewNote&&<p className="text-sm text-red-800">{item.reviewNote}</p>}
  <p className="text-sm">Sacá o seleccioná tres fotos diferentes del alojamiento. Se mostrarán en la tarjeta solo si son aprobadas. No uses fotos de internet, renders ni imágenes de otras propiedades.</p>
  {photoTypes.map(([kind,label,help])=><label key={kind} className="grid min-w-0 gap-1 rounded-lg bg-white p-3 text-sm"><span className="font-bold">{label}</span><span className="text-slate-600">{help}</span>{item.proofs?.includes(kind)?<span className="font-semibold text-emerald-800">Foto adjuntada</span>:<input aria-label={label} className="w-full min-w-0 text-sm" type="file" accept="image/*" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(kind,file);e.target.value="";}}/>}</label>)}
  <strong>Documentación privada</strong><p className="text-sm">Adjuntá solo lo necesario. Ocultá DNI, cuentas bancarias y datos de terceros. No incluyas datos de estudiantes ni menores. Las imágenes se ajustan automáticamente.</p>
  {proofTypes.map(([kind,label,help])=><label key={kind} className="grid min-w-0 gap-1 rounded-lg bg-white p-3 text-sm"><span className="font-bold">{label}</span><span className="text-slate-600">{help}</span>{item.proofs?.includes(kind)?<span className="font-semibold text-emerald-800">Adjuntado</span>:<input className="w-full min-w-0 text-sm" type="file" accept="image/*" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(kind,file);e.target.value="";}}/>}</label>)}
  <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>Soy mayor de edad, tengo derecho a ofrecer el alojamiento, la información y las fotos son auténticas, autorizo mostrar el domicilio y las fotos aprobadas, y cumpliré las normas aplicables. Acepto la revisión privada y las <a className="underline" href="/terminos" target="_blank" rel="noreferrer">condiciones</a>.</span></label>
  <button disabled={busy||!accepted||item.proofs?.length!==6} onClick={()=>void submit()} className="min-h-12 rounded-xl bg-[#EA580C] px-3 py-2 font-bold text-white disabled:opacity-50">Enviar inscripción a revisión</button>
  {message&&<p role="status" className="break-words text-sm">{message}</p>}
 </div>;
}
