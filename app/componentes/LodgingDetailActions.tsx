"use client";
import {useEffect,useState} from "react";
import {useAuth} from "../context/authContext";
import {lodgingFetch,type Lodging} from "../lib/lodging";
import LodgingApplicationForm from "./LodgingApplicationForm";
import HospedajeCard from "./HospedajeCard";
export default function LodgingDetailActions({item,typeName}:{item:Lodging;typeName:string}){
 const {user}=useAuth();const [favorite,setFavorite]=useState(false),[rating,setRating]=useState(5),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const key="rm-lodging-favorites:"+(user?.id||"guest");
 const get=()=>{try{const data=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(data)?data as string[]:[];}catch{return [];}};
 useEffect(()=>setFavorite(get().includes(item._id)),[key,item._id]);
 function toggle(){const current=get();const next=current.includes(item._id)?current.filter(x=>x!==item._id):[item._id,...current].slice(0,80);localStorage.setItem(key,JSON.stringify(next));setFavorite(next.includes(item._id));}
 async function review(){setBusy(true);try{const result=await lodgingFetch<{message:string}>(`/lodging/${item._id}/review`,{method:"POST",body:JSON.stringify({rating})},true);setMessage(result.message);}catch(e){setMessage(e instanceof Error?e.message:"No se pudo enviar.");}finally{setBusy(false);}}
 return <div className="grid gap-4"><HospedajeCard item={item} typeName={typeName} favorite={favorite} onFavorite={toggle}/><LodgingApplicationForm id={item._id}/>{user&&<section className="rounded-2xl border border-slate-200 bg-white p-4 text-slate-900"><h2 className="font-bold">Tu experiencia con este alojamiento</h2><p className="mt-1 text-sm text-slate-600">Solo una valoración por cuenta; se publica tras moderación. No certifica una estadía.</p><div className="mt-3 flex flex-wrap gap-2"><select aria-label="Puntuación" value={rating} onChange={e=>setRating(Number(e.target.value))} className="rounded-lg border p-2">{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} {n===1?"estrella":"estrellas"}</option>)}</select><button disabled={busy} onClick={()=>void review()} className="rounded-lg bg-[#EA580C] px-3 py-2 font-bold text-white">Enviar valoración</button></div>{message&&<p role="status" className="mt-2 text-sm">{message}</p>}</section>}</div>
}

