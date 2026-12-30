"use client";
import {useEffect,useState} from "react";
import {ShieldCheck,ShieldOff,Store,BriefcaseBusiness,Search,RefreshCw,ExternalLink} from "lucide-react";
import Link from "next/link";
import Swal from "sweetalert2";
import css from "./AdminIdentities.module.css";
type Entry={id:string;kind:"business"|"professional";name:string;ownerName:string;email:string;emailVerified:boolean;official:boolean;valid:boolean;reviewedAt?:string;note?:string;blocked:boolean;institutional:boolean};
const API="https://new-backend-lovat.vercel.app/api/admin/identities";
const headers=()=>({Authorization:"Bearer "+(localStorage.getItem("marketplace_token")||"")});
export default function AdminIdentities(){
  const [q,setQ]=useState("");
  const [type,setType]=useState<"all"|"business"|"professional">("all");
  const [entries,setEntries]=useState<Entry[]>([]);
  const [busy,setBusy]=useState(true);
  const [saving,setSaving]=useState("");
  const [error,setError]=useState("");
  const [revision,reload]=useState(0);
  useEffect(()=>{
    const ctrl=new AbortController();
    setBusy(true);setError("");
    const timer=setTimeout(async()=>{
      try{
        const r=await fetch(API+"?q="+encodeURIComponent(q),{cache:"no-store",headers:headers(),signal:ctrl.signal});
        const d=await r.json().catch(()=>null);
        if(!r.ok||!Array.isArray(d?.entries))throw Error(d?.message||"No pudimos cargar las identidades.");
        if(!ctrl.signal.aborted)setEntries(d.entries);
      }catch(e){if(!ctrl.signal.aborted){setError(e instanceof Error?e.message:"No se pudo consultar.");setEntries([]);}}
      finally{if(!ctrl.signal.aborted)setBusy(false);}
    },250);
    return()=>{clearTimeout(timer);ctrl.abort();};
  },[q,revision]);
  const change=async(item:Entry)=>{
    const official=!item.official;
    const input=await Swal.fire({
      title:official?"Otorgar identidad oficial":"Retirar identidad oficial",
      text:official?"Comprobá que "+item.name+" pertenece a la cuenta "+item.email+". La aprobación protege el nombre y mostrará una insignia pública.":"Se retirará la insignia pública de "+item.name+". El nombre seguirá protegido mientras el perfil exista.",
      input:"textarea",inputLabel:official?"Cómo comprobaste la identidad":"Motivo del retiro",inputPlaceholder:"Dejá constancia de la revisión (mínimo 10 caracteres)",
      inputValidator:v=>v.trim().length>=10?undefined:"Escribí al menos 10 caracteres.",
      confirmButtonText:official?"Otorgar identidad":"Retirar identidad",cancelButtonText:"Cancelar",showCancelButton:true,confirmButtonColor:"#f68122",color:"#123650",
    });
    if(!input.isConfirmed)return;
    setSaving(item.kind+item.id);
    try{
      const r=await fetch(API+"/"+item.kind+"/"+item.id,{method:"PATCH",headers:{...headers(),"Content-Type":"application/json"},body:JSON.stringify({official,email:item.email,note:input.value})});
      const d=await r.json().catch(()=>null);
      if(!r.ok||!d?.ok)throw Error(d?.message||"No se pudo confirmar el cambio.");
      window.dispatchEvent(new Event("rm-business-updated"));
      reload(n=>n+1);
      await Swal.fire({icon:"success",title:official?"Identidad oficial otorgada":"Identidad retirada",confirmButtonColor:"#f68122",color:"#123650"});
    }catch(e){await Swal.fire({icon:"error",title:"No se pudo guardar",text:e instanceof Error?e.message:"Intentá nuevamente.",confirmButtonColor:"#f68122",color:"#123650"});}
    finally{setSaving("");}
  };
  const visible=entries.filter(x=>type==="all"||x.kind===type);
  return <section className={css.panel}>
    <header className={css.header}><div className={css.mark}><ShieldCheck size={27}/></div><div><h2>Perfiles oficiales</h2><p>Certificá al titular del comercio o perfil profesional. Su correo se mantiene privado y el nombre queda protegido.</p></div></header>
    <div className={css.tools}><label className={css.search}><Search size={17}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar por nombre o correo" aria-label="Buscar identidad"/></label><button onClick={()=>reload(n=>n+1)} className={css.refresh} aria-label="Actualizar identidades"><RefreshCw size={18}/></button></div>
    <div className={css.filters}>{([["all","Todos"],["business","Negocios"],["professional","Profesionales"]] as const).map(([id,label])=><button key={id} aria-pressed={type===id} onClick={()=>setType(id)}>{label}</button>)}</div>
    {busy?<p role="status" className={css.state}>Cargando identidades…</p>:error?<p role="alert" className={css.state}>{error} <button onClick={()=>reload(n=>n+1)}>Reintentar</button></p>:visible.length===0?<p className={css.state}>No se encontraron perfiles.</p>:<div className={css.list}>{visible.map(item=>{
      const Icon=item.kind==="business"?Store:BriefcaseBusiness;
      return <article key={item.kind+item.id} className={css.item}>
        <div className={css.symbol}><Icon size={22}/></div>
        <div className={css.info}><div className={css.name}>{item.name}</div><div className={css.meta}>{item.kind==="business"?"Comercio":"Profesional"} · {item.ownerName||"Sin titular"}</div><div className={css.email}>{item.email||"Sin correo"}</div>
          <div className={css.chips}>{item.institutional?<span className={css.active}><ShieldCheck size={13}/> Oficial</span>:item.valid?<span className={css.active}><ShieldCheck size={13}/> Oficial</span>:item.official?<span className={css.warning}>Certificación no vigente</span>:<span className={css.muted}>Sin certificar</span>}
            {!item.emailVerified&&<span className={css.warning}>Correo sin verificar</span>}{item.blocked&&<span className={css.warning}>Bloqueado</span>}</div>
          {item.reviewedAt&&<small className={css.note}>Revisión: {new Date(item.reviewedAt).toLocaleDateString("es-AR")} · {item.note}</small>}
        </div>
        <div className={css.actions}><Link href={(item.kind==="business"?"/negocio/":"/servicios/")+item.id} target="_blank" rel="noopener noreferrer"><ExternalLink size={15}/> Ver perfil</Link>
          {!item.institutional&&<button disabled={!!saving||(!item.official&&(!item.emailVerified||item.blocked))} className={item.official?css.revoke:css.grant} onClick={()=>void change(item)}>{item.official?<ShieldOff size={16}/>:<ShieldCheck size={16}/>} {saving===item.kind+item.id?"Guardando…":item.official?"Retirar oficial":"Otorgar oficial"}</button>}
        </div>
      </article>;
    })}</div>}
  </section>;
}
