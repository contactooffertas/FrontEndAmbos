"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useVideoView} from "./useVideoView";
import {Eye,Trophy,Clapperboard,Pause,Play,Plus,Share2,Heart,Trash2,Upload} from "lucide-react";
import {useAuth} from "../context/authContext";
import {api,call,Clip,List,message,share,token} from "./api";
import css from "./videos.module.css";
import {prepare} from "./prepare";
import {PART_BYTES,shouldRetryUpload} from "./uploadFormat";

function ReviewPlayer({id}:{id:string}){
  const [src,setSrc]=useState(""),[error,setError]=useState(false);
  useEffect(()=>{
    let url="";
    const ctrl=new AbortController();
    fetch(api+"/"+id+"/media",{headers:{Authorization:"Bearer "+token()},cache:"no-store",signal:ctrl.signal}).then(async res=>{
      if(!res.ok)throw Error();
      const blob=await res.blob();
      if(!ctrl.signal.aborted){url=URL.createObjectURL(blob);setSrc(url)}
    }).catch(()=>{if(!ctrl.signal.aborted)setError(true)});
    return ()=>{ctrl.abort();if(url)URL.revokeObjectURL(url)};
  },[id]);
  return src?<video controls playsInline src={src}/>:<p>{error?"Vista previa no disponible":"Cargando…"}</p>;
}
function UploadForm({done}:{done:()=>void}){
  const [title,setTitle]=useState(""),[terms,setTerms]=useState(false),[source,setSource]=useState<File|null>(null),[clip,setClip]=useState<File|null>(null),[url,setUrl]=useState("");
  const [busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[error,setError]=useState(""),[previewError,setPreviewError]=useState(false);
  const ctrl=useRef<AbortController|null>(null),fileRef=useRef<HTMLInputElement>(null);
  const batchRef=useRef<{id:string;title:string}|null>(null),mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;ctrl.current?.abort()}},[]);
  useEffect(()=>{setPreviewError(false);if(!clip){setUrl("");return}const src=URL.createObjectURL(clip);setUrl(src);return ()=>URL.revokeObjectURL(src)},[clip]);
  async function choose(file:File){
    if(ctrl.current)return;
    const control=new AbortController();ctrl.current=control;
    setSource(file);setClip(null);setError("");setBusy(true);setProgress(0);batchRef.current=null;
    try{
      const result=await prepare(file,n=>{if(mounted.current)setProgress(n)},control.signal);
      if(mounted.current&&!control.signal.aborted)setClip(result);
    }catch(e){if(mounted.current)setError(control.signal.aborted?"Preparación detenida. Podés retomarla sin elegir el archivo otra vez.":message(e)||"No se pudo preparar el archivo. Podés intentarlo de nuevo.")}
    finally{ctrl.current=null;if(mounted.current){setBusy(false);if(fileRef.current)fileRef.current.value=""}}
  }
  async function publish(){
    if(!clip||!terms||busy||ctrl.current)return;
    const control=new AbortController();ctrl.current=control;
    setBusy(true);setError("");setProgress(0);
    try{
      if(!batchRef.current||batchRef.current.title!==title)batchRef.current={id:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join(""),title};
      const batch=batchRef.current.id,count=Math.ceil(clip.size/PART_BYTES);
      let result;
      for(let i=0;i<count;i++){
        if(control.signal.aborted)throw new DOMException("","AbortError");
        if(mounted.current)setProgress(Math.round(i/count*100));
        const body=new FormData();
        body.append("batch",batch);body.append("part",String(i));body.append("count",String(count));body.append("title",title);body.append("terms","v1");body.append("clip",clip.slice(i*PART_BYTES,(i+1)*PART_BYTES,clip.type),clip.name);
        for(let attempt=0;;attempt++){
          try{result=await call("","POST",body,control.signal);break}
          catch(e){if(control.signal.aborted||attempt>=2||!shouldRetryUpload(e))throw e;await new Promise(r=>setTimeout(r,1000*(attempt+1)))}
        }
        if(result?.id)break; // A prior attempt already finished on the server.
      }
      if(!result?.id)throw Error("La carga no se confirmó. Volvé a intentar.");
      if(mounted.current){setProgress(100);setClip(null);setSource(null);setTitle("");setTerms(false);batchRef.current=null;done()}
    }catch(e){if(mounted.current&&!control.signal.aborted)setError((message(e)||"No se pudo completar la subida.")+" Tu video sigue seleccionado; podés volver a publicar.")}
    finally{ctrl.current=null;if(mounted.current)setBusy(false)}
  }
  return <div className={css.form}>
    <div><h3>Nuevo video</h3><p>Publicá videos de hasta 90 segundos en vertical. Los archivos compatibles se preparan sin conversión en el celular; si son más pesados, se comprimen antes de subirlos.</p>
    <label>Título del producto<input value={title} disabled={busy} maxLength={100} onChange={e=>setTitle(e.target.value)} placeholder="Ej. Jarro de acero térmico"/></label>
    <label className={css.pick}><Upload size={19}/>{source?"Elegir otro video":"Elegir video del dispositivo"}<input ref={fileRef} type="file" accept="video/*" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void choose(file)}}/></label>
    {source&&<p role="status" style={{overflowWrap:"anywhere"}}><strong>{clip?"Listo para publicar":"Video seleccionado"}</strong> · {source.name} · {(source.size/1000000).toLocaleString("es-AR",{maximumFractionDigits:1})} MB</p>}
    {busy&&<div role="status"><progress max={100} value={progress}/> {clip?(progress>=80?"Procesando publicación…":"Subiendo video…")+" "+progress+"%":"Preparando "+progress+"%"} {!clip&&<button type="button" onClick={()=>ctrl.current?.abort()}>Detener preparación</button>}</div>}
    {source&&!clip&&!busy&&<button type="button" onClick={()=>choose(source)}>Preparar de nuevo</button>}
    <p>Publicá solo productos del negocio con imágenes y audio autorizados. Se prohíben fraude, acoso, violencia, contenido sexual, spam y exposición de datos personales. Las denuncias ocultan el video hasta su revisión.</p>
    <label className={css.check}><input type="checkbox" checked={terms} disabled={busy} onChange={e=>setTerms(e.target.checked)}/>Acepto estas normas y confirmo que tengo los derechos del contenido.</label>
    {error&&<p role="alert" style={{color:"#8f3809",background:"#fff3e7",padding:12,borderRadius:10}}>{error}</p>}
    <button className={css.primary} disabled={!terms||!clip||title.trim().length<3||busy} onClick={publish}><Plus size={17}/>{busy&&clip?"Publicando… "+progress+"%":error&&clip?"Volver a publicar":"Publicar video"}</button></div>
    {url&&!previewError&&<video controls playsInline src={url} onError={()=>setPreviewError(true)} aria-label="Vista previa antes de publicar"/>}
    {previewError&&<p>La vista previa no está disponible en este dispositivo. Podés publicar igualmente; el servidor prepara el formato final.</p>}
  </div>
}

const count=(n=0)=>n.toLocaleString("es-AR");
function PublicPlayer({clip,track}:{clip:Clip;track:boolean}){
  const ref=useRef<HTMLVideoElement>(null);
  useVideoView(ref,clip.id,track&&!clip.own);
  return <video ref={ref} src={api+"/"+clip.id+"/media"} controls playsInline preload="none"/>;
}

export function VideoManager({admin=false,favorites=false}:{admin?:boolean;favorites?:boolean}){
  const {user,loading}=useAuth();
  const [data,setData]=useState<List|null>(null),[busy,setBusy]=useState(false),[note,setNote]=useState(""),[error,setError]=useState(""),[reload,setReload]=useState(0),[preview,setPreview]=useState("");
  const mine=!admin&&!favorites;
  const [popular,setPopular]=useState(true);
  const query="?scope="+(admin?"review":favorites?"saved":popular?"mine&sort=views":"mine");
  const order=(value:boolean)=>{if(value!==popular){setData(null);setPopular(value);setPreview("")}};
  useEffect(()=>{
    if(!user)return;
    const controller=new AbortController();
    setError("");
    call(query,"GET",undefined,controller.signal).then(d=>{if(!controller.signal.aborted)setData(d)}).catch(e=>{if(!controller.signal.aborted)setError(message(e))});
    return ()=>controller.abort();
  },[query,reload,user?.id]);
  function refresh(){setReload(x=>x+1)}
  async function action(c:Clip,kind:string){
    if(busy)return;
    setBusy(true);setError("");setNote("");
    try{
      const path="/"+c.id;
      if(kind==="share"){setNote(await share(c));return}
      if(kind==="unsave"){await call(path+"/reaction","PUT",{field:"saved",value:false});refresh();return}
      const Swal=(await import("sweetalert2")).default;
      if(kind==="pause"||kind==="resume"){
        const paused=kind==="pause";
        const confirmation=await Swal.fire({
          title:paused?"¿Pausar este video?":"¿Reactivar este video?",
          text:paused?"Se ocultará del público y de los favoritos. Conservás el video, las reproducciones, los me gusta y los guardados.":"El video volverá a estar disponible para el público y en los favoritos.",
          showCancelButton:true,cancelButtonText:"Cancelar",confirmButtonText:paused?"Pausar":"Reactivar",
          confirmButtonColor:"#133952",reverseButtons:true
        });
        if(!confirmation.isConfirmed)return;
        const result=await call(path+"/pause","PATCH",{paused});
        setData(prev=>prev&&({...prev,items:prev.items.map((item):Clip=>item.id!==c.id?item:
          {...item,status:result.paused?"paused":"live",available:!result.paused})}));
        setPreview("");
        setNote(result.paused?"Video en pausa. Solo vos podés verlo.":"Video reactivado.");
        return;
      }
      if(kind==="edit"){
        const result=await Swal.fire({title:"Editar título",input:"text",inputValue:c.title,inputAttributes:{maxlength:"100"},showCancelButton:true,cancelButtonText:"Cancelar",confirmButtonText:"Guardar"});
        if(!result.isConfirmed)return;
        await call(path,"PATCH",{title:result.value});
      }else{
        const title=kind==="delete"?"¿Eliminar definitivamente este video?":kind==="restore"?"¿Aprobar este video?":"¿Bloquear el negocio completo?";
        const result=await Swal.fire({title,text:kind==="block"?"Se bloqueará la tienda en Rosario Market y se ocultarán todos sus videos.":c.title,showCancelButton:true,cancelButtonText:"Cancelar",confirmButtonText:"Confirmar",confirmButtonColor:"#bd440d"});
        if(!result.isConfirmed)return;
        if(admin)await call(path+"/moderate","POST",{action:kind});else await call(path,"DELETE");
      }
      setNote("Cambio guardado");setPreview("");refresh();
    }catch(e){setError(message(e));refresh()}finally{setBusy(false)}
  }
  if(loading)return <p>Cargando…</p>;
  if(!user)return <div className={css.manager}><Link href="/login">Iniciá sesión para continuar</Link></div>;
  return <section className={css.manager}>
    <div className={css.head}><h2><Clapperboard/>{admin?"Videos denunciados":favorites?"Videos favoritos":"Mis videos"}</h2>
      <Link href="/videos">Ver videos →</Link><button onClick={refresh}>Actualizar</button></div>
    {admin&&<p>Los videos en revisión están ocultos. Mirá el contenido antes de aprobarlo. Para desbloquear una tienda, usá Negocios.</p>}
    {mine&&data?.adminCommerce&&<p style={{color:"#133952",fontWeight:700}}>Cuenta administradora · Publicación de videos habilitada</p>}
    {!admin&&!favorites&&data&&(data.plus?<UploadForm done={()=>{setNote("Video publicado en Videos");refresh()}}/>:<div className={css.plan}><strong>Rosario Market Plus</strong><p>{data.shop?"Para publicar o editar videos necesitás una suscripción vigente y tu tienda activa.":"Creá tu tienda para publicar con una suscripción Plus."} Ver videos es gratis.</p><Link href="/negocio">Ir a mi negocio →</Link></div>)}
    {mine&&data&&data.items.length>0&&<div className={css.audience}>
      <div className={css.total}><Eye size={27} aria-hidden="true"/><div><span>Reproducciones totales</span>
        <b>{count(data.totalViews)}</b></div><small>{count(data.videoCount)} {data.videoCount===1?"video":"videos"}</small></div>
      <div className={css.orders} role="group" aria-label="Orden de mis videos">
        <button disabled={busy} aria-pressed={popular} onClick={()=>order(true)}><Trophy size={17}/>Más vistos</button>
        <button disabled={busy} aria-pressed={!popular} onClick={()=>order(false)}>Más recientes</button>
      </div>
      <details><summary>¿Cómo se cuentan?</summary>Desde la activación del contador, sumamos una reproducción al ver 3 segundos o el 90 % si el video es muy corto. Contamos una por video cada 30 minutos por cuenta o sesión invitada. Las vistas propias y las vistas previas no suman.</details>
    </div>}
    {note&&<p role="status">{note}</p>}{error&&<p role="alert">{error}</p>}
    {!data&&!error&&<p>Cargando videos…</p>}
    {data&&!data.items.length&&<p>{admin?"No hay videos pendientes de revisión.":favorites?"Todavía no guardaste videos.":"Todavía no publicaste videos."}</p>}
    <div className={css.cards}>{data?.items.map((c,index)=><article key={c.id}>
      {mine&&c.own&&<div className={css.metric}>
        {popular&&!!c.views&&<span className={index<3?css.podium:css.rank}>{index<3&&<Trophy size={14}/>}#{index+1}</span>}
        <span><Eye size={17}/> {count(c.views)} {c.views===1?"reproducción":"reproducciones"}</span>
      </div>}
      {admin&&c.status!=="deleted"?preview===c.id?<ReviewPlayer id={c.id}/>:<button onClick={()=>setPreview(c.id)}>Revisar video</button>:c.available?<PublicPlayer clip={c} track={favorites}/>:null}
      <h3>{c.title}</h3><p>{c.shop.name} · {c.duration} s · <Heart size={14}/> {c.likes}</p>
      {c.status==="paused"&&c.own&&!admin&&!favorites&&<>
        <strong className={css.paused}><Pause size={15}/>En pausa · Solo vos</strong>
        {preview===c.id&&<ReviewPlayer id={c.id}/>}
        {!data?.plus&&<p>Para reactivar necesitás una tienda activa y Plus vigente.</p>}
      </>}
      {!c.available&&c.status!=="paused"&&<strong>{c.status==="deleted"?"Pendiente de eliminar archivo":c.status==="review"?"Oculto · En revisión":"Tienda no disponible"}</strong>}
      {admin&&<p>Motivo · {c.reason||"Eliminación pendiente"} {c.reportedAt&&new Date(c.reportedAt).toLocaleString("es-AR")}</p>}
      <div className={css.actions}>
        {!admin&&!favorites&&c.own&&c.status==="live"&&<button type="button" className={css.pauseAction} disabled={busy} onClick={()=>action(c,"pause")}><Pause size={17}/>Pausar video</button>}
        {!admin&&!favorites&&c.own&&c.status==="paused"&&<>
          <button type="button" className={css.resumeAction} disabled={busy||!data?.plus} onClick={()=>action(c,"resume")}><Play size={17}/>Reactivar video</button>
          <button type="button" onClick={()=>setPreview(preview===c.id?"":c.id)}>{preview===c.id?"Cerrar vista previa":"Vista previa"}</button>
        </>}
        {c.available&&<><Link href={"/videos?v="+c.id}>Abrir</Link><button onClick={()=>action(c,"share")}><Share2 size={15}/> Compartir</button></>}
        {favorites?<button onClick={()=>action(c,"unsave")}>Quitar de favoritos</button>:<>
          {admin&&c.status==="review"&&<><button disabled={busy||c.blocked} onClick={()=>action(c,"restore")}>Aprobar</button><button disabled={busy||c.blocked} onClick={()=>action(c,"block")}>{c.blocked?"Negocio bloqueado":"Bloquear negocio"}</button></>}
          {data?.plus&&c.available&&<button onClick={()=>action(c,"edit")}>Editar título</button>}
          <button disabled={busy} className={css.danger} onClick={()=>action(c,"delete")}><Trash2 size={15}/>Eliminar</button>
        </>}
      </div>
    </article>)}</div>
    {data?.next&&<button disabled={busy} onClick={async()=>{setBusy(true);try{const page=await call(query+"&before="+data.next);setData({...data,items:data.items.concat((page.items as Clip[]).filter(c=>!data.items.some(item=>item.id===c.id))),next:page.next})}catch(e){setError(message(e))}finally{setBusy(false)}}}>Ver más</button>}
  </section>
}


