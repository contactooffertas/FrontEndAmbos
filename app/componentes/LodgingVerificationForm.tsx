"use client";
import {useState} from "react";
import {LODGING_API,lodgingFetch} from "../lib/lodging";
export type ProofKind="address"|"authorization"|"safety";
export type Verification={verificationStatus?:"draft"|"pending"|"approved"|"rejected";reviewNote?:string;verifiedUntil?:string;proofs?:ProofKind[]};
const proofTypes:[ProofKind,string,string][]=[
 ["address","Domicilio y derecho a ofrecer el lugar","Documento que vincule el establecimiento con esa dirección y a quien lo ofrece."],
 ["authorization","Habilitación o constancia aplicable","Habilitación de la actividad o documento que acredite por qué no corresponde."],
 ["safety","Condiciones de seguridad","Informe de seguridad, inspección o constancia técnica aplicable al tipo de alojamiento."]
];
export default function LodgingVerificationForm({id,item,onRefresh}:{id:string;item:Verification;onRefresh:()=>Promise<void>}){
 const [accepted,setAccepted]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const status=item.verificationStatus||"draft";
 async function upload(kind:ProofKind,file:File){setBusy(true);setMessage("");try{
  if(!["image/jpeg","image/png"].includes(file.type)||file.size>750*1024)throw new Error("Elegí una imagen JPG o PNG de hasta 750 KB.");
  const body=new FormData();body.append("proof",file);
  const response=await fetch(LODGING_API+"/lodging/mine/"+id+"/evidence/"+kind,{method:"POST",headers:{Authorization:"Bearer "+localStorage.getItem("marketplace_token")},body});
  if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(result.message||"No se pudo adjuntar el documento.");}
  await onRefresh();setMessage("Comprobante guardado.");
 }catch(e){setMessage(e instanceof Error?e.message:"No se pudo adjuntar.");}finally{setBusy(false);}}
 async function submit(){setBusy(true);setMessage("");try{await lodgingFetch("/lodging/mine/"+id+"/submit",{method:"POST",body:JSON.stringify({accepted})},true);await onRefresh();setMessage("Inscripción enviada a revisión.");}catch(e){setMessage(e instanceof Error?e.message:"No se pudo enviar.");}finally{setBusy(false);}}
 if(status==="pending")return <p className="text-sm font-semibold text-amber-800">En revisión. Todavía no está publicado.</p>;
 if(status==="approved")return <p className="text-sm font-semibold text-emerald-800">Verificación documental {item.verifiedUntil&&new Date(item.verifiedUntil)>new Date()?"vigente hasta "+new Date(item.verifiedUntil).toLocaleDateString("es-AR"):"vencida. Editá la ficha para renovarla."}</p>;
 return <div className="grid w-full gap-3 rounded-xl border border-orange-200 bg-orange-50 p-3">
  <strong>Inscripción · documentación privada</strong>{item.reviewNote&&<p className="text-sm text-red-800">{item.reviewNote}</p>}
  <p className="text-sm">Adjuntá solo lo necesario. Ocultá DNI, cuentas bancarias y datos de terceros. No incluyas datos de estudiantes ni menores. Imágenes JPG/PNG de hasta 750 KB.</p>
  {proofTypes.map(([kind,label,help])=><label key={kind} className="grid min-w-0 gap-1 rounded-lg bg-white p-3 text-sm"><span className="font-bold">{label}</span><span className="text-slate-600">{help}</span>{item.proofs?.includes(kind)?<span className="font-semibold text-emerald-800">Adjuntado</span>:<input className="w-full min-w-0 text-sm" type="file" accept="image/jpeg,image/png" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(kind,file);e.target.value="";}}/>}</label>)}
  <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>Soy mayor de edad, tengo derecho a ofrecer el alojamiento, la información es cierta y cumpliré las normas aplicables. Acepto la revisión privada y las <a className="underline" href="/terminos" target="_blank" rel="noreferrer">condiciones</a>.</span></label>
  <button disabled={busy||!accepted||item.proofs?.length!==3} onClick={()=>void submit()} className="min-h-12 rounded-xl bg-[#EA580C] px-3 py-2 font-bold text-white disabled:opacity-50">Enviar inscripción a revisión</button>
  {message&&<p role="status" className="break-words text-sm">{message}</p>}
 </div>;
}
