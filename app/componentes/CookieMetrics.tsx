"use client";
import {PopularProducts} from "./ProductInterest";
import {useEffect,useState} from "react";

type Report = {days:number;yes:number;no:number;browsers:number;app:number;events:number;pages:number;last?:string;choices:{date:string;yes:number;no:number}[]};
const clock=(date:Date)=>date.toLocaleTimeString("es-AR",{timeZone:"America/Argentina/Buenos_Aires",hour:"2-digit",minute:"2-digit",second:"2-digit"});
export default function CookieMetrics(){
  const [days,setDays]=useState(30);
  const [report,setReport]=useState<Report|null>(null);
  const [refresh,setRefresh]=useState(0);
  const [error,setError]=useState("");
  const [time,setTime]=useState("");
  useEffect(()=>{
    let active=true;
    const controller=new AbortController();
    const read=async()=>{
      if(!active || document.hidden)return;
      try{
        const token=localStorage.getItem("marketplace_token");
        if(!token)throw Error("Iniciá sesión como administrador.");
        const res=await fetch("https://new-backend-lovat.vercel.app/api/admin/cookie-report?days="+days,{
          cache:"no-store",signal:controller.signal,headers:{Authorization:"Bearer "+token}});
        if(!res.ok)throw Error(res.status===403||res.status===401?"Revisá tu sesión de administrador.":"El informe no está disponible. Volvé a intentar.");
        const data:Report=await res.json();
        if(active){setReport(data);setError("");setTime(clock(new Date()))}
      }catch(e){if(active)setError(e instanceof Error?e.message:"Error de conexión")}
    };
    void read();
    const timer=window.setInterval(read,60000);
    document.addEventListener("visibilitychange",read);
    return ()=>{active=false;controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",read)};
  },[days,refresh]);
  const r=report?.days===days?report:null;
  const total=r?r.yes+r.no:0;
  const pct=r&&total?Math.round(100*r.yes/total):0;
  return <section style={{padding:18,borderRadius:18,background:"#fff",color:"#152e45",marginBottom:18,lineHeight:1.45,boxShadow:"0 4px 20px #00182d14"}}>
    <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center"}}>
      <h2 style={{fontSize:21,fontWeight:800,color:"#152e45",marginRight:"auto"}}>Cookies y decisiones de privacidad</h2>
      <select aria-label="Período de cookies" style={{background:"#eff4f8",color:"#152e45",padding:10,borderRadius:10}} value={days} onChange={e=>{setDays(+e.target.value);setError("")}}>
        {[1,7,30,90,180].map(d=><option key={d} value={d}>{d===1?"Hoy":d+" días"}</option>)}
      </select>
      <button type="button" style={{background:"#16344e",color:"white",padding:"10px 14px",borderRadius:10,cursor:"pointer"}} onClick={()=>setRefresh(x=>x+1)}>Actualizar</button>
    </div>
    {error&&<p role="alert" style={{color:"#a12416"}}>{error} {r?"Se muestra el último informe disponible.":""}</p>}
    {!r&&!error&&<p>Cargando métricas…</p>}
    {r&&<>
      <p style={{fontSize:13,color:"#486074"}}>Actualizado a las {time} · Hora argentina · Se actualiza cada minuto</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(135px,100%),1fr))",gap:10,marginBlock:14}}>
        {Object.entries({"Aceptaron estadísticas":r.yes,"Solo necesarias":r.no,"Aceptación":total?pct+"%":"—","Navegadores activos":r.browsers,"Desde la app":r.app,"Desde la web":r.browsers-r.app,"Vistas de página":r.pages,"Eventos medidos":r.events}).map(([label,n])=>
          <div key={label} style={{background:"#eff5fa",padding:12,borderRadius:12,fontSize:14}}><strong style={{display:"block",fontSize:25,color:"#143655"}}>{n}</strong>{label}</div>)}
      </div>
      {total>0?<><div style={{height:10,background:"#cbd7e2",borderRadius:9,overflow:"hidden"}}><div style={{height:"100%",width:pct+"%",background:"#f57419"}}/></div>
      <p>{r.yes} de {total} decisiones aceptaron estadísticas. Cambiar de opción suma otra decisión.</p>
      <details><summary style={{cursor:"pointer",fontWeight:700}}>Decisiones por día</summary>
        {r.choices.map(d=><div key={d.date} style={{paddingBlock:7,borderBottom:"1px solid #d8e2ec"}}>{d.date.split("-").reverse().join("/")} · {d.yes} aceptaciones · {d.no} solo necesarias</div>)}
      </details></>:<p>Todavía no se registraron decisiones nuevas en este período. Las preferencias anteriores se conservan en cada dispositivo.</p>}
      <p style={{fontSize:14,marginTop:10,color:"#415f73"}}>{r.last?"Última actividad medida el "+new Date(r.last).toLocaleString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"}):"Sin actividad con estadísticas habilitadas."} Los navegadores activos tienen al menos un evento con permiso. Una persona puede usar varios dispositivos.</p>
      <details><summary style={{cursor:"pointer",fontWeight:700}}>¿Qué se guarda en el dispositivo?</summary>
        <p>rm_stats_v1 recuerda la decisión local. Al aceptar, la cookie _mr_anon identifica al navegador hasta un año y _mr_sess identifica la pestaña durante la sesión. El panel muestra totales y mantiene privados los valores.</p>
      </details>
    </>}
    <PopularProducts admin/>
  </section>
}
