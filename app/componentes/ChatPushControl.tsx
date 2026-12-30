"use client";
import {Bell, BellOff, CheckCircle2, Loader2} from "lucide-react";
import {useState} from "react";
import {useAuth} from "../context/authContext";

function NativePushDiagnostic(){
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[result,setResult]=useState(""),[devices,setDevices]=useState<Array<{registeredAt?:string;lastPushAt?:string;nativeDelivery?:boolean;mode?:string;state?:string;code?:string}>>([]);
  async function run(mode?:'native'|'system'){
    setBusy(true);setResult("");
    try{
      const token=localStorage.getItem("marketplace_token");
      if(!token)throw Error();
      const api="https://new-backend-lovat.vercel.app/api/chat";
      const headers={Authorization:"Bearer "+token,"Content-Type":"application/json"};
      if(mode){
        const r=await fetch(api+"/native-push-test",{method:"POST",headers,body:JSON.stringify({mode})});
        if(!r.ok)throw Error();
        const data=await r.json();
        setResult("Dispositivos registrados: "+data.registered+" · Firebase aceptó: "+data.accepted+". "+(data.results||[]).map((x:{state:string;code?:string})=>x.state==="accepted"?"Aceptado por Firebase (no confirma recepción)":x.state==="rate-limited"?"Esperá 1 minuto para repetir":x.state==="firebase-not-configured"?"Firebase no disponible":x.code||x.state).join(" · "));
      }
      const r=await fetch(api+"/native-push-status",{headers,cache:"no-store"});
      if(!r.ok)throw Error();
      const data=await r.json();setDevices(data.devices||[]);
      if(!mode)setResult(data.devices?.length?"Estado de los dispositivos registrados.":"No hay dispositivos Android registrados para esta cuenta.");
    }catch{setResult("No se pudo comprobar el estado. Volvé a intentar.");}finally{setBusy(false);}
  }
  return <div style={{margin:"6px 0 10px",color:"#15374e",fontSize:12}}>
    <button type="button" onClick={()=>{setOpen(!open);if(!open)void run();}} aria-expanded={open} style={{border:0,background:"transparent",color:"#15374e",padding:"7px 0",fontWeight:700,cursor:"pointer"}}>Diagnóstico de avisos Android {open?"−":"+"}</button>
    {open&&<div style={{border:"1px solid #f7dcc4",background:"#fff8f0",padding:12,borderRadius:12,display:"grid",gap:8}}>
      <strong>Prueba de recepción en tu teléfono</strong>
      <span>Entrá con esta misma cuenta desde otro equipo o navegador. Cerrá Rosario Market en el celular que querés probar y enviá un aviso de prueba. No se crea un mensaje de chat.</span>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        <button type="button" disabled={busy} onClick={()=>void run("native")} style={{padding:"8px",border:0,borderRadius:8,background:"#11354d",color:"white",fontWeight:700}}>Probar recepción nativa</button>
        <button type="button" disabled={busy} onClick={()=>void run("system")} style={{padding:"8px",border:0,borderRadius:8,background:"#e86e0b",color:"#102b40",fontWeight:700}}>Probar aviso del sistema</button>
        <button type="button" disabled={busy} onClick={()=>void run()} style={{padding:"8px",border:"1px solid #f7dcc4",borderRadius:8,background:"white",color:"#15374e"}}>Actualizar</button>
      </div>
      <span role="status" aria-live="polite">{busy?"Comprobando…":result}</span>
      {devices.map((d,i)=><div key={i} style={{padding:"7px",borderRadius:8,background:"white"}}><strong>Android {i+1}</strong><div>Registro: {d.registeredAt?new Date(d.registeredAt).toLocaleString():"Sin fecha"} · Recepción nativa: {d.nativeDelivery?"Sí":"No"}</div><div>Último intento de chat: {d.lastPushAt?new Date(d.lastPushAt).toLocaleString():"Sin registro"} · {d.state==="accepted"?"Aceptado por Firebase":d.state==="rejected"?"Rechazado":""} {d.mode||""} {d.code||""}</div></div>)}
    </div>}
  </div>
}

export default function ChatPushControl({showActive=false, thread=false}:{showActive?:boolean;thread?:boolean}) {
  const {user,browserChatPush:status,enableChatNotifications}=useAuth();
  if(!user)return null;
  const diagnostic=!thread?<NativePushDiagnostic/>:null;
  if(status==="native" || (!showActive && ["active","checking"].includes(status)))return diagnostic;
  const active=status==="active", busy=status==="checking", blocked=status==="denied", unsupported=status==="unsupported";
  return <>{diagnostic}<section className={thread?"rm-chat-push-thread":undefined} style={{
    display:"flex",alignItems:"center",gap:9,padding:"10px 12px",margin:"8px 0",border:"1px solid #f7dcc4",borderRadius:12,background:"#fff8f0",color:"#15374e",lineHeight:1.3,flexShrink:0
  }} aria-label="Notificaciones de mensajes">
    {active?<CheckCircle2 size={20} color="#188456" style={{flexShrink:0}}/>:blocked||unsupported?<BellOff size={20} color="#b45d19" style={{flexShrink:0}}/>:<Bell size={20} color="#e86e0b" style={{flexShrink:0}}/>}
    <div style={{flex:1,minWidth:0}}>
      <strong style={{fontSize:13,display:"block"}}>{active?"Avisos de chat activos":"Avisos de chat en este navegador"}</strong>
      <span style={{fontSize:12,display:"block",marginTop:3}}>{
        active?"Mensajes y reacciones activados en este navegador.":blocked?"Permití las notificaciones de Rosario Market en los ajustes del sitio.":unsupported?"Este navegador no admite estos avisos. En iPhone, agregá Rosario Market a la pantalla de inicio y abrilo desde allí.":status==="error"?"No pudimos conectar los avisos. Volvé a intentar.":busy?"Comprobando el registro…":"Recibí mensajes y reacciones aunque cierres la pestaña, sin activar ofertas."
      }</span>
      {!active&&!blocked&&!unsupported&&<button type="button" disabled={busy} onClick={()=>void enableChatNotifications()} style={{marginTop:6,display:"inline-flex",alignItems:"center",gap:5,background:"#11354d",color:"#fff",border:0,borderRadius:8,padding:"7px 10px",fontSize:12,fontWeight:700,cursor:busy?"wait":"pointer"}}>
        {busy&&<Loader2 size={13}/>} {busy?"Conectando…":status==="error"?"Reintentar":"Activar avisos de chat"}
      </button>}
    </div>
  </section></>;
}

