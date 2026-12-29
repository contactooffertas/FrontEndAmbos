"use client";
import { marketConfirm } from "../lib/marketConfirm";
import { useState, useEffect } from "react";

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

function registry(trade = "") {
  if (/enfermer|medic|médic|kinesio|odont|psic[oó]log/i.test(trade))
    return ["Buscador nacional de profesionales de la salud", "https://www.argentina.gob.ar/salud/buscador-nacional-de-profesionales-de-la-salud"];
  if (/gasista/i.test(trade))
    return ["Listado de Litoral Gas", "https://litoral-gas.com.ar/site/hogares-y-comercios/info-y-tramites/listado-de-gasistas-y-profesionales/"];
  if (/electric/i.test(trade))
    return ["Consultar al Colegio Profesional de Técnicos de Rosario", "https://www.cptros.org.ar/contacto/"];
  if (/cuidador/i.test(trade))
    return ["Registro Nacional de Cuidadores Domiciliarios", "https://www.argentina.gob.ar/capital-humano/familia/registro-nacional-de-cuidadores-domiciliarios"];
  return null;
}

function ReviewGuide({item,items}:{item:Item;items:Item[]}) {
  const source=registry(item.licenseTrade);
  const normalize=(value="")=>value.toLowerCase().replace(/[.\s-]/g,"");
  const duplicate=items.some(x=>x._id!==item._id && normalize(x.licenseTrade)===normalize(item.licenseTrade) &&
    normalize(x.publicLicense)===normalize(item.publicLicense));
  const [copy,setCopy]=useState("");
  return <div style={{padding:"12px 0",lineHeight:1.6}}>
    {duplicate && <p role="alert" style={{color:"#9a3412"}}>Otra solicitud de esta lista tiene el mismo número y oficio. Compará titular y jurisdicción.</p>}
    <p>Revisión manual pendiente. Consultá a la entidad que figura en la credencial. La foto por sí sola no acredita vigencia.</p>
    {source && <p><a style={{color:"#9a3412",textDecoration:"underline"}} href={source[1]} target="_blank" rel="noreferrer">{source[0]} ↗</a></p>}
    <button type="button" style={{padding:"6px 10px",background:"#ffedd5",color:"#7c2d12",borderRadius:6}}
      onClick={async()=>{try {await navigator.clipboard.writeText(item.publicLicense||"");setCopy("Número copiado");}
        catch {setCopy("Seleccioná el número de la matrícula para copiarlo.");}}}>Copiar matrícula</button> <span role="status">{copy}</span>
  </div>;
}

export function LicenseAdmin({api,token,panel=false}:{api:string;token:string;panel?:boolean}) {
  const [expanded,expand]=useState(!panel);
  const [refresh,reload]=useState(0);
  const [offline,markOffline]=useState(false);
  const [list,setList]=useState<Item[]|null>(null);
  const [selected,select]=useState<Item|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,msg]=useState("");
  const [confirmed,confirmCheck]=useState(false);
  useEffect(()=>{
    if (!panel || !token || busy) return;
    let stopped=false;
    let checking=false;
    const controller=new AbortController();
    const check=async()=>{
      if (checking || document.hidden) return;
      checking=true;
      try {
        const result=await fetch(api+"/services/admin/licenses",{
          headers:{Authorization:"Bearer "+token},cache:"no-store",signal:controller.signal
        });
        if (!result.ok) throw Error();
        const data=await result.json();
        if (!Array.isArray(data.profiles)) throw Error();
        if (!stopped) {setList(data.profiles);markOffline(false);}
      } catch {if(!stopped)markOffline(true);}
      finally {checking=false;}
    };
    void check();
    const timer=window.setInterval(check,300000);
    document.addEventListener("visibilitychange",check);
    return ()=>{stopped=true;controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",check);};
  },[api,token,panel,busy,refresh]);

  async function request(id="",status="") {
    if (busy) return;
    if(status && !await marketConfirm(status==="checked"?"¿Confirmar la matrícula?":"¿Rechazar la matrícula?",selected?.displayName+". Se eliminará la foto.",status==="checked"?"Confirmar":"Rechazar",true)) return;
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
      if(status) {select(null);setList(prev=>prev?.filter(x=>x._id!==id)||[]);msg(panel?"Revisión guardada.":"Revisión guardada. Actualizá la página para ver el cambio en las tarjetas.");}
      else if(id)select(data);
      else {setList(data.profiles);select(null);}
    } catch {msg("No se pudo completar la acción. Actualizá las solicitudes antes de continuar.");select(null);}
    finally {setBusy(false);}
  }
  const btn={background:"#18181b",color:"white",padding:"10px 14px",margin:"4px",borderRadius:8,cursor:"pointer"};
  const count=list?.length||0;
  if(panel && !expanded && !count && !offline) return null;
  return <section style={{marginBottom:panel?16:0,background:"white",color:"#18181b",padding:16,borderRadius:14,overflowWrap:"anywhere"}}>
    {panel && <div style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:8}}>
      <strong role="status" style={{color:"#9a3412"}}>{offline?"No se pudieron actualizar las matrículas":count===1?"1 matrícula pendiente de revisión":(count===50?"50+":count)+" matrículas pendientes de revisión"}</strong>
      <button type="button" style={btn} disabled={busy} aria-expanded={expanded}
        onClick={()=>{expand(!expanded);select(null);confirmCheck(false);msg("");}}>{expanded?"Ocultar solicitudes":"Revisar matrículas"}</button>
      <button type="button" style={btn} disabled={busy} onClick={()=>reload(x=>x+1)}>Actualizar</button>
    </div>}
    {expanded && <>
    {!panel && <button type="button" style={btn} disabled={busy} onClick={()=>request()}>{list?"Actualizar solicitudes":"Revisar matrículas"}</button>}
    <div role="status">{busy?"Consultando…":message}</div>
    {list && !list.length && !offline && <p>No hay solicitudes en esta lista.</p>}
    {list && !selected && list.map(x=><div key={x._id}>{x.displayName} · {x.licenseTrade} · {x.publicLicense}
      <button style={btn} disabled={busy} onClick={()=>request(x._id)}>Revisar</button></div>)}
    {selected && <article>
      <h3>{selected.displayName} · {selected.licenseTrade} · {selected.publicLicense}</h3>
      {selected.licenseProof ? <img style={{maxWidth:"100%",maxHeight:520,objectFit:"contain"}} src={selected.licenseProof} alt="Comprobante privado de matrícula"/>:<p>Sin foto adjunta.</p>}
      <ReviewGuide item={selected} items={list||[]}/>
      <label><input type="checkbox" checked={confirmed} onChange={e=>confirmCheck(e.target.checked)}/> Comprobé identidad, número, especialidad, jurisdicción y vigencia en la fuente oficial.</label>
      <div><button style={{...btn,opacity:confirmed?1:.5}} disabled={busy||!confirmed} onClick={()=>request(selected._id,"checked")}>Confirmar matrícula</button>
      <button style={btn} disabled={busy} onClick={()=>request(selected._id,"rejected")}>Rechazar</button>
      <button style={btn} disabled={busy} onClick={()=>{select(null);confirmCheck(false)}}>Volver</button></div>
    </article>}
    </>}
  </section>
}
