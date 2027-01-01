"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import LodgingSectionTabs from "../../componentes/LodgingSectionTabs";
import LodgingIcon from "../../componentes/LodgingIcon";
import { CheckCircle2, Clock3, FileCheck2, Plus, RefreshCw } from "lucide-react";
import LodgingVerificationForm,{LodgingFeedback,lodgingDate,type Verification} from "../../componentes/LodgingVerificationForm";
import LocationPicker from "../../componentes/localtionPicker";
import MainLayout from "../../componentes/MainLayout";
import {useAuth} from "../../context/authContext";
import {lodgingFetch,lodgingConfig,type LodgingConfig,type Lodging} from "../../lib/lodging";
type Business={_id:string;name:string;address:string;location:{coordinates:[number,number]};logo:string;categories:string[]};
type Mine=Omit<Lodging,"business"> & Verification & {businessId:string|null;street?:string;streetNumber?:string;locality?:string;active:boolean;blocked:boolean;category:string;reviewVersion:string};
const empty={businessId:"",name:"",subtype:"",street:"",streetNumber:"",locality:"Rosario",neighborhood:"",description:"",amount:"",unit:"month",lat:"",lng:"",isStudentFriendly:true,flexible:false,active:true};
const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2";
export default function Page(){
 const {user,loading}=useAuth();
 const [config,setConfig]=useState<LodgingConfig|null>(null),[items,setItems]=useState<Mine[]>([]),[businesses,setBusinesses]=useState<Business[]>([]),[form,setForm]=useState(empty),[id,setId]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[formOpen,setFormOpen]=useState(false),[loadError,setLoadError]=useState(""),[success,setSuccess]=useState(false),[focusId,setFocusId]=useState("");
 async function load(){try{const [cfg,mine]=await Promise.all([lodgingConfig(),lodgingFetch<{businesses:Business[];items:Mine[]}>("/lodging/mine",{},true)]);setConfig(cfg);setItems(mine.items);setBusinesses(mine.businesses.filter(b=>b.categories.includes("hospedaje")));setLoadError("");setReady(true);return mine.items;}catch(e){setLoadError(e instanceof Error?e.message:"Error al cargar.");throw e;}}
 useEffect(()=>{setReady(false);setItems([]);setFormOpen(false);if(user){void load().then(rows=>{setFormOpen(rows.length===0);const hash=window.location.hash.slice(1);if(hash.startsWith("lodging-"))setFocusId(hash.slice(8));}).catch(()=>{});}},[user?.id]);
 useEffect(()=>{if(!user)return;const refresh=()=>{if(document.visibilityState==="visible")void load().catch(()=>{});};window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};},[user?.id]);
 useEffect(()=>{if(!focusId)return;const target=document.getElementById("lodging-"+focusId);if(target){target.scrollIntoView({behavior:"smooth",block:"start"});setFocusId("");}},[focusId,items]);
 function newForm(){setId("");setForm(empty);setFormOpen(true);setMessage("");window.requestAnimationFrame(()=>document.getElementById("lodging-edit")?.scrollIntoView({behavior:"smooth",block:"start"}));}
 function selectBusiness(value:string){const b=businesses.find(x=>x._id===value);setForm(prev=>({...prev,businessId:value,lat:b?.location?.coordinates?.length===2?String(b.location.coordinates[1]):"",lng:b?.location?.coordinates?.length===2?String(b.location.coordinates[0]):""}));}
 function edit(item:Mine){setFormOpen(true);setMessage("");setId(item._id);window.requestAnimationFrame(()=>document.getElementById("lodging-edit")?.scrollIntoView({behavior:"smooth",block:"start"}));setForm({businessId:item.businessId||"",name:item.name,subtype:item.subtype,street:item.street||"",streetNumber:item.streetNumber||"",locality:item.locality||"Rosario",neighborhood:item.neighborhood,description:item.description,amount:item.price?String(item.price.amount):"",unit:item.price?.unit||"month",lat:String(item.location.coordinates[1]),lng:String(item.location.coordinates[0]),isStudentFriendly:item.isStudentFriendly,flexible:item.flexible,active:item.active});}
 async function save(){
  setBusy(true);setMessage("");setSuccess(false);
  try{
   const saved=await lodgingFetch<{id:string}>("/lodging/mine"+(id?"/"+id:""),{method:id?"PUT":"POST",body:JSON.stringify(form)},true);
   setMessage("Ficha guardada. Adjuntá las fotos y los documentos para solicitar revisión.");setSuccess(true);setForm(empty);setId("");setFormOpen(false);
   setFocusId(saved.id);await load().catch(()=>{});
  }catch(e){setMessage(e instanceof Error?e.message:"No se pudo guardar.");}finally{setBusy(false);}
 }
 async function toggle(item:Mine){setBusy(true);setMessage("");setSuccess(false);try{await lodgingFetch("/lodging/mine/"+item._id+(item.active?"/pause":"/resume"),{method:"PATCH"},true);setItems(old=>old.map(i=>i._id===item._id?{...i,active:!item.active}:i));setMessage(item.active?"Publicación pausada.":"Publicación activada.");setSuccess(true);await load().catch(()=>{});}catch(e){setMessage(e instanceof Error?e.message:"No se pudo cambiar el estado.");}finally{setBusy(false);}}
 function submitted(item:Mine,date?:string){setItems(old=>old.map(i=>i._id===item._id?{...i,verificationStatus:"pending",reviewSubmittedAt:date||i.reviewSubmittedAt}:i));setFocusId(item._id);setFormOpen(false);}
 return <MainLayout><div className="rm-lodging ld-workflow mx-auto max-w-3xl px-4 pb-24 pt-5 text-slate-900">
 <LodgingSectionTabs active="mine"/>
 <div className="ld-page-heading"><LodgingIcon size={36}/><div><h1>{ready&&items.length?"Mis hospedajes":"Inscribir hospedaje"}</h1><p>Gestioná tus alojamientos, documentación y estado de revisión.</p></div></div>
 <div className="ld-actions mt-4">{user&&<button onClick={()=>void load().catch(()=>{})}><RefreshCw size={17}/> Actualizar</button>}</div>
 {loadError&&<LodgingFeedback tone="error" title="No pudimos actualizar el estado" body={loadError}/>}
 {message&&<LodgingFeedback title={success?"Cambios guardados":"Revisá los datos"} body={message} tone={success?"success":"error"}/>}
 {loading?<p>Cargando…</p>:!user?<div className="ld-stack mt-4"><Link href="/register?intent=lodging" className="ld-primary">Crear cuenta e inscribir alojamiento</Link><Link href="/login" onClick={()=>localStorage.setItem("post_login_redirect","/hospedaje/gestion")} className="ld-secondary">Ya tengo cuenta · Iniciar sesión</Link></div>:!ready?<p className="mt-4">{loadError?"Volvé a intentar con Actualizar.":"Cargando tus inscripciones…"}</p>:<>
 <section className="ld-stack mt-4">{items.map(item=>{
  const status=item.verificationStatus||"draft",valid=status==="approved"&&!!item.verifiedUntil&&new Date(item.verifiedUntil)>new Date(),published=valid&&item.active&&!!config?.active&&item.category==="hospedaje"&&config.subcategories.some(s=>s.slug===item.subtype)&&!item.blocked;
  const pending=status==="pending",rejected=status==="rejected",draft=status==="draft",title=item.blocked?"Bloqueado":pending?"En revisión":rejected?"Requiere correcciones":valid?(published?"Habilitado":"Aprobado · sin publicación"):status==="approved"?"Verificación vencida":"Borrador";
  return <article key={item._id} id={"lodging-"+item._id} className="ld-card ld-stack">
   <div className="ld-heading-row"><div><h2>{item.name}</h2><p className="ld-muted">{item.address}</p></div><span className={"ld-pill "+(item.blocked||rejected?"ld-bad":published?"ld-ok":pending?"ld-wait":"")}>{title}</span></div>
   {pending&&<><LodgingFeedback title="¡Inscripción recibida!" body="Tu alojamiento fue enviado a administración. Está pendiente de revisión y todavía no se muestra públicamente. Te avisaremos cuando haya una resolución." tone="info"/><div className="ld-timeline"><div><CheckCircle2 size={20}/><span><strong>Ficha y documentación recibidas</strong><small>{lodgingDate(item.reviewSubmittedAt)||"Recepción registrada"}</small></span></div><div><Clock3 size={20}/><span><strong>Revisión de administración</strong><small>Pendiente</small></span></div><div><FileCheck2 size={20}/><span><strong>Habilitación</strong><small>Esperando resolución</small></span></div></div></>}
   {valid&&!item.blocked&&<LodgingFeedback title={published?"¡Buenas noticias! Tu hospedaje fue habilitado":"¡Buenas noticias! Tu hospedaje fue aprobado"} body={(published?"La revisión documental fue aprobada. Podés acceder a la publicación.":"La revisión está vigente, pero la ficha no está publicada.")+" Vigente hasta "+lodgingDate(item.verifiedUntil)+"."}/>}
   {status==="approved"&&!valid&&<LodgingFeedback tone="info" title="Verificación vencida" body="Renová la documentación para volver a publicar."/>}
   {(item.blocked||rejected)&&<LodgingFeedback tone="error" title={item.blocked?"Ficha bloqueada":"Inscripción requiere correcciones"} body={item.reviewNote||"Consultá a administración antes de volver a enviar."}/>}
   {!draft&&item.reviewedAt&&<p className="ld-muted">Resolución: {lodgingDate(item.reviewedAt)}</p>}
   {draft&&!item.blocked&&<LodgingVerificationForm key={item._id+":"+item.reviewVersion} id={item._id} item={item} onRefresh={async()=>{await load();}} onSubmitted={date=>submitted(item,date)}/>}
   {!item.blocked&&!pending&&<div className="ld-actions">{published&&<Link className="ld-primary" href={"/hospedaje-en-rosario/"+item._id}>Ver publicación</Link>}{valid&&<button disabled={busy||(!item.active&&!config?.active)} onClick={()=>void toggle(item)}>{item.active?"Pausar publicación":"Activar publicación"}</button>}<button onClick={()=>edit(item)}>{rejected?"Corregir ficha":status==="approved"?"Editar / renovar revisión":"Editar datos"}</button></div>}
  </article>;
 })}</section>
 {config?.active&&items.length>0&&!formOpen&&<button className="ld-secondary mt-4" onClick={newForm}><Plus size={18}/> Inscribir otro alojamiento</button>}
 {!config?.active?<p className="mt-3">Hospedaje no está disponible actualmente.</p>:formOpen&&<form id="lodging-edit" className="ld-card ld-stack ld-edit mt-5" onSubmit={e=>{e.preventDefault();void save();}}>
 <h2 className="text-xl font-bold">{id?"Editar alojamiento":"Crear ficha de alojamiento"}</h2><label className="grid gap-1 font-semibold">Tipo de inscripción<select className={field} value={form.businessId} onChange={e=>selectBusiness(e.target.value)}><option value="">Particular / profesional · inscripción directa</option>{businesses.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select></label>
 <label className="grid gap-1 font-semibold">Tipo<select required className={field} value={form.subtype} onChange={e=>setForm({...form,subtype:e.target.value})}><option value="">Seleccionar</option>{config.subcategories.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>
 <p className="text-sm text-slate-700">El domicilio corresponde al lugar ofrecido, no a tu casa particular si es distinta. Se mostrará solo después de la revisión.</p>
 {([["name","Nombre del alojamiento"],["street","Calle"],["streetNumber","Altura / número"],["locality","Localidad"],["neighborhood","Barrio (opcional)"],["amount","Precio de referencia en ARS (opcional)"]] as const).map(([key,label])=><label key={key} className="grid gap-1 font-semibold">{label}<input className={field} required={["name","street","streetNumber","locality"].includes(key)} type={key==="amount"?"number":"text"} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
 <div className="ld-location rounded-xl bg-[#12344d] p-3 text-white"><p className="mb-2 text-sm font-bold">Buscá la dirección exacta en el mapa y elegí la sugerencia</p><LocationPicker key={id||"new"} userCity={form.locality||"Rosario"} value={form.lat&&form.lng?{lat:Number(form.lat),lng:Number(form.lng),address:form.street+" "+form.streetNumber+", "+form.locality}:null} onChange={loc=>setForm(prev=>({...prev,lat:String(loc.lat),lng:String(loc.lng)}))}/></div>
 {form.lat&&form.lng&&<a href={"https://www.google.com/maps/search/?api=1&query="+form.lat+","+form.lng} target="_blank" rel="noreferrer" className="text-sm font-bold text-orange-800 underline">Ver punto seleccionado en el mapa</a>}
 <button type="button" className="rounded-lg border border-orange-300 px-3 py-2 font-semibold text-orange-800" onClick={()=>{if(!navigator.geolocation){setMessage("Ubicación no disponible");return;}navigator.geolocation.getCurrentPosition(p=>setForm(prev=>({...prev,lat:String(p.coords.latitude),lng:String(p.coords.longitude)})),()=>setMessage("No pudimos obtener tu ubicación. Revisá el permiso."),{enableHighAccuracy:true,timeout:10000});}}>Usar ubicación actual del alojamiento</button><label className="grid gap-1 font-semibold">Unidad<select className={field} value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}><option value="month">Por mes</option><option value="night">Por noche</option></select></label>
 <label className="grid gap-1 font-semibold">Descripción y condiciones<textarea className={field} rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Servicios incluidos, depósito, convivencia, disponibilidad..."/></label>
 {([["isStudentFriendly","Apto para estudiantes"],["flexible","Condiciones de alquiler flexibles"],["active","Publicar después de la aprobación"]] as const).map(([key,label])=><label key={key} className="ld-check"><input type="checkbox" checked={form[key]} onChange={e=>setForm({...form,[key]:e.target.checked})}/><span>{label}</span></label>)}
 {(!form.lat||!form.lng)&&<p className="ld-muted">Seleccioná la dirección en el mapa para continuar.</p>}{id&&<p className="ld-muted">Editar los datos reinicia la revisión y requiere volver a adjuntar los archivos.</p>}<button disabled={busy||!form.lat||!form.lng} type="submit" className="ld-primary">{busy?"Guardando…":"Guardar y adjuntar fotos"}</button>{items.length>0&&<button type="button" onClick={()=>{setId("");setForm(empty);setFormOpen(false);}}>Cancelar</button>}
 </form>}</>}</div></MainLayout>
}


