// app/context/TrackingContext.tsx
"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./authContext";

type TrackFn = (event: string, props?: Record<string, any>) => void;

const API = "https://new-backend-lovat.vercel.app/api";

// Generador de ID sin librerías externas
const genId = (prefix = "") => {
  // Usa la API nativa del navegador, 100% compatible
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}${crypto.randomUUID()}`;
  }
  // Fallback si el navegador es viejo
  return `${prefix}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
};

const TrackingContext = createContext<{ track: TrackFn, anonymousId: string }>({
  track: () => {},
  anonymousId: ""
});

export function TrackingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [anonymousId, setAnonymousId] = useState("");

  const [ask,setAsk]=useState(false);
  const signedIn=!!user;
  useEffect(()=>{
    const sync=()=>{
      try {
        const choice=localStorage.getItem("rm_stats_v1");
        setAsk(!choice);
        const saved=document.cookie.match(/(?:^|;\s*)_mr_anon=([^;]+)/)?.[1];
        localStorage.removeItem("_mr_anon");
        if(choice!=="yes"){
          setAnonymousId("");
          document.cookie="_mr_anon=; Path=/; Max-Age=0; SameSite=Lax; Secure";
          sessionStorage.removeItem("_mr_sess");
          return;
        }
        const id=saved?.startsWith("rm_")?saved:genId("rm_");
        if(id!==saved) document.cookie="_mr_anon="+id+"; Path=/; Max-Age=31536000; SameSite=Lax; Secure";
        if(!sessionStorage.getItem("_mr_sess") || id!==saved) sessionStorage.setItem("_mr_sess",genId("sess_"));
        setAnonymousId(id);
      } catch { setAnonymousId("");setAsk(false); }
    };
    sync();
    window.addEventListener("rm-stats",sync);
    window.addEventListener("storage",sync);
    return ()=>{window.removeEventListener("rm-stats",sync);window.removeEventListener("storage",sync)};
  },[]);

  useEffect(()=>{
    if(!signedIn)return;
    const ping=()=>{
      const token=localStorage.getItem("marketplace_token");
      if(!token || document.visibilityState!=="visible")return;
      void fetch(API+"/return-mail/activity",{method:"POST",headers:{Authorization:"Bearer "+token}}).catch(()=>{});
    };
    ping();
    document.addEventListener("visibilitychange",ping);
    return ()=>document.removeEventListener("visibilitychange",ping);
  },[signedIn,pathname]);

  const track:TrackFn=useCallback((event,props={})=>{
    if(!anonymousId)return;
    try {
      if(localStorage.getItem("rm_stats_v1")!=="yes" || !document.cookie.split("; ").includes("_mr_anon="+anonymousId))return;
      const source=String(props.source||"direct").toLowerCase();
      const section=(pathname||"/").split("/")[1];
      const payload={
        consent:"stats-v1",business_id:props.businessId || "global",anonymous_id:anonymousId,
        session_id:sessionStorage.getItem("_mr_sess"),
        event_name:event==="product_view_shared"?"product_view":event,
        properties:{
          product_id:props.product_id,action:props.action,seconds:props.seconds??props.total_seconds,
          signedIn,section:["negocio","servicios","categoria","panel","profile","register","login","productos","buscar"].includes(section)?section:"",
          source:["google","facebook","instagram","whatsapp","tiktok","youtube","direct"].find(k=>source.includes(k))||"other"
        }
      };
      void fetch(API+"/tracking/event",{method:"POST",keepalive:true,credentials:"omit",referrerPolicy:"no-referrer",
        headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}).catch(()=>{});
    } catch { /* La medición opcional no interrumpe la navegación. */ }
  },[anonymousId,pathname,signedIn]);

  useEffect(()=>{
    if(!anonymousId)return;
    const started=Date.now();
    const source=new URLSearchParams(window.location.search).get("utm_source")||document.referrer||"direct";
    track("page_enter",{source});
    return ()=>track("page_leave",{seconds:Math.round((Date.now()-started)/1000)});
  },[anonymousId,track]);

  return <TrackingContext.Provider value={{track,anonymousId}}>
    {children}
    {ask && !["/cookies","/privacidad","/eliminaUsuario","/terminos"].includes(pathname||"") &&
      <aside aria-label="Preferencias de estadísticas" style={{position:"fixed",zIndex:1050,bottom:"calc(76px + env(safe-area-inset-bottom))",left:12,width:"min(405px, calc(100% - 24px))",maxHeight:"55dvh",overflow:"auto",border:"1px solid #dedfe3",borderRadius:18,padding:16,background:"white",color:"#142338",boxShadow:"0 8px 35px #10253b30",fontSize:14,lineHeight:1.45}}>
        <strong>Estadísticas opcionales</strong>
        <p>¿Nos permitís guardar un identificador para medir visitas, clics y tiempo de consulta? Cada negocio ve el interés en sus productos. Contamos las decisiones sin identificarte. <a style={{textDecoration:"underline"}} href="/cookies">Ver detalles</a></p>
        <StatsButtons />
      </aside>}
  </TrackingContext.Provider>;
}

export function StatsButtons(){
  const [choice,setChoice]=useState("");
  useEffect(()=>{try{setChoice(localStorage.getItem("rm_stats_v1")||"")}catch{setChoice("error")}},[]);
  function choose(value:string){
    try {
      if(localStorage.getItem("rm_stats_v1")===value)return;
      localStorage.setItem("rm_stats_v1",value);
      void fetch(API+"/tracking/choice",{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",keepalive:true,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({choice:value})}).catch(()=>{});
      setChoice(value);
      window.dispatchEvent(new Event("rm-stats"));
    }catch{setChoice("error")}
  }
  return <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}>
    {["no","yes"].map(v=><button key={v} type="button" onClick={()=>choose(v)} aria-pressed={choice===v}
      style={{flex:"1 1 120px",minHeight:44,border:"1px solid #173754",background:choice===v?"#173754":"#fff",color:choice===v?"#fff":"#173754",borderRadius:10,padding:8,fontSize:14,fontWeight:700,cursor:"pointer"}}>
      {v==="yes"?"Aceptar estadísticas":"Solo necesarias"}</button>)}
    {choice && <span role="status" style={{width:"100%"}}>{choice==="error"?"El navegador impide guardar preferencias.":choice==="yes"?"Estadísticas activadas":"Estadísticas desactivadas"}</span>}
  </div>;
}
export const useTracking = () => useContext(TrackingContext);
