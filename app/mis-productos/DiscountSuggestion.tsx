"use client";
import { marketConfirm } from "../lib/marketConfirm";
import {useEffect,useState} from "react";
const endpoint="https://new-backend-lovat.vercel.app/api/tracking/interest/discount";
type Offer={key:string;name:string;price:string;final:string};
const headers=()=>({Authorization:"Bearer "+localStorage.getItem("marketplace_token")});
export function useSuggestion(owner?:string){
  const [data,setData]=useState<{owner:string;offer:Offer|null}>();
  useEffect(()=>{
    if(!owner)return;
    let generation=0;
    const read=async()=>{
      const id=++generation;
      try{
        const r=await fetch(endpoint,{headers:headers(),cache:"no-store"});
        if(!r.ok)return;
        const offer=await r.json();
        if(generation===id)setData({owner,offer});
      }catch{/* Retry at next refresh */}
    };
    const clear=()=>{generation++;setData(undefined)};
    void read();
    const timer=setInterval(()=>{if(!document.hidden)void read()},300000);
    window.addEventListener("rm-offer-resolved",clear);
    window.addEventListener("focus",read);
    return ()=>{generation++;clearInterval(timer);window.removeEventListener("rm-offer-resolved",clear);window.removeEventListener("focus",read)};
  },[owner]);
  return data?.owner===owner?data?.offer:null;
}
export default function DiscountSuggestion({owner,refresh}:{owner:string;refresh:()=>void}){
  const offer=useSuggestion(owner);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function decide(decision:"accept"|"reject"){
    if(!offer||busy)return;
    if(decision==="accept"&&!await marketConfirm("¿Activar el descuento?", "Publicar "+offer.name+" a "+offer.final+" durante 24 horas desde ahora.","Activar descuento"))return;
    setBusy(true);
    try{
      const result=await fetch(endpoint,{method:"POST",headers:{...headers(),"Content-Type":"application/json"},body:JSON.stringify({decision,key:offer.key})});
      if(!result.ok&&result.status!==409)throw Error();
      window.dispatchEvent(new Event("rm-offer-resolved"));
      setMessage(result.status===409?"La sugerencia ya no está disponible. Revisá el precio actual.":decision==="accept"?"Descuento activado por 24 horas.":"Propuesta rechazada. El precio sigue igual.");
      refresh();
    }catch{setMessage("No pudimos confirmar el resultado. Actualizá la página para revisar el precio.")}
    finally{setBusy(false)}
  }
  if(!offer&&!message)return null;
  return <section className="rmIdea" aria-label="Sugerencia comercial">
    {offer&&<>
      <strong>{offer.name} · 5 % por 24 horas</strong>
      <p>Al generar esta sugerencia no registramos vistas, clics, carritos recientes ni pedidos en 14 días. El precio cambia solo si confirmás.</p>
      <p>De {offer.price} a <b>{offer.final}</b></p>
      <div><button disabled={busy} onClick={()=>decide("accept")}>Activar 5 % por 24 h</button>
      <button disabled={busy} onClick={()=>decide("reject")}>Rechazar</button></div>
    </>}
    <span role="status">{message}</span>
  </section>
}