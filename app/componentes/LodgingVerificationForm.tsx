"use client";
import {useState} from "react";
import {CheckCircle2, Clock3, FileCheck2, AlertCircle, Upload, Send} from "lucide-react";
import {LODGING_API,lodgingFetch} from "../lib/lodging";
export type ProofKind="address"|"authorization"|"safety"|"front"|"room"|"common";
export type Verification={verificationStatus?:"draft"|"pending"|"approved"|"rejected";reviewNote?:string;verifiedUntil?:string;proofs?:ProofKind[];proofDetails?:{kind:ProofKind;createdAt:string;expiresAt:string}[];reviewSubmittedAt?:string;reviewedAt?:string};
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
export const lodgingDate=(date?:string)=>date&&Number.isFinite(new Date(date).getTime())?new Date(date).toLocaleString("es-AR",{timeZone:"America/Argentina/Cordoba",dateStyle:"medium",timeStyle:"short"}):"";
export function LodgingFeedback({title,body,tone="success"}:{title:string;body?:string;tone?:"success"|"error"|"info"}){
 const Icon=tone==="success"?CheckCircle2:tone==="error"?AlertCircle:Clock3;
 return <div className={"ld-feedback ld-"+tone} role={tone==="error"?"alert":"status"}><Icon size={24}/><div><strong>{title}</strong>{body&&<p>{body}</p>}</div></div>;
}
export default function LodgingVerificationForm({id,item,onRefresh,onSubmitted}:{id:string;item:Verification;onRefresh:()=>Promise<void>;onSubmitted:(date?:string)=>void}){
 const [accepted,setAccepted]=useState(false),[busy,setBusy]=useState<ProofKind|"submit"|null>(null),[feedback,setFeedback]=useState<{title:string;body?:string;tone:"success"|"error"|"info"}|null>(null),[localProofs,setLocalProofs]=useState<ProofKind[]>([]);
 const proofs=new Set([...(item.proofs||[]),...localProofs]);
 async function upload(kind:ProofKind,file:File){
  setBusy(kind);setFeedback(null);
  try{
   const prepared=await resizePhoto(file,photoTypes.some(p=>p[0]===kind));
   const body=new FormData();body.append("proof",prepared);
   const response=await fetch(LODGING_API+"/lodging/mine/"+id+"/evidence/"+kind,{method:"POST",headers:{Authorization:"Bearer "+localStorage.getItem("marketplace_token")},body});
   if(!response.ok){const r=await response.json().catch(()=>({}));throw new Error(r.message||"No se pudo adjuntar el documento.");}
   setLocalProofs(old=>[...old,kind]);setFeedback({title:"Archivo recibido",body:"El archivo fue guardado correctamente en Rosario Market.",tone:"success"});
   try{await onRefresh();}catch{setFeedback({title:"Archivo recibido",body:"Guardamos el archivo. Actualizá el listado para ver todos los comprobantes.",tone:"success"});}
  }catch(e){setFeedback({title:"No se pudo confirmar la carga",body:e instanceof Error?e.message:"Probá nuevamente.",tone:"error"});}finally{setBusy(null);}
 }
 async function submit(){
  setBusy("submit");setFeedback(null);
  try{
   const result=await lodgingFetch<{reviewSubmittedAt?:string}>("/lodging/mine/"+id+"/submit",{method:"POST",body:JSON.stringify({accepted})},true);
   onSubmitted(result.reviewSubmittedAt);
   window.dispatchEvent(new Event("rm-lodging-notice-read"));
   try{await onRefresh();}catch{/* The confirmed submission remains visible; use refresh. */}
  }catch(e){setFeedback({title:"No se pudo confirmar el envío",body:e instanceof Error?e.message:"Actualizá el estado antes de volver a intentar.",tone:"error"});}finally{setBusy(null);}
 }
 function fileRow([kind,label,help]:[ProofKind,string,string]){
  const detail=item.proofDetails?.find(p=>p.kind===kind);
  return <div key={kind} className="ld-file"><div className="ld-file-heading"><FileCheck2 size={21}/><strong>{label}</strong>{proofs.has(kind)&&<span className="ld-pill ld-ok"><CheckCircle2 size={14}/> Recibido</span>}</div><p>{help}</p>{proofs.has(kind)?<small className="ld-valid">{detail?.createdAt?"Guardado: "+lodgingDate(detail.createdAt):"Archivo guardado en el servidor."}</small>:<label className="ld-upload"><Upload size={17}/>{busy===kind?"Subiendo archivo…":"Seleccionar imagen"}<input aria-label={label} type="file" accept="image/*" disabled={!!busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(kind,file);e.target.value="";}}/></label>}</div>;
 }
 if(item.verificationStatus==="pending"||item.verificationStatus==="approved"||item.verificationStatus==="rejected")return null;
 return <section className="ld-stack ld-proof-section">
  <div><h3>Fotos y comprobantes</h3><p className="ld-muted">Completá los 6 archivos requeridos para solicitar la revisión.</p></div>
  <div className="ld-progress-label"><strong>{proofs.size} de 6 archivos recibidos</strong><span>{Math.round(proofs.size/6*100)}%</span></div><progress max={6} value={proofs.size} aria-label="Archivos recibidos"/>
  <h4>Tres fotografías reales</h4><p className="ld-muted">Mostrá tres vistas distintas del lugar, sin personas ni datos privados. Se publicarán únicamente después de su aprobación.</p>
  {photoTypes.map(fileRow)}
  <h4>Documentación privada</h4><p className="ld-muted">Ocultá DNI, cuentas bancarias y datos de terceros. No incluyas información de menores.</p>
  {proofTypes.map(fileRow)}
  {feedback&&<LodgingFeedback {...feedback}/>}
  <label className="ld-check"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>Soy mayor de edad, tengo derecho a ofrecer el alojamiento, la información y las fotos son auténticas, autorizo mostrar el domicilio y las fotos aprobadas, y cumpliré las normas aplicables. Acepto la revisión privada y las <a className="underline" href="/terminos" target="_blank" rel="noreferrer">condiciones</a>.</span></label>
  {proofs.size!==6||!accepted?<p className="ld-muted">Para enviar: {proofs.size!==6?"faltan "+(6-proofs.size)+" archivos. ":""}{!accepted?"Confirmá las condiciones.":""}</p>:null}
  <button type="button" className="ld-primary" disabled={!!busy||!accepted||proofs.size!==6} onClick={()=>void submit()}><Send size={18}/>{busy==="submit"?"Enviando inscripción…":"Enviar a revisión"}</button>
 </section>;
}
