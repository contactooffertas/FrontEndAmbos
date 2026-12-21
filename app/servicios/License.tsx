"use client";
import { useState } from "react";

export type License = {
  publicLicense?: string;
  licenseTrade?: string;
  licenseStatus?: string;
  licenseCheckedAt?: string;
};
type Item = License & { _id:string; displayName:string; updatedAt:string; licenseProof?:string };

export function LicenseLabel({profile:p}:{profile:License}) {
  const checked = p.licenseStatus==="checked" && !!p.publicLicense;
  return <div style={{margin:"8px 0",padding:"6px 10px",borderRadius:8,overflowWrap:"anywhere",fontSize:14,lineHeight:1.5,
    color:checked?"#116044":"#71350d",background:checked?"#ecfdf5":"#fff7ed"}}>
    {p.publicLicense ? <>
      <strong>{p.licenseTrade} · Matrícula {p.publicLicense}</strong><br/>
      {checked ? "Matrícula comprobada" + (p.licenseCheckedAt ? " el "+new Date(p.licenseCheckedAt).toLocaleDateString("es-AR") : "") : "Declarada · Pendiente de revisión"}
    </> : "Sin matrícula declarada públicamente"}
  </div>;
}

export async function compressProof(file:File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10000000) throw Error();
  const img=await createImageBitmap(file);
  try {
    const cv=document.createElement('canvas');
    const scale=Math.min(1,1500/Math.max(img.width,img.height));
    cv.width=Math.round(img.width*scale);
    cv.height=Math.round(img.height*scale);
    const ctx=cv.getContext('2d');
    if (!ctx||!cv.width||!cv.height) throw Error();
    ctx.fillStyle="white";ctx.fillRect(0,0,cv.width,cv.height);
    ctx.drawImage(img,0,0,cv.width,cv.height);
    for (const quality of [.86,.72,.55,.4]) {
      const result=cv.toDataURL("image/jpeg",quality);
      if (result.startsWith('data:image/jpeg') && result.length<715000) return result;
    }
    throw Error();
  } finally { img.close(); }
}

export function LicenseAdmin({api,token}:{api:string;token:string}) {
  const [list,setList]=useState<Item[]|null>(null);
  const [selected,select]=useState<Item|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,msg]=useState("");
  const [confirmed,confirmCheck]=useState(false);
  async function request(id="",status="") {
    if (busy) return;
    if(status && !window.confirm((status==="checked"?"¿Confirmar la matrícula de ":"¿Rechazar la matrícula de ")+selected?.displayName+"? Se eliminará la foto.")) return;
    setBusy(true);msg("");
    try {
      const r=await fetch(api+"/services/admin/licenses"+(id?"/"+id:""),{
        method:status?"PATCH":"GET",cache:"no-store",
        headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
        body:status?JSON.stringify({status,updatedAt:selected?.updatedAt}):undefined
      });
      if(!r.ok)throw Error();
      const data=await r.json();
      confirmCheck(false);
      if(status) {select(null);setList(prev=>prev?.filter(x=>x._id!==id)||[]);msg("Revisión guardada. Actualizá la página para ver el cambio en las tarjetas.");}
      else if(id)select(data);
      else {setList(data.profiles);select(null);}
    } catch {msg("No se pudo completar la acción. Actualizá las solicitudes antes de continuar.");select(null);}
    finally {setBusy(false);}
  }
  const btn={background:"#18181b",color:"white",padding:"10px 14px",margin:"4px",borderRadius:8,cursor:"pointer"};
  return <section style={{background:"white",color:"#18181b",padding:16,borderRadius:14,overflowWrap:"anywhere"}}>
    <button type="button" style={btn} disabled={busy} onClick={()=>request()}>{list?"Actualizar solicitudes":"Revisar matrículas"}</button>
    <div role="status">{busy?"Consultando…":message}</div>
    {list && !list.length && <p>No hay solicitudes en esta lista.</p>}
    {list && !selected && list.map(x=><div key={x._id}>{x.displayName} · {x.licenseTrade} · {x.publicLicense}
      <button style={btn} disabled={busy} onClick={()=>request(x._id)}>Revisar</button></div>)}
    {selected && <article>
      <h3>{selected.displayName} · {selected.licenseTrade} · {selected.publicLicense}</h3>
      {selected.licenseProof ? <img style={{maxWidth:"100%",maxHeight:520,objectFit:"contain"}} src={selected.licenseProof} alt="Comprobante privado de matrícula"/>:<p>Sin foto adjunta.</p>}
      <p>Consultá el registro de la entidad emisora. Para salud, usá el <a style={{textDecoration:"underline"}} href="https://www.argentina.gob.ar/salud/buscador-nacional-de-profesionales-de-la-salud" target="_blank" rel="noreferrer">buscador nacional</a>. Una foto sola no acredita vigencia.</p>
      <label><input type="checkbox" checked={confirmed} onChange={e=>confirmCheck(e.target.checked)}/> Comprobé identidad, número, especialidad, jurisdicción y vigencia en la fuente oficial.</label>
      <div><button style={{...btn,opacity:confirmed?1:.5}} disabled={busy||!confirmed} onClick={()=>request(selected._id,"checked")}>Confirmar matrícula</button>
      <button style={btn} disabled={busy} onClick={()=>request(selected._id,"rejected")}>Rechazar</button>
      <button style={btn} disabled={busy} onClick={()=>{select(null);confirmCheck(false)}}>Volver</button></div>
    </article>}
  </section>
}
