"use client";
import {OfficialBadge,OfficialBusinessLink,ProfessionalIdentityBadge} from "./OfficialIdentity";
import MarketImage from "./MarketImage";
import {LayoutGrid,Search,ShoppingBag,Store,BriefcaseBusiness,MapPin,SlidersHorizontal,X} from "lucide-react";
import StoreAction, {StoreLink} from "./StoreAction";
import Link from "next/link";
import {useState, type ReactNode} from "react";
import s from "./CatalogResults.module.css";

type Shop={_id:string;name:string;logo?:string;city?:string;distanceLabel?:string};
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
  const [filters,setFilters]=useState(false);
  const active=Number(!!max)+Number(sale);
  const groups=[
    {key:"Todo",count:total,Icon:LayoutGrid},
    {key:"Productos",count:products.length,Icon:ShoppingBag},
    {key:"Negocios",count:businesses.length,Icon:Store},
    {key:"Servicios",count:services.length,Icon:BriefcaseBusiness}
  ];
  return <section id="offers" className={s.results}>
    <div className={s.header}>
      <div className={s.row}>
        <span className={s.label}><Search size={15} aria-hidden/> Resultados para</span>
        <Link className={s.clear} href="/" scroll><X size={16} aria-hidden/>Limpiar</Link>
      </div>
      <h2>{query}</h2>
      {located&&<label className={s.area}><MapPin size={17} aria-hidden/>Productos y negocios
        <select aria-label="Radio de productos y negocios" value={radius} onChange={e=>onRadius(Number(e.target.value))}>
          {Array.from(new Set([1000,3000,5000,10000,25000,radius,0])).map(n=><option key={n} value={n}>{n?n/1000+" km":"Sin límite"}</option>)}
        </select>
      </label>}
    </div>
    {loading?<p className={s.note} role="status">Buscando…</p>:error?<p role="alert" className={s.note}>{error} <button onClick={retry}>Reintentar</button></p>:<>
      {notice&&<p className={s.note}>{notice}</p>}
      {approximate&&<p className={s.note}>Sin coincidencias exactas. Te mostramos resultados similares.</p>}
      {total===0?<div className={s.empty}><h3>No encontramos coincidencias</h3><p>Probá con otra palabra o pedí ofertas a los comercios.</p>
        <Link href={"/busquedas?nuevo=1&q="+encodeURIComponent(query)}>Crear un aviso en Estoy buscando →</Link></div>:<>
        <div className={s.tabs} role="group" aria-label="Tipo de resultado">
          {groups.map(({key,count,Icon})=><button key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>
            <span><Icon size={18} aria-hidden/><b>{count}</b></span>{key}
          </button>)}
        </div>
        {show("Productos")&&products.length>0&&<>
          <div className={s.tools}>
            <select aria-label="Ordenar productos" value={order} onChange={e=>setOrder(e.target.value)}>
              <option value="relevance">Más relevantes</option><option value="asc">Menor precio</option><option value="desc">Mayor precio</option>
              {located&&<option value="near">Más cercanos</option>}
            </select>
            <button aria-expanded={filters} aria-controls="catalog-filters" onClick={()=>setFilters(!filters)}>
              <SlidersHorizontal size={17} aria-hidden/>Filtros{active>0&&<b>{active}</b>}
            </button>
          </div>
          <div className={s.filters} id="catalog-filters" hidden={!filters}>
            <label>Hasta $ <input aria-label="Precio máximo en pesos" type="number" inputMode="numeric" min="0" value={max} onChange={e=>setMax(e.target.value)}/></label>
            <label><input type="checkbox" checked={sale} onChange={e=>setSale(e.target.checked)}/> Con descuento</label>
            {active>0&&<button onClick={()=>{setMax("");setSale(false)}}>Quitar filtros</button>}
          </div>
          <h3 className={s.heading}>Productos <span>{filtered.length}</span></h3>
          {filtered.length?<div className="products-grid">{filtered.map(card)}</div>:<p className={s.note}>No hay productos con esos filtros.</p>}
        </>}
        {show("Negocios")&&businesses.length>0&&<><h3 className={s.heading}>Negocios <span>{businesses.length}</span></h3>
          <div className={s.grid}>{businesses.map(b=><article key={b._id}>
            <div className={s.identity}>
              {b.logo?<MarketImage src={b.logo} loading="lazy" alt=""/>:<Store size={24} aria-hidden/>}
              <div><strong>{b.name}</strong><OfficialBadge businessId={b._id}/><small>{[b.city,b.distanceLabel].filter(Boolean).join(" · ")}</small></div>
            </div>
            <StoreLink aria-label={"Entrar a la tienda de "+b.name} href={"/negocio/"+b._id}><StoreAction/></StoreLink><OfficialBusinessLink businessId={b._id}/>
          </article>)}</div></>}
        {show("Servicios")&&services.length>0&&<><h3 className={s.heading}>Servicios <span>{services.length}</span></h3>
          <div className={s.grid}>{services.map(p=><article key={p._id}>
            <div className={s.identity}><BriefcaseBusiness size={24} aria-hidden/><div><strong>{p.displayName}</strong><ProfessionalIdentityBadge id={p._id}/><small>{p.headline||p.trades?.join(" · ")}</small></div></div>
            <Link className={s.profile} href={"/servicios/"+p._id}>Ver perfil</Link>
          </article>)}</div></>}
        {tab!=="Todo"&&!groups.find(g=>g.key===tab)?.count&&<p className={s.note}>Sin coincidencias en esta sección. <button onClick={()=>setTab("Todo")}>Ver todo</button></p>}
      </>}
    </>}
  </section>;
}
