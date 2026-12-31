"use client";
import {useEffect,useRef,useState} from "react";
import {CheckCircle2,Eye,Download,FileCheck2,RefreshCw,ShieldCheck,MapPin} from "lucide-react";
import {lodgingFetch,LODGING_API} from "../lib/lodging";
import {LodgingFeedback,lodgingDate,type ProofKind} from "./LodgingVerificationForm";
type Proof={_id:string;kind:ProofKind;expiresAt:string;createdAt?:string};
type Item={_id:string;name:string;address:string;location?:{coordinates:[number,number]};addressVerified:boolean;active:boolean;blocked:boolean;category:string;verificationStatus?:string;reviewVersion:string;verifiedUntil?:string;reviewSubmittedAt?:string;reviewedAt?:string;reviewNote?:string;approvalEmail?:string;approvalNotice?:boolean;ownSubmission?:boolean;proofs:Proof[]};
type Review={_id:string;rating:number;comment?:string;updatedAt:string;lodging?:{name:string}};
type Result={ok:boolean;verificationStatus?:string;active?:boolean;verifiedUntil?:string;noticeQueued?:boolean};
type Preview={url:string;size:number;extension:string;loaded:boolean};
const labels:Record<ProofKind,string>={front:"Frente y entrada",room:"Habitación",common:"Otro ambiente",address:"Domicilio y derecho a ofrecer",authorization:"Habilitación / excepción aplicable",safety:"Constancia de seguridad"};
const kinds=Object.keys(labels) as ProofKind[];
const dayLabel=(date:Date)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Argentina/Cordoba",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
function Verify({item,busy,change}:{item:Item;busy:boolean;change:(path:string,body:object)=>Promise<void>}){
 const [checks,setChecks]=useState<Record<ProofKind,boolean>>({address:false,authorization:false,safety:false,front:false,room:false,common:false}),[reference,setReference]=useState(""),[until,setUntil]=useState(""),[note,setNote]=useState(""),[error,setError]=useState(""),[previews,setPreviews]=useState<Partial<Record<ProofKind,Preview>>>({}),[fetching,setFetching]=useState<ProofKind|null>(null),[downloaded,setDownloaded]=useState<ProofKind[]>([]),[visible,setVisible]=useState<ProofKind|null>(null);
 const urls=useRef(new Set<string>()),mounted=useRef(true),controller=useRef<AbortController|null>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;controller.current?.abort();urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();};},[]);
 async function open(p:Proof){
  setError("");setVisible(p.kind);
  if(previews[p.kind])return;
  const abort=new AbortController();controller.current=abort;setFetching(p.kind);
  try{
   const response=await fetch(LODGING_API+"/admin/lodging/evidence/"+p._id,{cache:"no-store",signal:abort.signal,headers:{Authorization:"Bearer "+localStorage.getItem("marketplace_token")}});
   if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.message||"No se pudo acceder al comprobante.");}
   const blob=await response.blob();
   if(!["image/jpeg","image/png"].includes(blob.type)||blob.size===0||blob.size>750*1024)throw new Error("El servidor no devolvió una imagen válida.");
   if(!mounted.current||abort.signal.aborted)return;
   const url=URL.createObjectURL(blob);urls.current.add(url);
   setPreviews(old=>({...old,[p.kind]:{url,size:blob.size,extension:blob.type==="image/png"?"png":"jpg",loaded:false}}));
  }catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:"No se pudo abrir.");}finally{if(mounted.current&&!abort.signal.aborted)setFetching(null);}
 }
 const checked=kinds.filter(k=>checks[k]&&previews[k]?.loaded&&item.proofs.some(p=>p.kind===k&&new Date(p.expiresAt)>new Date())).length;
 const min=dayLabel(new Date(Date.now()+86400000)),max=dayLabel(new Date(Date.now()+180*86400000)),deadline=new Date(until+"T00:00:00-03:00");
 const dateOk=!!until&&deadline>new Date()&&+deadline<=Date.now()+180*86400000;
 const missing=[...(item.ownSubmission?["No podés aprobar tu propia ficha. Se requiere otra cuenta revisora autorizada."]:[]),...(checked!==6?["Comprobá los 6 archivos ("+checked+"/6)."]:[]),...(reference.trim().length<15?["La referencia requiere al menos 15 caracteres (faltan "+(15-reference.trim().length)+")."]:[]),...(!dateOk?["Elegí una fecha futura, dentro de los próximos 180 días."]:[])];
 const pending=item.verificationStatus==="pending",approved=item.verificationStatus==="approved",valid=approved&&!!item.verifiedUntil&&new Date(item.verifiedUntil)>new Date();
 const state=item.blocked?"Bloqueado":pending?"Pendiente de revisión":valid?(item.active?"Habilitado":"Aprobado · pausado"):approved?"Vencido":item.verificationStatus==="rejected"?"Rechazado / requiere correcciones":"Borrador";
 return <article className="ld-card ld-stack" id={"lodging-"+item._id}>
  <div className="ld-heading-row"><div><h2>{item.name}</h2><p className="ld-muted">{item.address}</p></div><span className={"ld-pill "+(valid&&!item.blocked?"ld-ok":pending?"ld-wait":item.blocked||item.verificationStatus==="rejected"?"ld-bad":"")}>{state}</span></div>
  {item.reviewSubmittedAt&&<p className="ld-muted">Recibida: {lodgingDate(item.reviewSubmittedAt)}</p>}
  {item.reviewedAt&&<p className="ld-muted">Resuelta: {lodgingDate(item.reviewedAt)}</p>}
  <div className="ld-actions">{item.location&&<a target="_blank" rel="noreferrer" className="ld-secondary" href={"https://www.google.com/maps/search/?api=1&query="+item.location.coordinates[1]+","+item.location.coordinates[0]}><MapPin size={17}/> Ver punto</a>}<a target="_blank" rel="noreferrer" className="ld-secondary" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(item.address)}>Contrastar dirección</a></div>
  {pending&&!item.blocked&&<section className="ld-stack ld-proof-section">
   <h3>Revisión documental</h3><p className="ld-muted">Abrí las imágenes, comprobá que correspondan al lugar y contrastá domicilio, titular y constancias con el organismo competente. La revisión documental no equivale a una inspección oficial.</p>
   <div className="ld-progress-label"><strong>{item.proofs.length}/6 recibidos</strong><strong>{checked}/6 revisados</strong></div><progress max={6} value={checked} aria-label="Archivos revisados"/>
   {kinds.map(k=>{
    const proof=item.proofs.find(p=>p.kind===k),preview=previews[k];return <div className="ld-file" key={k}>
     <div className="ld-file-heading"><FileCheck2 size={21}/><strong>{labels[k]}</strong><span className={"ld-pill "+(proof?"ld-ok":"ld-bad")}>{proof?"Recibido":"Falta archivo"}</span></div>
     {proof&&<><small className="ld-muted">{proof.createdAt?"Subido: "+lodgingDate(proof.createdAt):"Archivo registrado"}</small><div className="ld-actions"><button disabled={!!fetching} onClick={()=>visible===k&&preview?setVisible(null):void open(proof)}><Eye size={16}/>{fetching===k?"Abriendo…":visible===k&&preview?"Cerrar vista":"Ver archivo"}</button>{preview?.loaded&&<a className="ld-secondary" href={preview.url} download={"hospedaje-"+k+"."+preview.extension} onClick={()=>setDownloaded(old=>old.includes(k)?old:[...old,k])}><Download size={16}/> Descargar</a>}</div>
      {preview&&visible===k&&<div className="ld-preview"><img src={preview.url} alt={"Comprobante privado: "+labels[k]} onLoad={()=>setPreviews(old=>({...old,[k]:{...preview,loaded:true}}))} onError={()=>{setError("No se pudo mostrar "+labels[k]+". Volvé a actualizar e intentá nuevamente.");setChecks(old=>({...old,[k]:false}));setPreviews(old=>{const next={...old};delete next[k];return next;});URL.revokeObjectURL(preview.url);urls.current.delete(preview.url);}}/><small>{Math.ceil(preview.size/1024)} KB · Solo administración</small></div>}
      {preview?.loaded&&<span className="ld-valid"><CheckCircle2 size={16}/> Archivo abierto correctamente</span>}
      {downloaded.includes(k)&&<span className="ld-valid"><Download size={16}/> Descarga solicitada al dispositivo. Revisá Descargas para confirmar el guardado.</span>}
      <label className="ld-check"><input type="checkbox" disabled={!preview?.loaded||busy} checked={checks[k]} onChange={e=>setChecks({...checks,[k]:e.target.checked})}/><span>Comprobé {labels[k].toLowerCase()}</span></label>
     </>}
    </div>;
   })}
   {error&&<LodgingFeedback title="No se pudo abrir el archivo" body={error} tone="error"/>}
   <label className="ld-stack">Referencia del organismo y método de comprobación<textarea maxLength={500} value={reference} onChange={e=>setReference(e.target.value)} placeholder="Ej.: organismo consultado, referencia pública y método utilizado. Sin datos sensibles." rows={3}/><small className="ld-muted">{reference.trim().length}/15 caracteres mínimos</small></label>
   <label className="ld-stack">Vencimiento de revisión<input type="date" min={min} max={max} value={until} onChange={e=>setUntil(e.target.value)}/><small className="ld-muted">Fecha futura, máximo 180 días, o antes si vence alguna constancia.</small></label>
   {missing.length>0&&<div className="ld-feedback ld-info"><ShieldCheck size={22}/><div><strong>Para poder aprobar</strong><ul>{missing.map(m=><li key={m}>{m}</li>)}</ul></div></div>}
   <button disabled={busy||missing.length>0} onClick={()=>void change(item._id,{action:"approve",revision:item.reviewVersion,...checks,photos:checks.front&&checks.room&&checks.common,reference,verifiedUntil:until+"T00:00:00-03:00"})} className="ld-primary"><ShieldCheck size={18}/>{busy?"Guardando…":item.active?"Aprobar y habilitar publicación":"Aprobar (mantener pausada)"}</button>
  </section>}
  {approved&&<div className="ld-stack"><LodgingFeedback title={valid?(item.active?"Hospedaje habilitado":"Revisión aprobada · publicación pausada"):"Revisión vencida"} body={valid?"Válida hasta "+lodgingDate(item.verifiedUntil):"Ya no debe aparecer en el catálogo."} tone={valid?"success":"info"}/><div className="ld-file"><strong>Avisos al titular</strong><span>{item.approvalNotice?"Notificación registrada en Avisos.":"La notificación aún no está registrada."}</span><span>{item.approvalEmail==="sent"?"Correo aceptado por el servidor de correo (no confirma lectura).":item.approvalEmail==="failed"?"No se pudo enviar el correo.":item.approvalEmail==="sending"?"Envío de correo en curso.":"Correo pendiente."}</span>{valid&&(!item.approvalNotice||item.approvalEmail!=="sent")&&<button disabled={busy||item.ownSubmission} onClick={()=>void change(item._id,{action:"retry-notice",revision:item.reviewVersion})}>Reintentar aviso / correo</button>}</div></div>}
  {item.reviewNote&&<LodgingFeedback title="Motivo registrado" body={item.reviewNote} tone="info"/>}
  {(pending||approved)&&!item.blocked&&<details className="ld-disclosure"><summary>{approved?"Retirar aprobación":"Rechazar inscripción"}</summary><div className="ld-stack mt-3"><label className="ld-stack">Motivo para el titular<textarea maxLength={500} rows={2} value={note} onChange={e=>setNote(e.target.value)} placeholder="Indicá qué debe corregir."/></label><button disabled={busy||note.trim().length<5} className="ld-danger" onClick={()=>void change(item._id,{action:approved?"revoke":"reject",revision:item.reviewVersion,note})}>{approved?"Confirmar retiro":"Confirmar rechazo"}</button></div></details>}
  <details className="ld-disclosure"><summary>Administrar bloqueo</summary><button disabled={busy} className="ld-danger mt-3" onClick={()=>void change(item._id,{action:item.blocked?"unblock":"block"})}>{item.blocked?"Desbloquear (requiere revisión)":"Confirmar bloqueo"}</button></details>
 </article>;
}
export default function AdminLodgingPanel(){
 const [items,setItems]=useState<Item[]>([]),[reviews,setReviews]=useState<Review[]>([]),[error,setError]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[filter,setFilter]=useState("all"),[feedback,setFeedback]=useState<{id:string;title:string;body:string;tone:"success"|"info"}|null>(null);
 async function load(){try{const data=await lodgingFetch<{items:Item[];reviews:Review[]}>("/admin/lodging",{},true);setItems(data.items);setReviews(data.reviews);setError("");}catch(e){setError(e instanceof Error?e.message:"No se pudo cargar.");}finally{setLoading(false);}}
 useEffect(()=>{void load();},[]);
 useEffect(()=>{if(!loading&&window.location.hash.startsWith("#lodging-"))document.getElementById(window.location.hash.slice(1))?.scrollIntoView({block:"start"});},[loading]);
 async function change(path:string,body:object){
  setBusy(true);setError("");setFeedback(null);
  try{
   const result=await lodgingFetch<Result>("/admin/lodging/"+path,{method:"PATCH",body:JSON.stringify(body)},true);
   const action=(body as {action?:string}).action,name=items.find(i=>i._id===path)?.name||"El alojamiento";
   const title=action==="approve"?(result.active===false?"Revisión aprobada · ficha pausada":"¡Hospedaje habilitado!"):action==="retry-notice"?"Aviso registrado":action==="reject"?"Inscripción rechazada":action==="revoke"?"Aprobación retirada":action==="block"?"Alojamiento bloqueado":action==="unblock"?"Alojamiento desbloqueado":"Valoración actualizada";
   const detail=action==="approve"?(name+" · La resolución quedó guardada. "+(result.noticeQueued?"Se registró la notificación del titular; el correo se procesa por separado.":"No se pudo confirmar el aviso. Usá Reintentar aviso.")):"La operación quedó registrada."+(result.noticeQueued?" Se registró el aviso al titular.":"");
   setFeedback({id:path,title,body:detail,tone:result.noticeQueued===false&&action==="approve"?"info":"success"});
   if(result.verificationStatus)setItems(old=>old.map(i=>i._id===path?{...i,verificationStatus:result.verificationStatus,active:result.active??i.active,verifiedUntil:result.verifiedUntil,approvalNotice:result.noticeQueued}:i));
   setFilter("all");await load();window.requestAnimationFrame(()=>document.getElementById("ld-admin-feedback")?.scrollIntoView({block:"center",behavior:"smooth"}));
  }catch(e){setError(e instanceof Error?e.message:"No se pudo guardar.");}finally{setBusy(false);}
 }
 const pending=items.filter(i=>i.verificationStatus==="pending").length,approved=items.filter(i=>i.verificationStatus==="approved"&&!i.blocked).length;
 return <section className="rm-lodging ld-workflow ld-stack ld-card">
  <div className="ld-heading-row"><div><h2>Verificación de hospedajes</h2><p className="ld-muted">Revisá solicitudes y consultá resoluciones.</p></div><button disabled={busy||loading} onClick={()=>void load()}><RefreshCw size={17}/> Actualizar</button></div>
  <div className="ld-stats"><button aria-pressed={filter==="pending"} onClick={()=>setFilter("pending")}><strong>{pending}</strong>Pendientes</button><button aria-pressed={filter==="approved"} onClick={()=>setFilter("approved")}><strong>{approved}</strong>Aprobados</button><button aria-pressed={filter==="all"} onClick={()=>setFilter("all")}><strong>{items.length}</strong>Todas</button></div>
  {feedback&&<div id="ld-admin-feedback"><LodgingFeedback {...feedback}/></div>}{error&&<LodgingFeedback tone="error" title="No se pudo completar la operación" body={error}/>}
  {loading?<p>Cargando inscripciones…</p>:!error&&items.filter(i=>filter==="all"||i.verificationStatus===filter).length===0?<p>No hay inscripciones en este estado.</p>:null}
  {items.filter(i=>filter==="all"||i.verificationStatus===filter).map(i=><Verify key={i._id+":"+i.reviewVersion+":"+i.verificationStatus} item={i} busy={busy} change={change}/>)}
  <h3>Valoraciones pendientes ({reviews.length})</h3>{reviews.map(r=><div key={r._id} className="ld-file"><strong>{r.lodging?.name||"Ficha no disponible"} · {r.rating}/5</strong>{r.comment&&<p>{r.comment}</p>}<div className="ld-actions"><button disabled={busy} onClick={()=>void change("reviews/"+r._id,{status:"approved",updatedAt:r.updatedAt})}>Aprobar</button><button disabled={busy} onClick={()=>void change("reviews/"+r._id,{status:"rejected",updatedAt:r.updatedAt})}>Rechazar</button></div></div>)}
 </section>;
}
