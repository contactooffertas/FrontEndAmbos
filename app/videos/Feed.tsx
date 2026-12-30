"use client";
import {OfficialBadge,OfficialBusinessLink} from "../componentes/OfficialIdentity";
import MarketImage from "../componentes/MarketImage";
import {useVideoView} from "./useVideoView";
import StoreAction, {StoreLink} from "../componentes/StoreAction";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import Link from "next/link";
import {useSearchParams,useRouter} from "next/navigation";
import {Maximize,Minimize,Bookmark,Heart,Volume2,VolumeX,Flag,Share2,Search,Store,Clapperboard,EyeOff,ChevronDown,ChevronUp,ArrowRight} from "lucide-react";
import {useAuth} from "../context/authContext";
import {api,call,Clip,List,message,share,token} from "./api";
import css from "./videos.module.css";

function newMix(){
  return "&mix="+Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,"0")).join("");
}
function LoadingBag(){
  return <span className={css.bag}><img alt="Rosario Market" src="/assets/navbarbolsa.png" width={68} height={68}/></span>
}

function Player({c,active,warm,muted,silence,toggle,act}:{c:Clip;warm:boolean;silence:()=>void;active:boolean;muted:boolean;toggle:()=>void;act:(s:string)=>void}){
  const ref=useRef<HTMLVideoElement>(null);
  useVideoView(ref,c.id,active&&!c.own);
  const [state,setState]=useState<"loading"|"playing"|"paused"|"blocked"|"failed">("loading");
  const [attempt,retry]=useState(0);
  const manual=useRef(false);
  const resume=useRef(()=>{});
  useLayoutEffect(()=>{
    const v=ref.current;
    manual.current=false;
    setState("loading");
    if(!active||!v)return;
    let live=true,seq=0,reloads=0,last=Date.now(),position=-1,blocked=false;
    const allowed=()=>live&&!document.hidden&&!manual.current&&!blocked;
    const play=async()=>{
      if(!allowed())return;
      const ticket=++seq;
      try{await v.play()}
      catch(e){
        if(!allowed()||ticket!==seq)return;
        if((e as Error).name==="NotAllowedError"){
          if(!v.muted){v.muted=true;silence();void play();return}
          blocked=true;setState("blocked");
        }
      }
    };
    const recover=()=>{
      if(!allowed())return;
      last=Date.now();
      if(reloads++>=2){blocked=true;seq++;v.pause();setState("failed");return}
      setState("loading");v.load();void play();
    };
    const visibility=()=>{
      if(document.hidden){seq++;v.pause()}
      else{last=Date.now();void play()}
    };
    resume.current=()=>{manual.current=false;blocked=false;last=Date.now();setState("loading");void play()};
    const tick=window.setInterval(()=>{
      if(!allowed())return;
      if(v.error){recover();return}
      if(v.currentTime!==position){position=v.currentTime;last=Date.now()}
      else if(Date.now()-last>10000)recover();
      else if(v.paused||v.ended)void play();
    },1000);
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pageshow",visibility);
    void play();
    return ()=>{live=false;clearInterval(tick);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pageshow",visibility);v.pause()};
  },[active,c.id,attempt]);
  const waiting=!active||state==="loading";
  return <article className={css.slide} aria-label={c.title}>
    {(active||warm)&&<video ref={ref} className={css.movie} src={api+"/"+c.id+"/media"} playsInline loop muted={muted||!active}
      preload={active?"auto":"metadata"} disablePictureInPicture
      style={{visibility:waiting||state==="failed"?"hidden":"visible"}}
      onWaiting={()=>{if(active&&!manual.current)setState(s=>s==="playing"?"loading":s)}}
      onPlaying={()=>{if(active&&!manual.current)setState("playing")}} />}
    <button type="button" className={css.play} tabIndex={active?0:-1} aria-label={waiting?"Cargando video":state==="playing"?"Pausar":"Reproducir"} onClick={()=>{
      const v=ref.current;if(!active||!v)return;
      if(state==="failed"){v.load();retry(n=>n+1)}
      else if(state==="playing"){manual.current=true;v.pause();setState("paused")}
      else resume.current();
    }}>
      {waiting?<LoadingBag/>:state==="failed"?<span className={css.prompt}>Reintentar video</span>:state!=="playing"?<span className={css.prompt}>Tocá para reproducir</span>:null}
    </button>
    <div className={css.stamp}><Clapperboard size={18}/> Rosario Market <OfficialBadge businessId={c.shop.id}/></div>
    <button className={css.sound} aria-label={muted?"Activar sonido":"Silenciar"} onClick={toggle}>{muted?<VolumeX/>:<Volume2/>}</button>
    <div className={css.rail}>
      <button aria-pressed={c.liked} aria-label="Me gusta" onClick={()=>act("likes")}><Heart fill={c.liked?"#ff7624":"none"}/>{c.likes}</button>
      <button aria-pressed={c.saved} aria-label="Guardar en favoritos" onClick={()=>act("saved")}><Bookmark fill={c.saved?"#ff7624":"none"}/>{c.saved?"Guardado":"Guardar"}</button>
      <button onClick={()=>act("share")}><Share2/>Compartir</button>
      {!c.own&&<><button onClick={()=>act("report")}><Flag/>Denunciar</button>
      <button onClick={()=>act("hide")}><EyeOff/>Ocultar</button></>}
    </div>
    <div className={css.caption}>
      <Link href={"/negocio/"+c.shop.id}>{c.shop.logo?<MarketImage src={c.shop.logo} alt=""/>:<Store/>}<span>{c.shop.name}</span><OfficialBadge businessId={c.shop.id}/></Link>
      <p>{c.title}</p>
      <StoreLink href={"/negocio/"+c.shop.id} videoId={c.id} className={css.visit}><StoreAction/></StoreLink><OfficialBusinessLink businessId={c.shop.id}/>
    </div>
  </article>
}

export function Feed(){
  const {user}=useAuth(),router=useRouter(),params=useSearchParams();
  const id=params.get("v")||"";
  const [q,setQ]=useState(""),[term,setTerm]=useState(""),[saved,setSaved]=useState(false);
  const [items,setItems]=useState<Clip[]>([]),[next,setNext]=useState(""),[index,setIndex]=useState(0);
  const [muted,setMuted]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [reload,setReload]=useState(0),[hidden,setHidden]=useState<{_id:string;name:string}[]>([]);
  const list=useRef<HTMLDivElement>(null),lock=useRef(false);
  const mix=useRef("");
  const [base,setBase]=useState(0),[retry,setRetry]=useState(false);
  const previousBase=useRef(0);
  useLayoutEffect(()=>{
    const el=list.current;
    if(el&&base>previousBase.current)el.scrollTop=index*el.clientHeight;
    previousBase.current=base;
  },[base,index]);
  const mixed=!id&&!saved&&!term;
  const query="?scope="+(saved?"saved":"feed")+"&q="+encodeURIComponent(term)+(id&&/^[a-f0-9]{24}$/.test(id)?"&id="+id:"");
  useEffect(()=>{
    const ctrl=new AbortController();
    setBase(0);setRetry(false);setBusy(true);setError("");setItems([]);setNext("");setIndex(0);
    mix.current=mixed?newMix():"";
    call(query+mix.current,"GET",undefined,ctrl.signal).then((r:List)=>{if(!ctrl.signal.aborted){setItems(r.items);setNext(r.next||"")}})
      .catch(e=>{if(!ctrl.signal.aborted)setError(message(e))}).finally(()=>{if(!ctrl.signal.aborted)setBusy(false)});
    if(user)call("/hidden","GET",undefined,ctrl.signal).then(h=>{if(!ctrl.signal.aborted)setHidden(h)}).catch(()=>{});else setHidden([]);
    return ()=>ctrl.abort();
  },[query,user?.id,reload,mixed]);
  useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(""),3500);return ()=>clearTimeout(t)},[notice]);
  useEffect(()=>{
    if(!retry)return;
    const t=setTimeout(()=>setRetry(false),6000);
    return ()=>clearTimeout(t);
  },[retry]);
  const nearEnd=items.length>0&&index>=items.length-3;
  const continuous=!saved&&!term;
  const lastId=items.at(-1)?.id;
  useEffect(()=>{
    if(busy||retry||!nearEnd||(!next&&!continuous))return;
    const ctrl=new AbortController();
    const timeout=setTimeout(()=>{ctrl.abort();setRetry(true)},15000);
    const round=!next;
    const seed=round?newMix():mix.current;
    const path=(continuous?"?scope=feed":query)+seed+(next?"&before="+encodeURIComponent(next):"");
    call(path,"GET",undefined,ctrl.signal).then((r:List)=>{
      if(ctrl.signal.aborted)return;
      const page=r.items.slice();
      if(round&&page.length>1&&page[0].id===lastId)page.push(page.shift()!);
      if(!page.length&&(!r.next||r.next===next)){setRetry(true);return}
      mix.current=seed;
      setItems(old=>[...old,...page]);
      setNext(r.next||"");
    }).catch(()=>{if(!ctrl.signal.aborted)setRetry(true)}).finally(()=>clearTimeout(timeout));
    return ()=>{clearTimeout(timeout);ctrl.abort()};
  },[busy,retry,nearEnd,next,continuous,query,lastId,items.length,reload,user?.id]);
  // Mantener una ventana acotada sin reiniciar el reproductor activo.
  useLayoutEffect(()=>{
    if(!continuous||items.length<=48||index<24)return;
    setBase(b=>b+16);setItems(old=>old.slice(16));setIndex(i=>i-16);
  },[continuous,index,items.length]);
  const login=()=>router.push("/login?redirect="+encodeURIComponent(location.pathname+location.search));
  function go(i:number){const el=list.current;if(el)el.scrollTo({top:i*el.clientHeight,behavior:"smooth"})}
  function reset(){setReload(n=>n+1);if(id)router.replace("/videos");setTerm("");setQ("");setSaved(false)}
  async function action(c:Clip,type:string){
    if(lock.current)return;
    lock.current=true;
    try{
      if(type==="share"){setNotice(await share(c));return}
      if(!token()){login();return}
      if(type==="likes"||type==="saved"){
        const updated:Clip=await call("/"+c.id+"/reaction","PUT",{field:type,value:type==="likes"?!c.liked:!c.saved});
        setItems(old=>old.map(v=>v.id===updated.id?updated:v).filter(v=>!saved||v.saved));
        if(saved&&!updated.saved)setIndex(Math.max(0,Math.min(index,items.length-2)));
        return;
      }
      const Swal=(await import("sweetalert2")).default;
      if(type==="report"){
        const {value}=await Swal.fire({title:"Denunciar video",text:"Se ocultará mientras lo revisa el equipo de Rosario Market.",input:"select",inputPlaceholder:"Elegí un motivo",inputOptions:Object.fromEntries(["Engaño o fraude","Violencia o acoso","Contenido sexual","Derechos de autor","Spam","Otro"].map(v=>[v,v])),showCancelButton:true,cancelButtonText:"Cancelar",confirmButtonText:"Denunciar",confirmButtonColor:"#ba4012"});
        if(!value)return;
        await call("/"+c.id+"/report","POST",{reason:value});setNotice("Video retirado para revisión");
      }else{
        if(!(await Swal.fire({title:"¿Ocultar esta tienda?",text:"Dejarás de ver sus videos. Podés volver a mostrarlos desde Tiendas ocultas.",showCancelButton:true,cancelButtonText:"Cancelar",confirmButtonText:"Ocultar"})).isConfirmed)return;
        await call("/hidden/"+c.shop.id,"PUT",{hide:true});setNotice("Tienda oculta");
      }
      setReload(n=>n+1);
    }catch(e){setNotice(message(e))}finally{lock.current=false}
  }
  const [wide,setWide]=useState(false);
  const stage=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const close=()=>{if(!document.fullscreenElement)setWide(false)};
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape")setWide(false)};
    document.addEventListener("fullscreenchange",close);document.addEventListener("keydown",key);
    return ()=>{document.removeEventListener("fullscreenchange",close);document.removeEventListener("keydown",key)}
  },[]);
  useEffect(()=>{if(!wide||!items.length)return;const old=document.body.style.overflow;document.body.style.overflow="hidden";return ()=>{document.body.style.overflow=old}},[wide,items.length]);
  useEffect(()=>{const el=list.current;if(el){let height=el.clientHeight;const observer=new ResizeObserver(()=>{if(height!==el.clientHeight){height=el.clientHeight;el.scrollTop=index*height}});observer.observe(el);return ()=>observer.disconnect()}},[wide,index,items.length]);
  return <div className={css.feed}>
    <div className={css.tools}>
      <h1><Clapperboard/> Videos</h1>
      <form onSubmit={e=>{e.preventDefault();if(id)router.replace("/videos");setTerm(q.trim());setReload(n=>n+1)}}>
        <input type="search" maxLength={60} value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar video o tienda" aria-label="Buscar video o tienda"/>
        <button aria-label="Buscar"><Search size={20}/></button>
      </form>
      <div className={css.tabs}>
        <button aria-pressed={!saved&&!id} onClick={reset} title="Mezclar videos">Explorar</button>
        <button aria-pressed={saved} onClick={()=>{if(!token()){login();return}reset();setSaved(true)}}><Bookmark size={16}/> Favoritos</button>
        {(user?.role==="seller"||user?.adminCommerce)&&<Link href="/videos/gestion">Mis videos</Link>}
      </div>
      {hidden.length>0&&<details><summary>Tiendas ocultas ({hidden.length})</summary>{hidden.map(h=><button key={h._id} onClick={async()=>{try{await call("/hidden/"+h._id,"PUT",{hide:false});setReload(n=>n+1)}catch(e){setNotice(message(e))}}}>Mostrar {h.name}</button>)}</details>}
      {term&&<button onClick={reset}>Quitar filtro · {term} ×</button>}
    </div>
    {notice&&<div role="status" className={css.notice}>{notice}</div>}
    {items.length?<div ref={stage} className={css.stage+" "+(wide?css.wide:"")}>
      <button className={css.expand} aria-label={wide?"Salir de pantalla completa":"Pantalla completa"} onClick={()=>{
        if(wide){setWide(false);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{})}
        else{setWide(true);void stage.current?.requestFullscreen?.().catch(()=>{})}
      }}>{wide?<Minimize/>:<Maximize/>}</button>
      <div ref={list} className={css.list} tabIndex={0} aria-label="Videos, deslizá verticalmente" onScroll={e=>{const el=e.currentTarget;setIndex(Math.max(0,Math.min(items.length-1,Math.round(el.scrollTop/Math.max(1,el.clientHeight)))))}}>
        {items.map((c,i)=><Player c={c} key={(base+i)+"-"+c.id} active={index===i} warm={i===index+1} silence={()=>setMuted(true)} muted={muted} toggle={()=>setMuted(v=>!v)} act={a=>void action(c,a)}/>)}
      </div>
      {retry&&nearEnd&&<button onClick={()=>setRetry(false)} style={{position:"absolute",top:"20%",left:"12%",zIndex:7,padding:"10px 16px",background:"#ff7814",borderRadius:24,color:"#102941"}}>Reintentar carga</button>}
      {items.length>1&&<div className={css.arrows}><button aria-label="Anterior" disabled={!index} onClick={()=>go(index-1)}><ChevronUp/></button><button aria-label="Siguiente" disabled={index===items.length-1} onClick={()=>go(index+1)}><ChevronDown/></button></div>}
    </div>:<div className={css.empty}><LoadingBag/><h2>{busy?"Cargando videos…":error|| (id?"Este video no está disponible":term?"Sin resultados":saved?"Todavía no guardaste videos":"Próximamente, videos de las tiendas")}</h2>
      {!busy&&(error?<button onClick={()=>setReload(n=>n+1)}>Reintentar</button>:id||term||saved?<button onClick={reset}>Explorar videos</button>:<><p>Descubrí productos de Rosario en videos de hasta 90 segundos.</p><Link href={(user?.role==="seller"||user?.adminCommerce)?"/videos/gestion":"/"}>{(user?.role==="seller"||user?.adminCommerce)?(user?.adminCommerce?"Publicar video":"Publicar con Plus"):"Explorar el catálogo"}</Link></>)}</div>}
  </div>
}

