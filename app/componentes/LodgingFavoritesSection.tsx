"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {Heart,MapPin} from "lucide-react";
import LodgingIcon from "./LodgingIcon";
import {useLodgingFavorites} from "../hooks/useLodgingFavorites";
import {lodgingFetch,money,type Lodging,type LodgingResult} from "../lib/lodging";
import {HOSPEDAJE_PATH} from "../lib/hospedajeSeo";

export default function LodgingFavoritesSection(){
 const {favorites,toggle,ready,error:storageError}=useLodgingFavorites();
 const key=favorites.join(",");
 const [result,setResult]=useState<{key:string;items:Lodging[];error:string}|null>(null);
 const [retry,setRetry]=useState(0);
 const [visible,setVisible]=useState(6);
 useEffect(()=>{
  if(!ready||!key){setResult(null);return;}
  const controller=new AbortController();
  const load=async()=>{
   // Batch only the saved IDs, never fetch or suggest unrelated listings.
   const chunks=key.split(",").reduce<string[][]>((groups,id,i)=>{if(i%30===0)groups.push([]);groups[groups.length-1].push(id);return groups;},[]);
   try{
    const groups=await Promise.all(chunks.map(ids=>lodgingFetch<LodgingResult>("/lodging?"+new URLSearchParams({ids:ids.join(","),student:"0",sort:"recommended",limit:"30"}),{signal:controller.signal})));
    const rows=new Map(groups.flatMap(group=>group.items).map(item=>[item._id,item]));
    const items=key.split(",").flatMap(id=>{const item=rows.get(id);return item?[item]:[];});
    if(!controller.signal.aborted)setResult({key,items,error:""});
   }catch(e){if(!controller.signal.aborted)setResult({key,items:[],error:e instanceof Error?e.message:"No pudimos cargar los hospedajes guardados."});}
  };
  void load();return()=>controller.abort();
 },[ready,key,retry]);
 const current=result?.key===key?result:null;
 const items=current?.items||[];
 return <section className="rm-lodging ld-global-favorites" aria-labelledby="lodging-favorites-heading">
  <div className="ld-saved-heading"><h3 id="lodging-favorites-heading"><LodgingIcon size={23}/> Tus hospedajes favoritos</h3><Link href={HOSPEDAJE_PATH}>Ver hospedajes</Link></div>
  {storageError&&<p role="alert" className="ld-saved-empty">{storageError}</p>}
  {!ready||key&&!current?<p role="status" className="ld-saved-empty">Cargando hospedajes guardados…</p>:current?.error?<div className="ld-saved-empty"><p role="alert">{current.error}</p><button type="button" onClick={()=>{setResult(null);setRetry(n=>n+1);}}>Volver a intentar</button></div>:!items.length?<p className="ld-saved-empty">{key?"Tus hospedajes guardados no están disponibles por el momento.":"Tocá el corazón de un hospedaje para guardarlo acá."}</p>:<>
   <div className="ld-saved-grid">{items.slice(0,visible).map(item=><article key={item._id} className="ld-saved-item">
    <Link href={HOSPEDAJE_PATH+"/"+item._id} className="ld-saved-link"><div className="ld-saved-image">{item.image?<img src={item.image} alt="" loading="lazy" decoding="async"/>:<LodgingIcon size={30}/>}</div><div><strong>{item.name}</strong><span><MapPin size={13}/>{item.neighborhood||item.address}</span><b>{item.price?`${money(item.price.amount)} / ${item.price.unit==="month"?"mes":"noche"}`:"Consultar precio"}</b></div></Link>
    <button type="button" onClick={()=>toggle(item._id)} aria-label={`Quitar ${item.name} de favoritos`} title="Quitar de favoritos"><Heart size={22} fill="currentColor"/></button>
   </article>)}</div>
   {current&&items.length<favorites.length&&<p className="ld-saved-empty">Algunos hospedajes guardados ya no están publicados o disponibles.</p>}
   {items.length>visible&&<button type="button" className="ld-saved-more" onClick={()=>setVisible(n=>n+6)}>Ver más guardados</button>}
  </>}
 </section>;
}
