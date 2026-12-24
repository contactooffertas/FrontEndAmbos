"use client";
import {useEffect,useState} from "react";

const api="https://new-backend-lovat.vercel.app/api/return-mail";
type State={enabled:boolean;pending:boolean;used:boolean};
export default function ReturnInvite(){
  const [pref,setPref]=useState<State|null>(null);
  const [code,setCode]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function submit(action:string,number=""){
    setBusy(true); setMessage("");
    try {
      const token=localStorage.getItem("marketplace_token");
      if(!token)throw Error("Iniciá sesión nuevamente.");
      const res=await fetch(api+action,{method:action?"POST":"GET",cache:"no-store",
        headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
        body:action?JSON.stringify({code:number}):undefined});
      const data=await res.json();
      if(!res.ok)throw Error(data.message||"No pudimos guardar el cambio.");
      setPref(action?{enabled:action==="/confirm",pending:action==="/request",used:false}:data);
      setCode("");
      if(action)setMessage(action==="/request"?"Revisá tu correo. El código vence en 10 minutos.":action==="/cancel"?"Solicitud cancelada.":"Preferencia confirmada.");
    } catch(e){setMessage(e instanceof Error?e.message:"Intentá nuevamente.")}
    finally{setBusy(false)}
  }
  useEffect(()=>{void submit("")},[]);
  const style={background:"#173754",color:"white",minHeight:44,padding:"8px 12px",borderRadius:10,fontSize:14,cursor:"pointer",marginTop:8};
  return <section style={{borderTop:"1px solid #9cabbc55",padding:"16px 0",lineHeight:1.5,fontSize:14}}>
    <strong>Invitación por correo</strong>
    <p style={{margin:"6px 0"}}>{pref?.used?"Ya se procesó tu invitación. No habrá más envíos automáticos.": "Si confirmás, Rosario Market usará la fecha de tu última visita con sesión iniciada para invitarte a volver una sola vez después de 30 días sin actividad. Es opcional y podés cancelar cuando quieras."}</p>
    {!pref && !busy && <button type="button" style={style} onClick={()=>submit("")}>Reintentar</button>}
    {pref && !pref.used && <>
      {pref.pending && <label>Código de confirmación<input value={code} inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="6 números" style={{display:"block",width:"100%",fontSize:16,padding:10,background:"white",color:"#142338",borderRadius:8}} onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/></label>}
      {!pref.enabled && <button type="button" style={style} disabled={busy||(pref.pending&&code.length!==6)} onClick={()=>submit(pref.pending?"/confirm":"/request",code)}>{pref.pending?"Confirmar invitación":"Quiero recibirla · Enviar código"}</button>}
      {(pref.enabled||pref.pending)&&<button type="button" disabled={busy} style={{...style,marginLeft:4,background:"#a33b0c"}} onClick={()=>submit("/cancel")}>{pref.enabled?"Desactivar invitación":"Cancelar solicitud"}</button>}
    </>}
    <div role="status">{busy?"Procesando…":message}</div>
    <a href="/cookies" style={{display:"inline-block",marginTop:12,textDecoration:"underline"}}>Configurar cookies y estadísticas</a>
  </section>;
}
