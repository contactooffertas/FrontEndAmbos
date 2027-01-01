"use client";
import {useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {CalendarDays,CheckCircle2,Clock3,GraduationCap,BriefcaseBusiness,MessageCircle,RefreshCw,UserRound,Inbox,Send,AlertCircle} from "lucide-react";
import MainLayout from "../../componentes/MainLayout";
import LodgingSectionTabs from "../../componentes/LodgingSectionTabs";
import LodgingIcon from "../../componentes/LodgingIcon";
import {useAuth} from "../../context/authContext";
import {lodgingFetch} from "../../lib/lodging";
type Status="pending"|"contacted"|"unavailable"|"withdrawn";
type Party={_id:string;name:string};
type Request={_id:string;lodging?:Party;purpose:"study"|"work";arrivalMonth:string;status:Status;incoming:boolean;contact?:Party;acceptedAt?:string;updatedAt?:string};
type Contact={_id:string;lodging:Party;contact:Party;channel:"chat"|"whatsapp";createdAt:string};
const statuses:Record<Status,string>={pending:"Pendiente",contacted:"Contactado",unavailable:"Sin vacantes",withdrawn:"Retirada"};
const date=(value?:string)=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat("es-AR",{dateStyle:"medium",timeZone:"America/Argentina/Cordoba"}).format(new Date(value)):"";
function month(value:string){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(value))return value;return new Intl.DateTimeFormat("es-AR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(value+"-01T12:00:00Z"));}
export default function Page(){
 const {user,loading}=useAuth(),router=useRouter();
 const [items,setItems]=useState<Request[]>([]),[contacts,setContacts]=useState<Contact[]>([]),[direction,setDirection]=useState<"received"|"sent">("received"),[loaded,setLoaded]=useState(false),[refreshing,setRefreshing]=useState(false),[error,setError]=useState(""),[contactError,setContactError]=useState(""),[busy,setBusy]=useState(""),[feedback,setFeedback]=useState<{id:string;message:string;ok:boolean}|null>(null),[confirm,setConfirm]=useState<{id:string;status:Status}|null>(null);
 const generation=useRef(0),initialView=useRef(true);
 const load=useCallback(async()=>{
  const current=++generation.current;setRefreshing(true);setError("");setContactError("");
  const [applications,queries]=await Promise.allSettled([lodgingFetch<Request[]>("/lodging/applications",{},true),lodgingFetch<Contact[]>("/lodging/contacts",{},true)]);
  if(current!==generation.current)return;
  if(applications.status==="fulfilled")setItems(applications.value);else setError(applications.reason instanceof Error?applications.reason.message:"No se pudieron cargar las solicitudes.");
  if(queries.status==="fulfilled")setContacts(queries.value);else setContactError("No se pudieron cargar las consultas directas.");
  if(initialView.current&&applications.status==="fulfilled"&&queries.status==="fulfilled"){
   initialView.current=false;
   const hash=window.location.hash.slice(1);
   if(!hash&&applications.value.some(r=>!r.incoming)&&!applications.value.some(r=>r.incoming)&&queries.value.length===0)setDirection("sent");
  }
  setLoaded(true);setRefreshing(false);
 },[]);
 useEffect(()=>{initialView.current=true;setDirection("received");setItems([]);setContacts([]);setLoaded(false);setFeedback(null);if(user)void load();return()=>{generation.current++;};},[user?.id,load]);
 useEffect(()=>{if(!user)return;const refresh=()=>{if(document.visibilityState==="visible")void load();};window.addEventListener("focus",refresh);return()=>window.removeEventListener("focus",refresh);},[user?.id,load]);
 useEffect(()=>{if(!loaded)return;const hash=window.location.hash.slice(1);if(hash.startsWith("solicitud-")||hash.startsWith("consulta-")){const target=document.getElementById(hash);if(target)target.scrollIntoView({block:"center",behavior:"smooth"});else if(items.some(r=>"solicitud-"+r._id===hash))setDirection(items.find(r=>"solicitud-"+r._id===hash)?.incoming?"received":"sent");else if(hash.startsWith("consulta-")&&direction!=="received")setDirection("received");}},[loaded,items,contacts,direction]);
 async function change(id:string,status:Status){setBusy(id);setConfirm(null);setFeedback(null);try{await lodgingFetch("/lodging/applications/"+id,{method:"PATCH",body:JSON.stringify({status})},true);setItems(old=>old.map(r=>r._id===id?{...r,status}:r));setFeedback({id,message:status==="contacted"?"Marcaste esta solicitud como contactada.":status==="unavailable"?"La solicitud quedó registrada como sin vacantes.":"Retiraste tu solicitud.",ok:true});}catch(e){setFeedback({id,message:e instanceof Error?e.message:"No se pudo actualizar.",ok:false});}finally{setBusy("");}}
 async function chat(id:string,participantId:string){setBusy(id);setFeedback(null);try{const conv=await lodgingFetch<{_id:string}>("/chat/start",{method:"POST",body:JSON.stringify({participantId})},true);if(!conv._id)throw new Error("No se pudo abrir el chat.");router.push("/chatpage?conversationId="+encodeURIComponent(conv._id));}catch(e){setFeedback({id,message:e instanceof Error?e.message:"No se pudo abrir el chat.",ok:false});}finally{setBusy("");}}
 const incoming=items.filter(r=>r.incoming),sent=items.filter(r=>!r.incoming),active=direction==="received"?incoming:sent;
 const pending=incoming.filter(r=>r.status==="pending").length;
 const notice=(id:string)=>feedback?.id===id?<p role="status" className={"ld-request-feedback "+(feedback.ok?"ld-request-success":"ld-request-error")}>{feedback.ok?<CheckCircle2 size={18}/>:<AlertCircle size={18}/>}<span>{feedback.message}</span></p>:null;
 return <MainLayout><main className="rm-lodging ld-inbox mx-auto max-w-3xl px-4 pb-24 pt-5 text-slate-900">
 <LodgingSectionTabs active="requests"/>
 <header className="ld-page-heading"><LodgingIcon size={38}/><div><h1>Solicitudes de hospedaje</h1><p>Consultas y solicitudes de vacante, en un solo lugar.</p></div></header>
 {loading?<p className="ld-inbox-info" role="status">Cargando…</p>:!user?<section className="ld-card ld-stack"><h2>Iniciá sesión</h2><p>Accedé a tus solicitudes recibidas y enviadas.</p><Link href="/login" onClick={()=>localStorage.setItem("post_login_redirect","/hospedaje/solicitudes")} className="ld-primary">Iniciar sesión</Link></section>:<>
 <div className="ld-inbox-toolbar"><div className="ld-inbox-switch" role="group" aria-label="Tipo de solicitud"><button aria-pressed={direction==="received"} onClick={()=>{window.history.replaceState(null,"",window.location.pathname+window.location.search);setDirection("received");setConfirm(null);}}><Inbox size={18}/><span>Recibidas{loaded&&!error?" ("+incoming.length+")":""}</span></button><button aria-pressed={direction==="sent"} onClick={()=>{window.history.replaceState(null,"",window.location.pathname+window.location.search);setDirection("sent");setConfirm(null);}}><Send size={17}/><span>Enviadas{loaded&&!error?" ("+sent.length+")":""}</span></button></div><button className="ld-inbox-refresh" onClick={()=>void load()} disabled={refreshing} aria-label="Actualizar solicitudes"><RefreshCw size={18}/></button></div>
 {direction==="received"&&pending>0&&<p className="ld-inbox-info"><Clock3 size={17}/><strong>{pending} {pending===1?"solicitud pendiente":"solicitudes pendientes"}</strong></p>}
 {error&&<p role="alert" className="ld-request-feedback ld-request-error"><AlertCircle size={18}/>{error}</p>}
 {!loaded?<p className="ld-inbox-info" role="status">Cargando solicitudes…</p>:<>
 <section className="ld-request-list" aria-label="Solicitudes de vacante">
 {active.length===0&&!error&&<div className="ld-request-empty"><Inbox size={30}/><h2>{direction==="received"?"No tenés solicitudes de vacante":"Todavía no enviaste solicitudes"}</h2><p>{direction==="received"?"Cuando alguien solicite una vacante, la vas a encontrar acá.":"Buscá un alojamiento y solicitá una vacante."}</p>{direction==="sent"&&<Link href="/hospedaje-en-rosario" className="ld-primary">Buscar hospedaje</Link>}</div>}
 {active.map(r=><article key={r._id} id={"solicitud-"+r._id} className="ld-request-card">
  <div className="ld-request-head"><span className="ld-request-icon"><LodgingIcon size={32}/></span><div><h2>{r.lodging?.name||"Alojamiento no disponible"}</h2><p>Solicitud de vacante</p></div><span className={"ld-request-status ld-status-"+r.status}>{statuses[r.status]}</span></div>
  <div className="ld-request-details"><div><UserRound size={20}/><span><small>{r.incoming?"Solicitante":"Enviada a"}</small><strong>{r.contact?.name||"Cuenta no disponible"}</strong></span></div><div>{r.purpose==="study"?<GraduationCap size={20}/>:<BriefcaseBusiness size={20}/>}<span><small>Motivo</small><strong>{r.purpose==="study"?"Estudio":"Trabajo"}</strong></span></div><div><CalendarDays size={20}/><span><small>Ingreso previsto</small><strong>{month(r.arrivalMonth)}</strong></span></div>{date(r.acceptedAt)&&<div><Clock3 size={20}/><span><small>{r.incoming?"Recibida":"Enviada"}</small><strong>{date(r.acceptedAt)}</strong></span></div>}</div>
  <div className="ld-request-actions">
  {r.contact&&r.status!=="withdrawn"&&r.status!=="unavailable"&&<button className="ld-primary ld-request-main" disabled={!!busy} onClick={()=>void chat(r._id,r.contact!._id)}><MessageCircle size={20}/>{busy===r._id?"Procesando…":"Abrir chat"}</button>}
  {r.incoming&&r.status==="pending"&&<button disabled={!!busy} className="ld-secondary" onClick={()=>void change(r._id,"contacted")}><CheckCircle2 size={18}/> Marcar contactado</button>}
  {r.incoming&&["pending","contacted"].includes(r.status)&&<button disabled={!!busy} className="ld-request-quiet" onClick={()=>setConfirm({id:r._id,status:"unavailable"})}>Sin vacantes</button>}
  {!r.incoming&&r.status!=="withdrawn"&&<button disabled={!!busy} className="ld-request-quiet" onClick={()=>setConfirm({id:r._id,status:"withdrawn"})}>Retirar solicitud</button>}
  </div>
  {confirm?.id===r._id&&<div className="ld-request-confirm"><p>{confirm.status==="unavailable"?"¿Confirmás que no hay vacantes para esta solicitud?":"¿Querés retirar tu solicitud?"}</p><div className="ld-request-actions"><button className="ld-primary" disabled={!!busy} onClick={()=>void change(r._id,confirm.status)}>Confirmar</button><button className="ld-secondary" onClick={()=>setConfirm(null)}>Cancelar</button></div></div>}{notice(r._id)}
 </article>)}
 </section>
 {direction==="received"&&<section className="ld-request-list ld-direct-list" aria-label="Consultas directas"><h2>Consultas directas {contacts.length>0&&"("+contacts.length+")"}</h2><p>Personas que abrieron el contacto de tu alojamiento. No equivalen a una reserva ni confirman que enviaron un mensaje.</p>{contactError?<p role="alert" className="ld-request-feedback ld-request-error">{contactError}</p>:contacts.length===0?<p className="ld-inbox-info">Todavía no hay consultas directas.</p>:contacts.map(c=><article id={"consulta-"+c._id} key={c._id} className="ld-request-card"><div className="ld-request-head"><span className="ld-request-icon"><MessageCircle size={25}/></span><div><h2>{c.lodging.name}</h2><p>Consulta por {c.channel==="whatsapp"?"WhatsApp":"chat"}</p></div></div><div className="ld-request-details"><div><UserRound size={20}/><span><small>Interesado/a</small><strong>{c.contact.name}</strong></span></div><div><CalendarDays size={20}/><span><small>Fecha</small><strong>{date(c.createdAt)}</strong></span></div></div><button disabled={!!busy} className="ld-primary" onClick={()=>void chat(c._id,c.contact._id)}><MessageCircle size={19}/> {busy===c._id?"Abriendo…":"Abrir chat"}</button>{notice(c._id)}</article>)}</section>}
 </>}
 <p className="ld-inbox-disclaimer">Las solicitudes no son reservas confirmadas. Coordiná la visita directamente; no hay pagos dentro de Rosario Market.</p>
 </>}
 </main></MainLayout>;
}
