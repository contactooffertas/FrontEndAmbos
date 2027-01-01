"use client";
import {useState} from "react";
import Link from "next/link";
import {useAuth} from "../context/authContext";
import {lodgingFetch} from "../lib/lodging";
export default function LodgingApplicationForm({id}:{id:string}){
 const {user,loading}=useAuth();
 const [purpose,setPurpose]=useState("study"),[arrivalMonth,setArrival]=useState(""),[accepted,setAccepted]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[success,setSuccess]=useState(false);
 async function submit(){setBusy(true);setMessage("");setSuccess(false);try{const r=await lodgingFetch<{status:string;notified:boolean}>("/lodging/"+id+"/apply",{method:"POST",body:JSON.stringify({purpose,arrivalMonth,accepted})},true);setSuccess(true);setMessage(r.status==="pending"?(r.notified?"¡Solicitud recibida! El alojamiento tiene un aviso en su campana y puede responderte por chat.":"Tu solicitud quedó registrada. No pudimos confirmar el aviso; podés volver a enviarla sin duplicarla."):"Ya tenés una solicitud; consultá su estado en Solicitudes.");}catch(e){setMessage(e instanceof Error?e.message:"No se pudo registrar.");}finally{setBusy(false);}}
 return <section id="inscripcion" className="scroll-mt-28 grid gap-3 rounded-2xl border border-orange-200 bg-white p-4 text-slate-900"><h2 className="text-xl font-bold text-[#12344d]">Solicitar vacante</h2><p className="text-sm">Para vos o para tu hijo/a. El alojamiento recibe tu solicitud y puede responderte por chat. No es una reserva ni implica un pago.</p>
 {loading?<p>Cargando…</p>:!user?<div className="flex flex-wrap gap-2"><Link href="/login" className="rounded-lg bg-[#EA580C] px-4 py-3 font-bold text-white">Ingresar para solicitar</Link><Link href="/register" className="rounded-lg border px-4 py-3 font-semibold">Crear cuenta</Link></div>:<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void submit();}}>
 <label className="grid gap-1 text-sm font-bold">Motivo<select className="min-h-11 rounded-lg border border-slate-300 p-2" value={purpose} onChange={e=>setPurpose(e.target.value)}><option value="study">Estudio</option><option value="work">Trabajo</option></select></label>
 <label className="grid gap-1 text-sm font-bold">Mes previsto de ingreso<input required type="month" min={new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Argentina/Cordoba",year:"numeric",month:"2-digit"}).format(new Date())} value={arrivalMonth} className="min-h-11 min-w-0 rounded-lg border border-slate-300 p-2" onChange={e=>setArrival(e.target.value)}/></label>
 <label className="flex items-start gap-2 text-sm"><input required type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>Soy mayor de edad y acepto que el alojamiento reciba mi nombre de cuenta, motivo y mes de ingreso para contactarme. No enviaré datos sensibles ni documentación de menores.</label>
 <button disabled={busy||!accepted||!arrivalMonth} className="min-h-12 rounded-xl bg-[#EA580C] px-3 font-bold text-white disabled:opacity-50">{busy?"Enviando…":"Enviar solicitud"}</button>{message&&<p role="status" className={"ld-request-feedback "+(success?"ld-request-success":"ld-request-error")}>{message}</p>}<Link className="text-sm font-semibold text-orange-800 underline" href="/hospedaje/solicitudes">Ver solicitudes</Link></form>}
 </section>;
}
