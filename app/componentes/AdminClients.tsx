"use client";
import {useEffect,useRef,useState} from "react";
import {confirmAdminRemoval} from "../lib/adminRemoval";
import {Trash2,UserPlus,Users,Eye,EyeOff,Copy,Search,Store,CheckCircle,RefreshCw} from "lucide-react";
type Client={_id:string;name:string;email:string;whatsapp:string;contactAddress:string;role:string;businessId?:string|null;pendingPassword:boolean;blocked:boolean;createdAt:string};
type Result={clients:Client[];total:number;registered:number;pending:number;pages:number};
type Request=(path:string,options?:RequestInit)=>Promise<any>;
const blank={email:"",name:"",whatsapp:"",contactAddress:"",consent:false};
const inputStyle={width:"100%",minWidth:0,boxSizing:"border-box" as const};
const actionStyle={minHeight:42,justifyContent:"center",whiteSpace:"normal" as const};
export default function AdminClients({request}:{request:Request}){
 const [form,setForm]=useState(blank);
 const [data,setData]=useState<Result>({clients:[],total:0,registered:0,pending:0,pages:1});
 const [query,setQuery]=useState("");
 const [page,setPage]=useState(1);
 const [revision,setRevision]=useState(0);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [busy,setBusy]=useState("");
 const [error,setError]=useState("");
 const [listError,setListError]=useState("");
 const [status,setStatus]=useState("");
 const [visible,setVisible]=useState<{id:string;password:string}|null>(null);
 const [created,setCreated]=useState<{email:string;password:string}|null>(null);
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{
   const ctrl=new AbortController();
   setLoading(true);setListError("");
   const timer=setTimeout(()=>{
     request("/clients?page="+page+"&search="+encodeURIComponent(query),{signal:ctrl.signal}).then(r=>{if(!ctrl.signal.aborted)setData(r)}).catch(err=>{if(!ctrl.signal.aborted)setListError(err.message)}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false)});
   },query?250:0);
   return()=>{clearTimeout(timer);ctrl.abort()};
 },[request,page,query,revision]);
 useEffect(()=>{if(!created&&!visible)return;const timer=setTimeout(()=>{setCreated(null);setVisible(null);},90000);return()=>clearTimeout(timer);},[created,visible]);
 const refresh=()=>setRevision(v=>v+1);
 const field=(name:"email"|"name"|"whatsapp"|"contactAddress",value:string)=>setForm(f=>({...f,[name]:value}));
 async function add(ev:React.FormEvent){
   ev.preventDefault();if(saving)return;setSaving(true);setError("");setStatus("");setCreated(null);setVisible(null);
   try{
     const r=await request("/clients",{method:"POST",body:JSON.stringify(form)});
     if(!active.current)return;
     setCreated({email:r.client.email,password:r.temporaryPassword});setForm(blank);setQuery("");setPage(1);refresh();setStatus("Cliente registrado correctamente. No se envió ningún correo.");
   }catch(err){setError(err instanceof Error?err.message:"No se pudo registrar el cliente.");}
   finally{if(active.current)setSaving(false);}
 }
 async function reveal(c:Client){
   if(visible?.id===c._id){setVisible(null);return;}
   setBusy(c._id);setError("");setVisible(null);
   try{const r=await request("/clients/"+c._id+"/password");if(active.current)setVisible({id:c._id,password:r.temporaryPassword});}catch(err){setError(err instanceof Error?err.message:"No se pudo consultar la clave.");refresh();}finally{setBusy("");}
 }
 async function copy(value:string){
   try{await navigator.clipboard.writeText(value);setStatus("Copiado.");}catch{setStatus("No se pudo copiar automáticamente. Seleccioná el texto.");}
 }
 async function seller(c:Client){
   setBusy(c._id);setError("");
   try{await request("/clients/"+c._id+"/seller",{method:"PATCH"});setStatus("Perfil habilitado como negocio. Ya tiene los mismos accesos comerciales que los demás negocios.");refresh();}catch(err){setError(err instanceof Error?err.message:"No se pudo habilitar.");}finally{setBusy("");}
 }
 async function remove(c:Client){
   if(busy)return;
   setBusy(c._id);setError("");setStatus("");setVisible(null);setCreated(null);
   try{if(await confirmAdminRemoval(request,"users",c._id,c.name)){setStatus("Cliente y cuenta eliminados.");refresh();}}
   catch(err){setError(err instanceof Error?err.message:"No se pudo confirmar la baja.");refresh();}
   finally{setBusy("");}
 }
 return <>
   <section className="adm-card" style={{display:"grid",gap:16,minWidth:0}}>
     <h2 className="adm-card-title"><Users size={20}/> Mis clientes</h2>
     <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
       <div style={{flex:"1 1 150px",padding:14,border:"1px solid var(--adm-border)",borderRadius:14}}><strong style={{fontSize:26}}>{data.registered} / 100</strong><div className="adm-muted">Clientes registrados</div><progress value={Math.min(data.registered,100)} max={100} style={{width:"100%",accentColor:"#f97316"}}/></div>
       <div style={{flex:"1 1 150px",padding:14,border:"1px solid var(--adm-border)",borderRadius:14}}><strong style={{fontSize:26}}>{data.pending}</strong><div className="adm-muted">Con clave temporal activa</div></div>
     </div>
     <h3 className="adm-card-title"><UserPlus size={19}/> Alta rápida de cliente</h3>
     <p className="adm-muted">Registrá los datos autorizados por el cliente. Solo el correo es obligatorio. No se envían códigos ni correos automáticos.</p>
     <form onSubmit={add} style={{display:"grid",gap:12}}>
       <label>Correo electrónico<input type="email" required maxLength={254} value={form.email} onChange={ev=>field("email",ev.target.value)} className="adm-input" style={inputStyle} placeholder="negocio@email.com"/></label>
       <label>Nombre (opcional)<input maxLength={120} value={form.name} onChange={ev=>field("name",ev.target.value)} className="adm-input" style={inputStyle} placeholder="Si lo dejás vacío, se usa el nombre del correo"/></label>
       <label>WhatsApp (opcional)<input type="tel" maxLength={40} value={form.whatsapp} onChange={ev=>field("whatsapp",ev.target.value)} className="adm-input" style={inputStyle} placeholder="+54 9 341..."/></label>
       <label>Dirección de contacto privada (opcional)<input maxLength={250} value={form.contactAddress} onChange={ev=>field("contactAddress",ev.target.value)} className="adm-input" style={inputStyle}/></label>
       <label style={{display:"flex",gap:10,alignItems:"flex-start",fontSize:14}}><input type="checkbox" required checked={form.consent} onChange={ev=>setForm(f=>({...f,consent:ev.target.checked}))}/> El cliente autorizó que registre sus datos y prepare su cuenta.</label>
       <button className="adm-btn-sm orange" type="submit" style={actionStyle} disabled={saving||!form.email.trim()||!form.consent}><UserPlus size={17}/>{saving?"Registrando...":"Registrar cliente"}</button>
     </form>
     {created&&<div role="status" style={{background:"#ecfdf5",color:"#14532d",border:"1px solid #86efac",borderRadius:12,padding:14,display:"grid",gap:10,overflowWrap:"anywhere"}}>
       <strong><CheckCircle size={18} style={{verticalAlign:"middle"}}/> Cuenta creada</strong><span>{created.email}</span><strong>{created.password}</strong>
       <button type="button" className="adm-btn-sm green" style={actionStyle} onClick={()=>copy("Correo: "+created.email+"\nContraseña temporal: "+created.password)}> <Copy size={16}/> Copiar datos de acceso</button>
       <button type="button" className="adm-btn-sm" style={actionStyle} onClick={()=>setCreated(null)}>Ocultar datos</button>
     </div>}
     {status&&<div role="status" style={{padding:12,borderRadius:10,background:"#e9f8ef",color:"#17643a"}}>{status}</div>}
     {error&&<div role="alert" style={{padding:12,borderRadius:10,background:"#fff0ec",color:"#a42b1b"}}>{error}</div>}
   </section>
   <section className="adm-card" style={{display:"grid",gap:12,minWidth:0}}>
     <h3 className="adm-card-title">Clientes registrados</h3>
     <div className="adm-search-bar"><Search size={17}/><input aria-label="Buscar cliente" placeholder="Nombre, correo o WhatsApp" value={query} onChange={ev=>{setQuery(ev.target.value);setPage(1);setVisible(null);}}/><button type="button" className="adm-btn-sm" aria-label="Actualizar clientes" onClick={()=>{setVisible(null);refresh()}}><RefreshCw size={16}/></button></div>
     {listError?<div role="alert">{listError} <button type="button" className="adm-btn-sm" onClick={refresh}>Reintentar</button></div>:loading?<p role="status">Cargando clientes…</p>:data.clients.length===0?<p className="adm-muted">No hay clientes para mostrar.</p>:data.clients.map(c=><article key={c._id} style={{border:"1px solid var(--adm-border)",borderRadius:14,padding:14,display:"grid",gap:8,overflowWrap:"anywhere",minWidth:0}}>
       <div style={{display:"flex",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}><strong>{c.name}</strong><span className={"adm-status "+(c.blocked?"blocked":c.pendingPassword?"pending":"active")}>{c.blocked?"Bloqueado":c.pendingPassword?"Clave temporal":"Contraseña personal"}</span></div>
       <span>{c.email}</span>
       {c.whatsapp&&<span className="adm-muted">WhatsApp: {c.whatsapp}</span>}
       {c.contactAddress&&<span className="adm-muted">Dirección: {c.contactAddress}</span>}
       {c.businessId?<a href={"/negocio/"+c.businessId}>Ver negocio</a>:<span className="adm-muted">{c.role==="seller"?"Perfil de negocio habilitado":"Todavía sin negocio"}</span>}
       {visible?.id===c._id&&c.pendingPassword&&<div style={{padding:10,borderRadius:8,background:"var(--adm-border)",display:"grid",gap:8}}><strong>{visible.password}</strong><button type="button" className="adm-btn-sm" style={actionStyle} onClick={()=>copy("Correo: "+c.email+"\nContraseña temporal: "+visible.password)}><Copy size={15}/> Copiar acceso</button></div>}
       {c.pendingPassword&&<button type="button" className="adm-btn-sm orange" style={actionStyle} disabled={!!busy} onClick={()=>reveal(c)}>{visible?.id===c._id?<EyeOff size={16}/>:<Eye size={16}/>} {visible?.id===c._id?"Ocultar clave":"Ver contraseña temporal"}</button>}
       {!c.pendingPassword&&<span className="adm-muted">La clave personal del titular no es accesible.</span>}
       {!c.blocked&&c.role==="user"&&<button type="button" className="adm-btn-sm green" style={actionStyle} disabled={!!busy} onClick={()=>seller(c)}><Store size={16}/> Habilitar perfil de negocio</button>}
       <button type="button" className="adm-btn-sm adm-remove-action red" disabled={!!busy||c.role==="admin"} onClick={()=>remove(c)}><Trash2 size={16}/> Eliminar cliente y cuenta</button>
     </article>)}
     <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}><button className="adm-btn-sm" disabled={page<=1||loading} onClick={()=>{setVisible(null);setPage(v=>v-1)}}>Anterior</button><span>Página {page} de {data.pages}</span><button className="adm-btn-sm" disabled={page>=data.pages||loading} onClick={()=>{setVisible(null);setPage(v=>v+1)}}>Siguiente</button></div>
   </section>
 </>;
}
