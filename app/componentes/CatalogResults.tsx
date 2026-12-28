"use client";
import Link from "next/link";
import {useState, type ReactNode} from "react";
import s from "./CatalogResults.module.css";

type Shop={_id:string;name:string;city?:string;distanceLabel?:string};
type Service={_id:string;displayName:string;trades?:string[];headline?:string};
export type Directory={businesses:Shop[];services:Service[];approximate:boolean};
type Item={_id:string;price:number;distanceMeters?:number|null;discount?:number;originalPrice?:number};

export default function CatalogResults<T extends Item>({directory,products,card,query,loading,error,retry,notice,radius,onRadius,located}:{
  directory:Directory;products:T[];card:(p:T)=>ReactNode;query:string;loading:boolean;error:string;
  retry:()=>void;notice?:string|null;radius:number;onRadius:(n:number)=>void;located:boolean;
}){
  const [tab,setTab]=useState("Todo");
  const [order,setOrder]=useState("relevance");
  const [max,setMax]=useState("");
  const [sale,setSale]=useState(false);
  const {businesses,services,approximate}=directory;
  const filtered=products.filter(p=>(!max||p.price<=Number(max))&&(!sale||Number(p.discount)>0||Number(p.originalPrice)>p.price));
  if(order==="asc")filtered.sort((a,b)=>a.price-b.price);
  if(order==="desc")filtered.sort((a,b)=>b.price-a.price);
  if(order==="near")filtered.sort((a,b)=>(a.distanceMeters??Infinity)-(b.distanceMeters??Infinity));
  const total=products.length+businesses.length+services.length;
  const show=(key:string)=>tab==="Todo"||tab===key;
  return <section id="offers" className={"section "+s.results}>
    <div className={s.row}><h2>Resultados para «{query}»</h2><Link href="/">Limpiar búsqueda</Link></div>
    {located&&<label>Radio de productos y negocios <select value={radius} onChange={e=>onRadius(Number(e.target.value))}>
      {Array.from(new Set([1000,3000,5000,10000,25000,radius,0])).map(n=><option key={n} value={n}>{n?n/1000+" km":"Sin límite"}</option>)}
    </select></label>}
    {loading?<p role="status">Buscando…</p>:error?<p role="alert">{error} <button onClick={retry}>Reintentar</button></p>:<>
      {notice&&<p>{notice}</p>}
      {approximate&&<p>Sin coincidencias exactas. Te mostramos resultados similares.</p>}
      {total===0?<div className={s.empty}><h3>No encontramos coincidencias</h3><p>Probá con otra palabra o pedí ofertas a los comercios.</p>
        <Link href={"/busquedas?nuevo=1&q="+encodeURIComponent(query)}>Crear un aviso en Estoy buscando →</Link></div>:<>
        <div className={s.row} aria-label="Tipo de resultado">
          {Object.entries({Todo:total,Productos:products.length,Negocios:businesses.length,Servicios:services.length}).map(([key,n])=>
            <button key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{key} ({n})</button>)}
        </div>
        {show("Productos")&&products.length>0&&<>
          <h3>Productos</h3>
          <div className={s.row}>
            <select aria-label="Ordenar productos" value={order} onChange={e=>setOrder(e.target.value)}>
              <option value="relevance">Más relevantes</option><option value="asc">Menor precio</option><option value="desc">Mayor precio</option>
              {located&&<option value="near">Más cercanos</option>}
            </select>
            <label>Hasta $ <input type="number" min="0" value={max} onChange={e=>setMax(e.target.value)}/></label>
            <label><input type="checkbox" checked={sale} onChange={e=>setSale(e.target.checked)}/> Con descuento</label>
            {(max||sale)&&<button onClick={()=>{setMax("");setSale(false)}}>Quitar filtros</button>}
          </div>
          {filtered.length?<div className="products-grid">{filtered.map(card)}</div>:<p>No hay productos con esos filtros.</p>}
        </>}
        {show("Negocios")&&businesses.length>0&&<><h3>Negocios</h3><div className={s.grid}>{businesses.map(b=>
          <Link key={b._id} href={"/negocio/"+b._id}><strong>{b.name}</strong><small>{[b.city,b.distanceLabel].filter(Boolean).join(" · ")}</small>Visitar tienda →</Link>)}</div></>}
        {show("Servicios")&&services.length>0&&<><h3>Servicios</h3><div className={s.grid}>{services.map(p=>
          <Link key={p._id} href={"/servicios/"+p._id}><strong>{p.displayName}</strong><small>{p.headline||p.trades?.join(" · ")}</small>Ver perfil →</Link>)}</div></>}
        {((tab==="Productos"&&!products.length)||(tab==="Negocios"&&!businesses.length)||(tab==="Servicios"&&!services.length))&&<p>Sin coincidencias en esta sección.</p>}
      </>}
    </>}
  </section>;
}
