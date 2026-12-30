"use client";
import {Bell, BellOff, CheckCircle2, Loader2} from "lucide-react";
import {useAuth} from "../context/authContext";

export default function ChatPushControl({showActive=false, thread=false}:{showActive?:boolean;thread?:boolean}) {
  const {user,browserChatPush:status,enableChatNotifications}=useAuth();
  if(!user || status==="native" || (!showActive && ["active","checking"].includes(status)))return null;
  const active=status==="active", busy=status==="checking", blocked=status==="denied", unsupported=status==="unsupported";
  return <section className={thread?"rm-chat-push-thread":undefined} style={{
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
  </section>;
}

