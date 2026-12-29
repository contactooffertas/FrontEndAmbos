"use client";
import { marketConfirm } from "../lib/marketConfirm";
import { Trash2 } from "lucide-react";
import { Related } from "./Related";
import { Suspense,useEffect,useState,type FormEvent } from "react";
import { useSearchParams,useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../context/authContext";
import MainLayout from "../componentes/MainLayout";
import { wanted } from "./api";
import { Photo } from "./Photo";
import { preparePhoto } from "./preparePhoto";
import s from "./wanted.module.css";

type Option={aliases?:string[];key:string;label:string};
type Summary={shareKey?:string;photo?:string|null;_id:string;title:string;label:string;description:string;mine:boolean;budget:number|null;km:number;expires:string;open:boolean;closed:boolean;unread:boolean;count:number;replies:number;updated:string};
type Thread={id:string;name:string;messages:{text:string;price:number|null;mine:boolean;at:string}[]};
type Detail=Summary & {threads:Thread[]};
type List={items:Summary[];more:boolean};
const money=(v:number)=>"$"+v.toLocaleString("es-AR");
const date=(v:string)=>new Date(v).toLocaleString("es-AR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"America/Argentina/Cordoba"});
const status=(a:Summary)=>a.closed?"Cerrado":a.open?"Hasta el "+date(a.expires):"Vencido";
const fail=(e:unknown)=>e instanceof Error?e.message:"No pudimos conectar.";
function locate(){
  return new Promise<{lat:number;lng:number}>((resolve,reject)=>{
    const denied=()=>reject(new Error("No pudimos ubicarte. Habilitá la ubicación o elegí sin límite de distancia."));
    if(!navigator.geolocation)return denied();
    navigator.geolocation.getCurrentPosition(({coords})=>resolve({lat:coords.latitude,lng:coords.longitude}),denied,{timeout:10000,maximumAge:60000});
  });
}
const plain=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function Recipient({options,title}:{options:Option[];title:string}){
  const [filter,setFilter]=useState("");
  const [chosen,choose]=useState("");
  const query=plain(filter);
  const matches=options.filter(o=>[o.label,...o.aliases||[]].some(a=>plain(a).includes(query)));
  const suggestions=query?matches:options.filter(o=>o.aliases?.some(a=>(" "+plain(title)+" ").includes(" "+plain(a)+" ")));
  const value=chosen||(suggestions.length===1?suggestions[0].key:"");
  return <>
    <label>Buscar rubro u oficio<input type="search" placeholder="¿Qué estás buscando?" value={filter} onChange={e=>{setFilter(e.target.value);choose("")}}/></label>
    <label>Quién recibe el aviso<select name="key" required value={value} onChange={e=>choose(e.target.value)}>
      <option value="" disabled>{matches.length?"Elegí un rubro u oficio":"Sin coincidencias"}</option>
      {matches.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}
    </select></label>
    {value.startsWith("s:")&&<small>Revisá el oficio antes de enviar. Si no hay profesionales disponibles, podrás compartir el aviso por WhatsApp.</small>}
  </>;
}

function ShareLink({token}:{token:string}){
  const url="https://www.rosariomarket.com.ar/busquedas?aviso="+token;
  const [message,setMessage]=useState("");
  return <>
    <a className={s.primary} target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+encodeURIComponent("Mirá mi aviso en Rosario Market "+url)}>Compartir por WhatsApp</a>
    <button type="button" onClick={async()=>{
      try{await navigator.clipboard.writeText(url);setMessage("Enlace copiado")}
      catch{setMessage("Seleccioná el enlace para copiarlo manualmente.")}
    }}>Copiar enlace</button>
    {message&&<><small role="status">{message}</small><input aria-label="Enlace del aviso" readOnly value={url} onFocus={e=>e.target.select()}/></>}
  </>;
}
function Shared({token}:{token:string}){
  const [item,setItem]=useState<Pick<Summary,"title"|"label"|"expires">>();
  const [error,setError]=useState("");
  useEffect(()=>{
    const ctrl=new AbortController();
    async function read(){
      try{
        if(!/^[a-f0-9]{48}$/.test(token))throw Error("Enlace inválido.");
        const res=await fetch("https://new-backend-lovat.vercel.app/api/wanted/shared/"+token,{cache:"no-store",signal:ctrl.signal,referrerPolicy:"no-referrer"});
        if(!res.ok)throw Error(res.status===404?"El aviso venció, se cerró o se desactivó el enlace.":"No se pudo abrir el aviso.");
        setItem(await res.json());
      }catch(e){if(!ctrl.signal.aborted)setError(fail(e))}
    }
    void read();
    return ()=>ctrl.abort();
  },[token]);
  return <article>{item?<><small>{item.label}</small><h2>{item.title}</h2><p>Vigente hasta el {date(item.expires)}.</p>
    <p>Si recibiste el pedido en Rosario Market, podés responder desde tu bandeja. También podés contestarle a quien te compartió el enlace por WhatsApp.</p></>:<p>{error||"Abriendo aviso…"}</p>}
    <Link href="/busquedas">Ir a Estoy buscando</Link></article>;
}

function Inbox(){
  const params=useSearchParams();
  const router=useRouter();
  const id=params.get("id");
  const [title,setTitle]=useState((params.get("q")||"").slice(0,100));
  const creating=params.has("nuevo");
  const [page,setPage]=useState(0);
  const [list,setList]=useState<List>();
  const [options,setOptions]=useState<Option[]>([]);
  const [detail,setDetail]=useState<Detail>();
  const [photo,setPhoto]=useState<string|null>(null);
  const [preparing,setPreparing]=useState(false);
  const [photoError,setPhotoError]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [offline,setOffline]=useState("");
  const [refresh,reload]=useState(0);
  const current=detail?._id===id?detail:undefined;
  useEffect(()=>{
    let active=true,running=false;
    async function load(){
      if(running || busy)return;
      running=true;
      try{
        if(creating){
          const choices=await wanted<Option[]>("/options");
          if(active)setOptions(choices);
        }else if(id){
          if(!/^[a-f0-9]{24}$/.test(id))throw Error("Aviso inválido.");
          const data=await wanted<Detail>("/"+id);
          if(!active)return;
          setDetail(data);
          if(data.unread && !document.hidden){
            await wanted("/"+id+"/read",{updated:data.updated});
            window.dispatchEvent(new Event("wanted-read"));
          }
        }else{
          const data=await wanted<List>("/?skip="+page*20);
          if(active)setList(data);
        }
        if(active)setOffline("");
      }catch(e){if(active)setOffline(fail(e))}
      finally{running=false}
    }
    void load();
    const update=()=>{if(!document.hidden && !creating)void load()};
    const timer=setInterval(update,id?12000:30000);
    window.addEventListener("focus",update);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener("focus",update)};
  },[id,creating,page,refresh,busy]);
  async function run(action:()=>Promise<void>){
    if(busy)return;
    setBusy(true);setError("");
    try{await action();reload(v=>v+1)}
    catch(e){setError(fail(e))}
    finally{setBusy(false)}
  }
  function deleteButton(item:Summary){
    if(!item.mine || !item.closed)return null;
    return <button type="button" className={s.remove} disabled={busy} aria-label={"Borrar aviso cerrado "+item.title}
      onClick={async()=>{
        if(!await marketConfirm("¿Borrar el aviso?", "«"+item.title+"». El aviso, la foto y todas las conversaciones se eliminarán para vos y los negocios. No se puede deshacer.","Borrar aviso",true))return;
        void run(async()=>{
          await wanted("/"+item._id+"/delete",{confirm:true});
          window.dispatchEvent(new Event("wanted-read"));
          if(id){
            setDetail(undefined);
            router.replace("/busquedas");
          }else{
            setList(prev=>prev&&{...prev,items:prev.items.filter(a=>a._id!==item._id)});
            if(list?.items.length===1 && page>0)setPage(page-1);
          }
        });
      }}><Trash2 size={17} aria-hidden/> Borrar aviso</button>;
  }
  function create(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    form.dataset.nonce ||= crypto.randomUUID();
    if(preparing)return;
    const data=Object.fromEntries(new FormData(form));
    void run(async()=>{
      const km=Number(data.km);
      const result=await wanted<{_id:string}>("/",{...data,photo,nonce:form.dataset.nonce,budget:Number(data.budget)||null,
        km,hours:Number(data.hours),...(km?await locate():{})});
      router.replace("/busquedas?id="+result._id);
    });
  }
  function reply(event:FormEvent<HTMLFormElement>,seller?:string){
    event.preventDefault();
    const form=event.currentTarget;
    form.dataset.nonce ||= crypto.randomUUID();
    const data=new FormData(form);
    void run(async()=>{
      await wanted("/"+id+"/messages",{seller,nonce:form.dataset.nonce,text:data.get("text"),price:Number(data.get("price"))||null});
      delete form.dataset.nonce;
      form.reset();
    });
  }
  function conversation(thread?:Thread){
    return <article key={thread?.id||"new"}>
      <h2>{current?.mine?thread?.name:"Tu propuesta"}</h2>
      {thread?.messages.map((m,i)=><div className={m.mine===current?.mine?s.me:s.them} key={i}>
        <small>{m.mine===current?.mine?"Vos":m.mine?"Cliente":thread.name} · {date(m.at)}</small>
        {m.price && <strong>{money(m.price)}</strong>}<p>{m.text}</p>
      </div>)}
      {current?.open && <form onSubmit={e=>reply(e,thread?.id)}>
        {!current.mine&&<input aria-label="Precio en pesos" type="number" name="price" min="1" max="999999999" placeholder="Precio en pesos (opcional)"/>}
        <textarea required name="text" maxLength={600} aria-label="Mensaje privado" placeholder={thread?"Escribí una respuesta…":"Contá qué ofrecés, disponibilidad y entrega…"} />
        <button disabled={busy}>{thread?"Responder":"Enviar propuesta"}</button>
      </form>}
    </article>;
  }
  return <>
    <div className={s.row}>
      <Link href="/busquedas">Mis avisos y propuestas</Link>
      {!creating && <Link className={s.primary} href="/busquedas?nuevo=1">+ Nuevo aviso</Link>}
    </div>
    {offline&&<p role="alert">{offline} <button onClick={()=>reload(v=>v+1)}>Reintentar</button></p>}
    {error&&<p role="alert">{error}</p>}
    {busy&&<p role="status">Enviando…</p>}
    {creating?<article>
      <h2>Pedí ofertas a tu zona</h2>
      <p>Lo recibirán los negocios del rubro o profesionales del oficio elegido. No incluyas tu teléfono ni tu dirección en el aviso.</p>
      <form onSubmit={create}>
        <label>¿Qué necesitás?<input name="title" value={title} onChange={e=>setTitle(e.target.value)} required minLength={4} maxLength={100} placeholder="¿Qué estás buscando?"/></label>
        <Recipient options={options} title={title}/>
        <div>
          <strong>Foto de referencia (opcional)</strong>
          <Photo src={photo}/>
          <label className={s.file}>{preparing?"Preparando foto…":photo?"Cambiar foto":"Agregar foto"}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy||preparing}
              onChange={async e=>{
                const file=e.currentTarget.files?.[0];
                e.currentTarget.value="";
                if(!file)return;
                setPreparing(true);setPhotoError("");
                try{setPhoto(await preparePhoto(file))}
                catch(err){setPhotoError(fail(err))}
                finally{setPreparing(false)}
              }}/>
          </label>
          {photo&&<button type="button" disabled={busy||preparing} className={s.secondary} onClick={()=>{setPhoto(null);setPhotoError("")}}>Quitar foto</button>}
          <small>JPG, PNG o WebP de hasta 10 MB. Sin foto se muestra la bolsa de Rosario Market.</small>
          {photoError&&<p role="alert">{photoError}</p>}
        </div>
        
        <label>Detalles opcionales<textarea name="description" maxLength={500} placeholder="Cantidad, medidas, color, cuándo lo necesitás…"/></label>
        <label>Presupuesto opcional en pesos<input type="number" name="budget" min="1" max="999999999"/></label>
        <label>Alcance<select name="km"><option value="0">Sin límite de distancia</option>{[1,3,5,10,25].map(k=><option key={k} value={k}>Hasta {k} km de mí</option>)}</select></label>
        <small>Si elegís un radio, usamos tu ubicación solo para filtrar destinatarios. No la mostramos ni la guardamos en el aviso.</small>
        <label>Vigencia<select defaultValue={24} name="hours">{[6,24,48,72].map(h=><option key={h} value={h}>{h} horas</option>)}</select></label>
        <small>Hasta 5 avisos por día. Las conversaciones son privadas y se eliminan unos 30 días después del vencimiento.</small>
        <button disabled={busy||preparing||!options.length}>Enviar aviso</button>
      </form>
    </article>:id?current?<>
      <article>
        <small>{current.label} · {status(current)}</small>
        <h2>{current.title}</h2><Photo src={current.photo}/><p>{current.description}</p>
        {current.budget&&<strong>Presupuesto {money(current.budget)}</strong>}
        {current.mine&&<p>Enviado a {current.count} {current.count===1?"destinatario":"destinatarios"} · {current.threads.length} propuestas</p>}
        {current.mine&&current.open&&<div className={s.share}>
          {current.count===0&&<strong>No había profesionales disponibles en esa zona. Nadie recibió el aviso.</strong>}
          <small>Quien tenga el enlace verá solo el título, el rubro y el vencimiento. Revisá que el título no tenga datos privados.</small>
          {current.shareKey&&<ShareLink key={current.shareKey} token={current.shareKey}/>}
          <button type="button" disabled={busy} className={current.shareKey?s.secondary:undefined}
            onClick={()=>void run(async()=>{await wanted("/"+id+"/share",{enabled:!current.shareKey})})}>
            {current.shareKey?"Desactivar enlace":"Crear enlace para WhatsApp"}
          </button>
        </div>}
        {current.mine&&!current.closed&&<button className={s.secondary} disabled={busy} onClick={async()=>{
          if(await marketConfirm("¿Cerrar el aviso?", "Ya no podrán intercambiar mensajes.","Cerrar aviso",true))void run(async()=>{await wanted("/"+id+"/close",{})});
        }}>Cerrar aviso</button>}
        {deleteButton(current)}
      </article>
      {current.mine&&<Related id={current._id}/>}
      {current.threads.length?current.threads.map(conversation):current.mine?<p>{current.open?"Acá aparecerán las respuestas privadas.":"Sin propuestas."}</p>:current.open?conversation():null}
    </>:!offline&&"Cargando aviso…":list?<>
      {!list.items.length&&<p>Todavía no hay avisos en esta página. Podés publicar lo que necesitás.</p>}
      {list.items.map(a=><div key={a._id} className={s.entry}><Link className={s.card} href={"/busquedas?id="+a._id}>
        <Photo src={a.photo} compact/><div>
        <small>{a.unread&&<b>● Sin leer · </b>}{a.mine?"Mi aviso":"Pedido recibido"} · {a.label}</small>
        <h2>{a.title}</h2>
        <span>{status(a)} · {a.mine?a.replies+" propuestas":a.replies?"Ver conversación":"Ver pedido"} →</span></div>
      </Link>{deleteButton(a)}</div>)}
      <div className={s.row}>{page>0&&<button onClick={()=>setPage(page-1)}>Anterior</button>}{list.more&&<button onClick={()=>setPage(page+1)}>Siguiente</button>}</div>
    </>:!offline&&"Cargando bandeja…"}
  </>;
}
function Content(){
  const {user,loading}=useAuth();
  const params=useSearchParams();
  return <section className={s.box}><h1>Estoy buscando</h1>
    {params.has("aviso")?<Shared key={params.get("aviso")} token={params.get("aviso")||""}/>:loading?<p>Cargando…</p>:user?<Inbox key={params.toString() + user.email}/>:<article><p>Pedí ofertas a comercios cercanos y recibí respuestas privadas.</p><Link href="/login">Iniciar sesión</Link> · <Link href="/register">Crear cuenta gratis</Link></article>}
  </section>;
}
export default function Page(){
  return <MainLayout><Suspense fallback={<p>Cargando…</p>}><Content/></Suspense></MainLayout>;
}
