"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import LodgingIcon from "./LodgingIcon";
import { GraduationCap, MapPin, Heart, Search, BriefcaseBusiness, SlidersHorizontal } from "lucide-react";
import {useAuth} from "../context/authContext";
import {useNearbyLocation} from "../hooks/useNearbyLocation";
import {lodgingFetch,lodgingConfig,type Lodging,type LodgingConfig,type LodgingResult} from "../lib/lodging";
import HospedajeCard from "./HospedajeCard";
const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
export default function HospedajeDirectory({config:initial,title,initialInstitution="",initialStudent=true,initialQuery=""}:{config:LodgingConfig;title:string;initialInstitution?:string;initialStudent?:boolean;initialQuery?:string}){
 const {user}=useAuth();
 const [config,setConfig]=useState(initial);
 const [student,setStudent]=useState(initialStudent),[q,setQ]=useState(initialQuery),[search,setSearch]=useState(initialQuery),[institution,setInstitution]=useState(initialInstitution),[sort,setSort]=useState("auto"),[unit,setUnit]=useState(""),[type,setType]=useState(""),[maxPrice,setMaxPrice]=useState(""),[minRating,setMinRating]=useState(""),[items,setItems]=useState<Lodging[]>([]),[favorites,setFavorites]=useState<string[]>([]),[onlyFavorites,setOnlyFavorites]=useState(false),[paging,setPaging]=useState({key:"",page:0,alternatives:false}),[more,setMore]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[resultRef,setResultRef]=useState<LodgingResult["institution"]>(null),[resultSort,setResultSort]=useState("recommended"),[alternatives,setAlternatives]=useState(false);
 const gps=useNearbyLocation(!!user?.locationEnabled);
 const lat=gps.status==="ok"?gps.lat?.toFixed(4):undefined,lng=gps.status==="ok"?gps.lng?.toFixed(4):undefined;
 const hasLocation=!!(lat&&lng);
 const storageKey="rm-lodging-favorites:"+(user?.id||"guest");
 useEffect(()=>{try{const value=JSON.parse(localStorage.getItem(storageKey)||"[]");setFavorites(Array.isArray(value)?value.filter(x=>typeof x==="string").slice(0,80):[]);}catch{setFavorites([]);}},[storageKey]);
 function favorite(id:string){const next=favorites.includes(id)?favorites.filter(x=>x!==id):[id,...favorites].slice(0,80);setFavorites(next);localStorage.setItem(storageKey,JSON.stringify(next));}
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==="visible")void lodgingConfig().then(setConfig).catch(()=>{});};window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);const timer=window.setInterval(refresh,30000);return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);window.clearInterval(timer);};},[]);
 const favoritesKey=onlyFavorites?favorites.join(","):"";
 const queryKey=JSON.stringify([search,student,institution,institution?null:lat,institution?null:lng,sort,unit,type,maxPrice,minRating,onlyFavorites,favoritesKey]);
 const page=paging.key===queryKey? paging.page:0;
 const alternativePage=paging.key===queryKey&&paging.page>0&&paging.alternatives;
 function setPage(next:number){setPaging({key:queryKey,page:next,alternatives:next>0&&alternatives});}
 useEffect(()=>{
  if(!config.active||onlyFavorites&&!favoritesKey){setItems([]);setMore(false);setLoading(false);setAlternatives(false);return;}
  const controller=new AbortController();setLoading(true);setError("");
  const p=new URLSearchParams({q:onlyFavorites?"":search,student:student?"1":"0",page:String(page)});
  if(onlyFavorites)p.set("sort","recommended");else if(sort!=="auto"&&(sort!=="nearest"||hasLocation||institution||search))p.set("sort",sort);
  if(institution&&!onlyFavorites)p.set("institution",institution);else if(lat&&lng&&!onlyFavorites){p.set("lat",lat);p.set("lng",lng);}
  if(type&&!onlyFavorites)p.set("type",type);if(unit&&!onlyFavorites)p.set("unit",unit);if(unit&&maxPrice&&!onlyFavorites)p.set("maxPrice",maxPrice);if(minRating&&!onlyFavorites)p.set("minRating",minRating);if(onlyFavorites)p.set("ids",favoritesKey);
  if(alternativePage&&!onlyFavorites)p.set("alternatives","1");
  lodgingFetch<LodgingResult>("/lodging?"+p,{signal:controller.signal}).then(result=>{if(!controller.signal.aborted){setItems(result.items);setMore(result.more);setResultRef(result.institution);setResultSort(result.sort||(p.get("sort")||"recommended"));setAlternatives(!!result.alternatives);}}).catch(e=>{if(!controller.signal.aborted){setItems([]);setMore(false);setError(e.message);}}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[config.active,queryKey,page,alternativePage]);
 function chooseInstitution(slug:string){setInstitution(slug);setSearch("");setQ("");setSort("auto");setOnlyFavorites(false);}
 function locate(){setInstitution("");setSearch("");setQ("");setSort("auto");setOnlyFavorites(false);gps.request();}
 function resetFilters(){setType("");setUnit("");setMaxPrice("");setMinRating("");setSearch("");setQ("");setSort("auto");setOnlyFavorites(false);}
 const ref=resultRef?.name;
 const geoError=gps.status==="denied"?"La ubicación está bloqueada. Elegí una facultad o habilitá el permiso en tu dispositivo.":gps.status==="error"?"No pudimos obtener la ubicación. Elegí una facultad o reintentá.":"";
 if(!config.active)return <section className="rm-lodging mx-auto max-w-xl px-4 py-12 text-center"><h1 className="text-2xl font-bold">Hospedaje no disponible</h1><Link href="/" className="text-orange-700">Volver a Inicio</Link></section>;
 return <div className="rm-lodging ld-directory mx-auto max-w-6xl px-4 pb-24 pt-5 text-slate-900 sm:px-6">
  <header className="rm-lodging-hero rounded-3xl border border-orange-200 bg-white p-5 shadow-sm sm:p-8">
   <div className="flex flex-wrap items-center justify-between gap-2"><span className="inline-flex items-center gap-2 text-sm font-bold text-[#EA580C]"><LodgingIcon size={20}/> Hospedaje</span><Link href="/hospedaje/gestion" className="rounded-lg border border-orange-300 bg-white px-3 py-2 text-sm font-bold text-orange-800">Inscribir alojamiento</Link></div>
   <h1 className="mt-2 text-3xl font-extrabold leading-tight text-[#12344d] sm:text-4xl">{title}</h1>
   <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-700">Si venís del interior o de las localidades cercanas para estudiar, encontrá un lugar donde empezar tu nueva etapa. También hay opciones para trabajar o visitar Rosario.</p>
   <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
    <button onClick={()=>{setStudent(true);setOnlyFavorites(false);}} aria-pressed={student} className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border px-3 py-3 font-bold ${student?"border-[#EA580C] bg-orange-50 text-orange-900":"border-slate-200 bg-white text-slate-700"}`}><GraduationCap size={24}/> Modo Estudiante</button>
    <button onClick={()=>{setStudent(false);setOnlyFavorites(false);}} aria-pressed={!student} className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border px-3 py-3 font-bold ${!student?"border-[#EA580C] bg-orange-50 text-orange-900":"border-slate-200 bg-white text-slate-700"}`}><BriefcaseBusiness size={22}/> Trabajo y estadías</button>
   </div>
   <form className="mt-5 ld-search-form" onSubmit={e=>{e.preventDefault();const normalized=q.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();const match=config.institutions.find(i=>[i.name,i.slug,...i.aliases].some(v=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()===normalized));if(match){chooseInstitution(match.slug);setQ(match.name);}else{setSearch(q.trim());setSort("auto");}setOnlyFavorites(false);}}>
    <input className={field} aria-label="Buscar hospedaje" placeholder="Nombre, barrio, facultad o tipo" value={q} onChange={e=>setQ(e.target.value)}/><button type="submit" className="flex min-h-11 items-center gap-1 rounded-xl bg-[#EA580C] px-3 font-bold text-white"><Search size={19}/><span className="ld-search-label">Buscar</span></button>
   </form>
   <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
    <label className="grid min-w-0 gap-1 text-sm font-semibold">¿Dónde vas a estudiar?<select className={field} value={institution} onChange={e=>chooseInstitution(e.target.value)}><option value="">Elegí una facultad o colegio</option>{config.institutions.map(i=><option key={i.slug} value={i.slug}>{i.name}</option>)}</select></label>
    <button className="flex min-h-11 self-end items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold text-[#12344d]" onClick={locate}><MapPin size={18}/>{hasLocation&&!institution?"Mi ubicación activa":gps.status==="loading"?"Buscando ubicación…":"Usar mi ubicación"}</button>
   </div>{geoError&&<p role="status" className="mt-2 text-sm text-red-800">{geoError}</p>}
   <p className="mt-3 text-xs text-slate-600">Mostramos todos los alojamientos aprobados, sin límite de distancia. Las distancias son en línea recta desde tu ubicación o la institución elegida.</p>
  </header>
  <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
   <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-bold text-[#12344d]"><SlidersHorizontal size={19}/> Filtros</h2><button onClick={()=>{setOnlyFavorites(!onlyFavorites);}} aria-pressed={onlyFavorites} className="flex min-h-10 items-center gap-2 rounded-xl border border-orange-300 px-3 text-sm font-bold text-orange-800"><Heart size={18} fill={onlyFavorites?"currentColor":"none"}/> Favoritos ({favorites.length})</button></div>
   {!onlyFavorites&&<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <label className="grid gap-1 text-sm font-semibold">Tipo<select value={type} onChange={e=>setType(e.target.value)} className={field}><option value="">Todos</option>{config.subcategories.map(x=><option key={x.slug} value={x.slug}>{x.name}</option>)}</select></label>
    <label className="grid gap-1 text-sm font-semibold">Precio<select value={unit} className={field} onChange={e=>{setUnit(e.target.value);if(!e.target.value&&sort==="price")setSort("auto");}}><option value="">Mes o noche</option><option value="month">Por mes</option><option value="night">Por noche</option></select></label>
    <label className="grid gap-1 text-sm font-semibold">Presupuesto máximo ($)<input className={field} type="number" min="1" disabled={!unit} value={maxPrice} onChange={e=>setMaxPrice(e.target.value)} placeholder="Elegí mes o noche"/></label>
    <label className="grid gap-1 text-sm font-semibold">Valoración<select value={minRating} className={field} onChange={e=>setMinRating(e.target.value)}><option value="">Todas</option><option value="3">3 estrellas o más</option><option value="4">4 estrellas o más</option><option value="5">5 estrellas</option></select></label>
    <label className="grid gap-1 text-sm font-semibold">Ordenar por<select value={sort} className={field} onChange={e=>{if(e.target.value==="price"&&!unit)setUnit(student?"month":"night");setSort(e.target.value);}}><option value="auto">{hasLocation||institution||resultRef?"Más cercanos (automático)":"Automático · activá ubicación"}</option><option value="recommended">Recomendados</option><option value="nearest" disabled={!hasLocation&&!institution&&!resultRef}>Más cercanos</option><option value="rating">Mejor puntuados</option><option value="price">Menor precio</option></select></label>
   </div>}
   {!onlyFavorites&&(type||unit||maxPrice||minRating||search)&&<button onClick={resetFilters} className="ld-reset mt-3">Limpiar filtros de búsqueda</button>}
  </section>
  <section className="mt-6" id="lodging-results"><h2 className="mb-3 text-2xl font-bold text-[#12344d]">{onlyFavorites?"Hospedajes guardados":alternatives?"Otros hospedajes disponibles":resultSort==="recommended"?"Recomendados":resultSort==="nearest"?"Más cercanos":"Resultados"}</h2>
   {!loading&&!error&&!onlyFavorites&&items.length>0&&<div className="ld-result-summary">{alternatives?<><strong>No encontramos una coincidencia exacta.</strong><p>Te sugerimos otros alojamientos aprobados. Consultá el tipo, precio y condiciones de cada uno.</p></>:<strong>{resultSort==="nearest"?"Del más cercano al más lejano":"Alojamientos aprobados"}</strong>}{resultSort==="nearest"&&<p>Referencia: {ref||"tu ubicación actual"}. Sin límite de distancia.</p>}</div>}
   {loading?<p role="status" className="py-10 text-center text-slate-600">Buscando alojamientos…</p>:error?<p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>:!items.length?<div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><LodgingIcon className="mx-auto mb-3 text-[#EA580C]" size={36}/><h3 className="font-bold">{onlyFavorites?"Todavía no hay favoritos disponibles":"No encontramos alojamientos"}</h3><p className="mt-2 text-sm text-slate-600">{onlyFavorites?"Guardá los alojamientos que te interesen.":"Por el momento no hay otros alojamientos aprobados y publicados."}</p></div>:<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(item=><HospedajeCard key={item._id} item={item} typeName={config.subcategories.find(x=>x.slug===item.subtype)?.name||item.subtype} favorite={favorites.includes(item._id)} onFavorite={()=>favorite(item._id)} reference={ref}/>)}</div>}
   {!loading&&(page>0||more)&&<div className="mt-4 ld-page-nav"><button disabled={!page} onClick={()=>setPage(page-1)} className="rounded-xl border px-4 py-2 disabled:opacity-50">Anterior</button><span>Página {page+1}</span><button disabled={!more} onClick={()=>setPage(page+1)} className="rounded-xl border px-4 py-2 disabled:opacity-50">Siguiente</button></div>}
  </section>
  <section className="mt-8 rounded-2xl bg-orange-50 p-5"><h2 className="text-lg font-bold text-[#12344d]">Antes de mudarte</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-800"><li>Consultá el precio mensual, depósito, servicios incluidos y reglas de convivencia.</li><li>Visitá el lugar con tu familia o una persona de confianza antes de entregar dinero.</li><li>Confirmá condiciones y disponibilidad directamente con el alojamiento.</li></ul><p className="mt-3 text-sm font-semibold">Rosario Market facilita el contacto; no cobra reservas ni comisiones.</p></section>
  <p className="mt-3 text-xs text-slate-500">Referencias educativas: <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> y GeoNames.</p>
  <div className="mt-4 flex flex-wrap gap-3"><Link href="/hospedaje/gestion" className="rounded-xl bg-[#EA580C] px-4 py-3 font-bold text-white">Inscribir mi hospedaje</Link>{user&&<Link href="/hospedaje/solicitudes" className="rounded-xl border border-orange-300 px-4 py-3 font-semibold text-orange-800">Mis solicitudes</Link>}</div>
 </div>
}

