"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import LodgingIcon from "./LodgingIcon";
import { GraduationCap, Heart, Search, Building2, SlidersHorizontal, ChevronDown } from "lucide-react";
import {useLodgingFavorites} from "../hooks/useLodgingFavorites";
import {generalLodgingSeo} from "../lib/hospedajeSeo";
import LodgingDestinationPicker from "./LodgingDestinationPicker";
import {lodgingFetch,lodgingConfig,type Lodging,type LodgingConfig,type LodgingResult,type DestinationChoice,type LodgingReference} from "../lib/lodging";
import LodgingSectionTabs from "./LodgingSectionTabs";
import HospedajeCard from "./HospedajeCard";
const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
export default function HospedajeDirectory({config:initial,title,initialInstitution="",initialStudent=false,initialQuery=""}:{config:LodgingConfig;title:string;initialInstitution?:string;initialStudent?:boolean;initialQuery?:string}){
 const [config,setConfig]=useState(initial);
 const [student,setStudent]=useState(initialStudent),[q,setQ]=useState(initialQuery),[search,setSearch]=useState(initialQuery),[destination,setDestination]=useState<DestinationChoice|null>(()=>{const i=initial.institutions.find(i=>i.slug===initialInstitution);return i?{kind:"institution",slug:i.slug,label:i.name}:null;}),[sort,setSort]=useState("auto"),[unit,setUnit]=useState(""),[type,setType]=useState(""),[maxPrice,setMaxPrice]=useState(""),[minRating,setMinRating]=useState(""),[items,setItems]=useState<Lodging[]>([]),[onlyFavorites,setOnlyFavorites]=useState(false),[paging,setPaging]=useState({key:"",page:0,alternatives:false}),[more,setMore]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[resultRef,setResultRef]=useState<LodgingReference|null>(null),[resultSort,setResultSort]=useState("recommended"),[alternatives,setAlternatives]=useState(false),[filtersOpen,setFiltersOpen]=useState(false);
 const {favorites,toggle:favorite,ready:favoritesReady,error:favoritesError}=useLodgingFavorites();
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==="visible")void lodgingConfig().then(setConfig).catch(()=>{});};window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);const timer=window.setInterval(refresh,30000);return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);window.clearInterval(timer);};},[]);
 const favoritesKey=onlyFavorites?favorites.join(","):"";
 const queryKey=JSON.stringify([search,student,destination,sort,unit,type,maxPrice,minRating,onlyFavorites,favoritesKey]);
 const page=paging.key===queryKey? paging.page:0;
 const alternativePage=paging.key===queryKey&&paging.page>0&&paging.alternatives;
 function setPage(next:number){setPaging({key:queryKey,page:next,alternatives:next>0&&alternatives});}
 useEffect(()=>{
  if(!config.active||onlyFavorites&&!favoritesKey){setItems([]);setMore(false);setLoading(false);setAlternatives(false);setResultRef(null);setError("");return;}
  const controller=new AbortController();setLoading(true);setError("");
  const p=new URLSearchParams({q:onlyFavorites?"":search,student:student?"1":"0",page:String(page)});
  if(onlyFavorites)p.set("sort","recommended");else if(sort!=="auto")p.set("sort",sort);
  if(destination&&!onlyFavorites){if(destination.kind==="institution")p.set("institution",destination.slug);else if(destination.kind==="group")p.set("group",destination.slug);else {p.set("destinationLat",String(destination.lat));p.set("destinationLng",String(destination.lng));p.set("destinationLabel",destination.label);}}
  if(type&&!onlyFavorites)p.set("type",type);if(unit&&!onlyFavorites)p.set("unit",unit);if(unit&&maxPrice&&!onlyFavorites)p.set("maxPrice",maxPrice);if(minRating&&!onlyFavorites)p.set("minRating",minRating);if(onlyFavorites)p.set("ids",favoritesKey);
  if(alternativePage&&!onlyFavorites)p.set("alternatives","1");
  lodgingFetch<LodgingResult>("/lodging?"+p,{signal:controller.signal}).then(result=>{if(!controller.signal.aborted){setItems(result.items);setMore(result.more);setResultRef(result.reference||null);setResultSort(result.sort||(p.get("sort")||"recommended"));setAlternatives(!!result.alternatives);}}).catch(e=>{if(!controller.signal.aborted){setItems([]);setMore(false);setError(e.message);}}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[config.active,queryKey,page,alternativePage]);
 function chooseDestination(next:DestinationChoice|null){setDestination(next);setSort("auto");setOnlyFavorites(false);setSearch("");setQ("");}
 function changeMode(next:boolean){if(student===next)return;setStudent(next);setSort("auto");setOnlyFavorites(false);setSearch("");setQ("");if(destination?.kind!=="address")setDestination(null);if(!next){setType("");setUnit("");setMaxPrice("");setMinRating("");}}
 function resetFilters(){setType("");setUnit("");setMaxPrice("");setMinRating("");setSearch("");setQ("");setSort("auto");setOnlyFavorites(false);}
 const ref=resultRef?.label;
 const hasFilters=Boolean(type||unit||maxPrice||minRating||search||sort!=="auto");
 if(!config.active)return <section className="rm-lodging mx-auto max-w-xl px-4 py-12 text-center"><h1 className="text-2xl font-bold">Hospedaje no disponible</h1><Link href="/" className="text-orange-700">Volver a Inicio</Link></section>;
 return <div className="rm-lodging ld-directory mx-auto max-w-6xl px-4 pb-24 pt-5 text-slate-900 sm:px-6">
  <LodgingSectionTabs active="directory"/>
  <header className="rm-lodging-hero ld-compact-hero rounded-2xl border border-orange-200 bg-white p-4 shadow-sm">
   <h1 className="text-2xl font-extrabold leading-tight text-[#12344d]">{student?title:generalLodgingSeo.title}</h1>
   <div className="ld-mode-switch" aria-label="Tipo de búsqueda">
    <button type="button" onClick={()=>changeMode(false)} aria-pressed={!student}><Building2 size={19}/> General</button>
    <button type="button" onClick={()=>changeMode(true)} aria-pressed={student}><GraduationCap size={21}/> Estudiante</button>
   </div>
   <LodgingDestinationPicker key={student?"study":"work"} config={config} student={student} value={destination} onChange={chooseDestination}/>
   {student&&!onlyFavorites&&!loading&&resultRef&&resultRef.mode!=="saved"&&resultRef.institutions.length>0&&(destination||search)&&<div className="mt-3 rounded-xl border border-slate-200 bg-white p-3"><p className="text-sm font-bold text-[#12344d]">Instituciones de referencia</p><div className="mt-2 flex flex-wrap gap-2">{resultRef.institutions.map(i=><button type="button" key={i.slug} onClick={()=>chooseDestination({kind:"institution",slug:i.slug,label:i.name})} className="ld-campus-choice">{i.name}</button>)}</div><p className="mt-2 text-xs text-slate-600">Elegí una para ordenar todos los hospedajes por su distancia a esa institución.</p></div>}
  </header>
  <section className="ld-browse-tools" aria-label="Opciones de hospedajes">
   <div className="ld-browse-toolbar"><button type="button" onClick={()=>{setFiltersOpen(!filtersOpen);setOnlyFavorites(false);}} aria-expanded={filtersOpen&&!onlyFavorites} aria-controls="ld-advanced-filters"><SlidersHorizontal size={18}/> Filtros{hasFilters?" · activos":""}<ChevronDown size={16} className={filtersOpen&&!onlyFavorites?"ld-chevron-open":""}/></button><button type="button" disabled={!favoritesReady} onClick={()=>{setOnlyFavorites(!onlyFavorites);setFiltersOpen(false);}} aria-pressed={onlyFavorites}><Heart size={18} fill={onlyFavorites?"currentColor":"none"}/> Guardados ({favorites.length})</button></div>
   {favoritesError&&<p className="text-sm text-orange-800 mt-2" role="status">{favoritesError}</p>}
   {!onlyFavorites&&search&&!filtersOpen&&<p className="text-sm text-slate-600 mt-2">Búsqueda: {search}</p>}
   {!onlyFavorites&&filtersOpen&&<div id="ld-advanced-filters" className="ld-advanced-filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <form className="ld-search-form ld-filter-name" onSubmit={e=>{e.preventDefault();setSearch(q.trim());setSort("auto");}}><input className={field} aria-label="Buscar hospedaje" placeholder="Nombre, barrio o tipo" value={q} onChange={e=>setQ(e.target.value)}/><button type="submit" className="flex min-h-11 items-center gap-1 rounded-xl bg-[#EA580C] px-3 font-bold text-white"><Search size={19}/> Buscar</button></form>
    <label className="grid gap-1 text-sm font-semibold">Tipo<select value={type} onChange={e=>setType(e.target.value)} className={field}><option value="">Todos</option>{config.subcategories.map(x=><option key={x.slug} value={x.slug}>{x.name}</option>)}</select></label>
    <label className="grid gap-1 text-sm font-semibold">Precio<select value={unit} className={field} onChange={e=>{setUnit(e.target.value);if(!e.target.value&&sort==="price")setSort("auto");}}><option value="">Mes o noche</option><option value="month">Por mes</option><option value="night">Por noche</option></select></label>
    <label className="grid gap-1 text-sm font-semibold">Presupuesto máximo ($)<input className={field} type="number" min="1" disabled={!unit} value={maxPrice} onChange={e=>setMaxPrice(e.target.value)} placeholder="Elegí mes o noche"/></label>
    <label className="grid gap-1 text-sm font-semibold">Valoración<select value={minRating} className={field} onChange={e=>setMinRating(e.target.value)}><option value="">Todas</option><option value="3">3 estrellas o más</option><option value="4">4 estrellas o más</option><option value="5">5 estrellas</option></select></label>
    <label className="grid gap-1 text-sm font-semibold">Ordenar por<select value={sort} className={field} onChange={e=>{if(e.target.value==="price"&&!unit)setUnit(student?"month":"night");setSort(e.target.value);}}><option value="auto">{student||destination?"Más cercanos (automático)":"Recomendados (automático)"}</option><option value="recommended">Recomendados</option><option value="nearest" disabled={!student&&!destination}>Más cercanos</option><option value="rating">Mejor puntuados</option><option value="price">Menor precio</option></select></label>
    {hasFilters&&<button type="button" onClick={resetFilters} className="ld-reset">Limpiar filtros</button>}
    <button type="button" onClick={()=>{setSearch(q.trim());setFiltersOpen(false);}} className="ld-apply-filters">Ver hospedajes</button>
   </div>}
  </section>
  <section className="mt-4" id="lodging-results"><h2 className="mb-3 text-xl font-bold text-[#12344d]">{onlyFavorites?"Hospedajes guardados":alternatives?"Otros hospedajes disponibles":resultSort==="nearest"?"Más cercanos a tu destino":"Hospedajes disponibles"}</h2>
   {!loading&&!error&&!onlyFavorites&&items.length>0&&(alternatives||resultSort==="nearest")&&<div className="ld-result-summary">{alternatives?<p>No encontramos una coincidencia exacta. Te mostramos otros alojamientos aprobados.</p>:<strong>Del más cercano al más lejano</strong>}{resultSort==="nearest"&&<p>Desde {ref||"instituciones educativas de Rosario"} · distancia en línea recta.</p>}</div>}
   {loading?<p role="status" className="py-10 text-center text-slate-600">Buscando alojamientos…</p>:error?<p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>:!items.length?<div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><LodgingIcon className="mx-auto mb-3 text-[#EA580C]" size={36}/><h3 className="font-bold">{onlyFavorites?"Todavía no hay favoritos disponibles":"No encontramos alojamientos"}</h3><p className="mt-2 text-sm text-slate-600">{onlyFavorites?"Guardá los alojamientos que te interesen.":"Por el momento no hay otros alojamientos aprobados y publicados."}</p></div>:<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(item=><HospedajeCard key={item._id} item={item} typeName={config.subcategories.find(x=>x.slug===item.subtype)?.name||item.subtype} favorite={favorites.includes(item._id)} onFavorite={()=>favorite(item._id)} reference={item.distanceReference||ref} showInstitutions={student}/>)}</div>}
   {!loading&&(page>0||more)&&<div className="mt-4 ld-page-nav"><button disabled={!page} onClick={()=>setPage(page-1)} className="rounded-xl border px-4 py-2 disabled:opacity-50">Anterior</button><span>Página {page+1}</span><button disabled={!more} onClick={()=>setPage(page+1)} className="rounded-xl border px-4 py-2 disabled:opacity-50">Siguiente</button></div>}
  </section>
  <section className="mt-8 rounded-2xl bg-orange-50 p-5"><h2 className="text-lg font-bold text-[#12344d]">Antes de mudarte</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-800"><li>Consultá el precio mensual, depósito, servicios incluidos y reglas de convivencia.</li><li>Visitá el lugar con tu familia o una persona de confianza antes de entregar dinero.</li><li>Confirmá condiciones y disponibilidad directamente con el alojamiento.</li></ul><p className="mt-3 text-sm font-semibold">Rosario Market facilita el contacto; no cobra reservas ni comisiones.</p></section>
  <p className="mt-3 text-xs text-slate-500">Referencias educativas: <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> y GeoNames.</p>
  <div className="mt-4 flex flex-wrap gap-3"><Link href="/hospedaje/gestion" className="rounded-xl bg-[#EA580C] px-4 py-3 font-bold text-white">Inscribir mi hospedaje</Link></div>
 </div>
}

