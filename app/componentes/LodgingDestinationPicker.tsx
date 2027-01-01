"use client";
import {useEffect,useRef,useState} from "react";
import {MapPin,Search,X} from "lucide-react";
import {lodgingFetch,type LodgingConfig,type DestinationChoice} from "../lib/lodging";

type Place={label?:string;address?:string;placeId?:string;lat?:number;lng?:number};
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const field="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900";
export default function LodgingDestinationPicker({config,student,value,onChange}:{config:LodgingConfig;student:boolean;value:DestinationChoice|null;onChange:(v:DestinationChoice|null)=>void}){
 const [query,setQuery]=useState(""),[options,setOptions]=useState<Place[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 function cancel(){request.current?.abort();setBusy(false);setOptions([]);setError("");}
 function choose(choice:DestinationChoice){cancel();onChange(choice);setQuery("");}
 async function search(){
  cancel();const q=query.trim();
  if(q.length<3){setError("Ingresá una dirección, esquina o lugar de destino.");return;}
  const term=normalize(q).replace(/ rosario(?: santa fe)?(?: argentina)?$/,"");
  const inst=config.institutions.find(i=>[i.slug,i.name,i.address,...i.aliases].some(a=>normalize(a)===term));
  const group=config.groups?.find(g=>[g.slug,g.name,...g.aliases].some(a=>normalize(a)===term));
  if(inst){choose(student?{kind:"institution",slug:inst.slug,label:inst.name}:{kind:"address",label:inst.name,lat:inst.lat,lng:inst.lng});return;}
  if(student&&group){choose({kind:"group",slug:group.slug,label:group.name});return;}
  const controller=new AbortController();request.current=controller;setBusy(true);
  try{
   // Explicit destination search, biased to Rosario; never uses the visitor's position.
   const text=q;
   const list=await lodgingFetch<Place[]>("/business/geocode?"+new URLSearchParams({q:text,lat:"-32.95",lng:"-60.66"}),{signal:controller.signal});
   if(controller.signal.aborted)return;
   const matches=Array.isArray(list)?list.filter(x=>Boolean(x.placeId||Number.isFinite(x.lat)&&Number.isFinite(x.lng))).slice(0,6):[];
   setOptions(matches);if(!matches.length)setError("No encontramos esa dirección. Probá con calle, altura y localidad, o una esquina.");
  }catch{if(!controller.signal.aborted)setError(student?"No pudimos buscar la dirección. Reintentá o elegí una institución de la lista.":"No pudimos buscar la dirección. Reintentá en unos instantes.");}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 async function select(item:Place){
  cancel();const controller=new AbortController();request.current=controller;setBusy(true);
  try{
   const resolved=item.placeId?(await lodgingFetch<Place[]>("/business/geocode?"+new URLSearchParams({placeId:item.placeId}),{signal:controller.signal}))[0]:item;
   if(controller.signal.aborted)return;
   if(!resolved||typeof resolved.lat!=="number"||typeof resolved.lng!=="number"||!Number.isFinite(resolved.lat)||!Number.isFinite(resolved.lng))throw Error("No pudimos ubicar ese punto. Buscá otra dirección.");
   if(Math.abs(resolved.lat)>90||Math.abs(resolved.lng)>180||(resolved.lat===0&&resolved.lng===0))throw Error("Elegí un punto válido.");
   const label=resolved.address||resolved.label||item.label;if(!label)throw Error("No pudimos confirmar la dirección.");
   choose({kind:"address",label,lat:resolved.lat,lng:resolved.lng});
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"No pudimos confirmar la dirección.")}
  finally{if(!controller.signal.aborted)setBusy(false);}
 }
 return <section className="ld-destination mt-5 grid gap-3 rounded-2xl border border-orange-200 bg-white p-3 sm:p-4">
  <h2 className="flex items-center gap-2 text-lg font-bold text-[#12344d]"><MapPin size={21} className="shrink-0 text-[#EA580C]"/>{student?"¿Dónde vas a estudiar?":"¿A dónde vas?"}</h2>
  {value?<div className="ld-destination-selected"><div><small>Destino elegido</small><strong>{value.label}</strong></div><button type="button" className="ld-destination-change" onClick={()=>{cancel();onChange(null);setQuery("");}}><X size={17}/> Cambiar</button></div>:<>
   <p className="text-sm text-slate-600">{student?"Buscá una universidad, facultad, calle y altura o esquina.":"Ingresá la dirección de tu trabajo, visita o actividad para encontrar alojamientos cerca."}</p>
   <form className="ld-search-form" onSubmit={e=>{e.preventDefault();void search();}}>
    <input aria-label="Buscar destino" className={field} placeholder={student?"Ej.: UNR, Francia y Santa Fe":"Ej.: Córdoba 1200, Rosario"} value={query} maxLength={150} onChange={e=>{cancel();setQuery(e.target.value);}}/>
    <button disabled={busy} type="submit" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-3 font-bold text-white"><Search size={18}/><span>{busy?"Buscando…":"Buscar destino"}</span></button>
   </form>
   {options.length>0&&<div aria-label="Direcciones encontradas" className="grid gap-2">{options.map((item,i)=><button key={item.placeId||i} type="button" onClick={()=>void select(item)} className="ld-destination-option"><MapPin size={18} className="shrink-0 text-[#EA580C]"/><span>{item.label||item.address||"Elegir punto"}</span></button>)}</div>}
   {student&&<label className="grid min-w-0 gap-1 text-sm font-semibold">O elegí una institución<select className={field} value="" onChange={e=>{const i=config.institutions.find(x=>x.slug===e.target.value);const g=config.groups?.find(x=>x.slug===e.target.value);if(i)choose({kind:"institution",slug:i.slug,label:i.name});else if(g)choose({kind:"group",slug:g.slug,label:g.name});}}><option value="">Universidades, facultades y colegios</option>{config.groups?.map(g=><option key={g.slug} value={g.slug}>{g.name}</option>)}{config.institutions.map(i=><option key={i.slug} value={i.slug}>{i.name}</option>)}</select></label>}
  </>}
  {error&&<p role="status" className="rounded-xl bg-orange-50 p-3 text-sm font-medium text-orange-900">{error}</p>}
  <p className="text-xs text-slate-600">Calculamos desde el hospedaje hasta tu destino, no desde tu ubicación actual.</p>
 </section>;
}
