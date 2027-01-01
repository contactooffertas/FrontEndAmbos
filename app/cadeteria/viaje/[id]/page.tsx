"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {useParams,useRouter} from "next/navigation";
import {ArrowLeft,Camera,CheckCircle2,MapPin,Navigation,Package,Star,ShieldCheck,LocateFixed,RefreshCw} from "lucide-react";
import {useAuth} from "../../../context/authContext";
import {courier,courierMoney,imageFile,post,type TripTracking,type Coordinates,type CourierReview,type SenderReputation} from "../../../lib/courier";
import {bothRated,isStreetRoute,remainingRoad} from "../../../lib/courierMap";
import {PrivateImage} from "../../../componentes/CourierUI";

function loadMap(){
 return new Promise<any>((resolve,reject)=>{
  const w=window as unknown as {L?:any};if(w.L)return resolve(w.L);
  if(!document.querySelector('link[data-rm-leaflet]')){const link=document.createElement("link");link.rel="stylesheet";link.href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";link.dataset.rmLeaflet="1";document.head.appendChild(link);}
  let script=document.querySelector<HTMLScriptElement>('script[data-rm-leaflet]');
  if(!script){script=document.createElement("script");script.src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";script.dataset.rmLeaflet="1";document.head.appendChild(script);}
  script.addEventListener("load",()=>resolve(w.L),{once:true});script.addEventListener("error",()=>{script?.remove();reject(Error("No pudimos cargar el mapa."));},{once:true});
 });
}
const latLng=(p:Coordinates):[number,number]=>[p[1],p[0]];
const distanceLabel=(m:number)=>m<1000?Math.round(m)+" m":(m/1000).toLocaleString("es-AR",{maximumFractionDigits:1})+" km";
function TripMap({data}:{data:TripTracking}){
 const host=useRef<HTMLDivElement>(null),map=useRef<any>(null),L=useRef<any>(null),layers=useRef<any>(null),fit=useRef(""),[ready,setReady]=useState(false),[error,setError]=useState("");
 const points=data.points!,pickup=data.job.state==="assigned",target=pickup?points.pickup:points.destination;
 const coords=data.location?.coords,plan=isStreetRoute(data.plannedRoute)?data.plannedRoute:null,liveRoute=isStreetRoute(data.location?.route)?data.location.route:null;
 const candidates=[liveRoute,...(!pickup?[plan]:[])].filter(isStreetRoute);
 const routed=coords?candidates.map(route=>({route,remaining:remainingRoad(coords,route.coordinates,target)})).find(x=>x.remaining.road):null;
 const remaining=routed?.remaining??null,route=routed?.route??null;
 const previewRoute=!coords?plan:null;
 const fitPoints=[points.pickup,points.destination,...(coords?[coords]:[]),...(remaining?.points||[]),...(pickup&&plan?plan.coordinates:[]),...(previewRoute?.coordinates||[])];
 const center=()=>{if(map.current&&L.current)map.current.fitBounds(L.current.latLngBounds(fitPoints.map(latLng)),{padding:[40,40],maxZoom:17});};
 useEffect(()=>{let cancelled=false;loadMap().then(lib=>{if(cancelled||!host.current)return;L.current=lib;map.current=lib.map(host.current,{zoomControl:true,attributionControl:true}).setView(latLng(target),15);lib.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Corregir mapa</a>'}).addTo(map.current);map.current.attributionControl?.addAttribution('Ruta: OSRM');layers.current=lib.layerGroup().addTo(map.current);map.current.invalidateSize();setReady(true);}).catch(e=>setError(e.message));return()=>{cancelled=true;map.current?.remove();map.current=null;};},[]);
 useEffect(()=>{
  if(!ready||!map.current||!layers.current)return;
  const lib=L.current,group=layers.current;group.clearLayers();
  // The pickup and delivery pins remain visible in both phases.
  lib.circleMarker(latLng(points.pickup),{radius:pickup?10:8,color:"#fff",weight:4,fillColor:pickup?"#f97316":"#64748b",fillOpacity:1}).addTo(group).bindTooltip(pickup?"Retiro":"Salida",{permanent:true,direction:"top",offset:[0,-10]});
  lib.circleMarker(latLng(points.destination),{radius:10,color:"#fff",weight:4,fillColor:"#f97316",fillOpacity:1}).addTo(group).bindTooltip("Entrega",{permanent:true,direction:"top",offset:[0,-10]});
  // Before pickup show the planned streets to the delivery address in a lighter
  // color. After pickup only the remaining confirmed street route is drawn.
  if(pickup&&plan)lib.polyline(plan.coordinates.map(latLng),{color:"#db8b43",weight:5,opacity:coords?0.55:0.95,lineCap:"round",lineJoin:"round"}).addTo(group);
  if(!pickup&&!coords&&previewRoute)lib.polyline(previewRoute.coordinates.map(latLng),{color:"#f97316",weight:6,opacity:.95,lineCap:"round",lineJoin:"round"}).addTo(group);
  if(remaining?.road)lib.polyline(remaining.points.map(latLng),{color:"#f97316",weight:6,opacity:.95,lineCap:"round",lineJoin:"round"}).addTo(group);
  if(coords)lib.circleMarker(latLng(coords),{radius:9,color:"#fff",weight:4,fillColor:"#2563eb",fillOpacity:1}).addTo(group).bindTooltip(data.job.isCourier?"Vos":"Cadete",{permanent:true,direction:"top",offset:[0,-10]});
  const key=data.job.state+(coords?"live":"waiting")+(remaining||plan?"route":"pending");if(fit.current!==key){fit.current=key;center();}
 },[ready,data]);
 const label=remaining?"Recorrido vial restante":coords?"Actualizando ruta por calles…":plan?"Ruta prevista · retiro a entrega":"Calculando recorrido por calles…";
 const distance=remaining?.distance??(!coords&&plan?plan.distanceKm*1000:null);
 const time=route&&remaining?Math.max(1,Math.round(route.durationMinutes*remaining.distance/Math.max(1,route.distanceKm*1000))):!coords&&plan?plan.durationMinutes:null;
 return <><div className="rm-trip-map"><div ref={host} className="rm-trip-leaflet"/><div className="rm-trip-live"><Navigation size={16}/>{data.location?"Ubicación del cadete en vivo":data.lastUpdate?"GPS sin actualizar":"Esperando GPS del cadete"}</div><div className="rm-trip-map-note">{label}</div><button title="Centrar mapa" aria-label="Centrar mapa" className="rm-trip-center" onClick={center}><LocateFixed/></button>{error&&<p className="rm-trip-load-error">{error}</p>}</div><div className="rm-trip-metrics"><div><small>{coords?"Distancia restante":"Recorrido previsto del envío"}</small><strong>{distance===null?"—":distanceLabel(distance)}</strong></div><div><small>{coords?"Tiempo restante estimado":"Tiempo previsto"}</small><strong>{time===null?"—":time+" min"}</strong></div></div>{data.location&&<small>GPS recibido a las {new Date(data.location.at).toLocaleTimeString("es-AR")} · precisión aprox. {Math.round(data.location.accuracy)} m</small>}{!remaining&&!previewRoute&&<small>Si el proveedor vial no responde, se mantienen los puntos y el GPS, sin dibujar una línea recta como si fuera una ruta.</small>}</>;
}
function DeliveryCamera({onFile,disabled}:{onFile:(f:File)=>void;disabled:boolean}){
 const video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),native=useRef<HTMLInputElement>(null),alive=useRef(true);
 const [open,setOpen]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const stop=()=>{stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setOpen(false)};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;stream.current?.getTracks().forEach(t=>t.stop());}},[]);
 useEffect(()=>{if(open&&video.current&&stream.current){video.current.srcObject=stream.current;void video.current.play().catch(()=>{});}},[open]);
 async function start(){
  // Use the live rear camera directly where the device grants access; native camera capture is the fallback.
  if(!navigator.mediaDevices?.getUserMedia){native.current?.click();return;}
  setBusy(true);setError("");try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});if(!alive.current){s.getTracks().forEach(t=>t.stop());return;}stream.current=s;setOpen(true);}catch{setError("No pudimos abrir la cámara. Usá la cámara del dispositivo o revisá el permiso.");}finally{setBusy(false);}
 }
 function capture(){const v=video.current;if(!v?.videoWidth)return;const c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d")?.drawImage(v,0,0);c.toBlob(blob=>{if(blob){onFile(new File([blob],"entrega.jpg",{type:"image/jpeg"}));stop();}},"image/jpeg",.85);}
 return <div className="rm-trip-camera"><input ref={native} hidden type="file" accept="image/*" capture="environment" onChange={e=>{const selected=e.target.files?.[0];if(selected)onFile(selected);e.target.value="";}}/>{open?<><video ref={video} autoPlay playsInline muted/><button className="rm-courier-btn" onClick={capture}><Camera size={20}/>Tomar foto</button><button className="rm-courier-secondary" onClick={stop}>Cerrar cámara</button></>:<button disabled={disabled||busy} className="rm-courier-btn" onClick={()=>void start()}><Camera size={20}/>Abrir cámara · tomar foto</button>}{error&&<><p role="alert">{error}</p><button className="rm-courier-secondary" onClick={()=>native.current?.click()}>Abrir cámara del dispositivo</button></>}</div>;
}
function Ratings({existing,onSave,busy,isCourier}:{existing?:CourierReview;onSave:(rating:number,comment:string)=>void;busy:boolean;isCourier:boolean}){
 const [rating,setRating]=useState(0),[comment,setComment]=useState("");
 return <section className="rm-courier-panel"><h2>{isCourier?"Calificá al remitente":"Calificá al cadete"}</h2>{existing?.createdAt?<><strong><Star size={18} fill="#f97316" color="#f97316"/> {existing.rating} de 5 · valoración registrada</strong>{existing.comment&&<p>{existing.comment}</p>}</>:<><p>Tu calificación se suma a su reputación.</p><div className="rm-courier-stars">{[1,2,3,4,5].map(n=><button key={n} aria-label={n+" estrellas"} aria-pressed={rating===n} onClick={()=>setRating(n)}><Star size={30} fill={n<=rating?"#f97316":"none"} color="#ea580c"/></button>)}</div><label>Comentario (opcional)<textarea value={comment} maxLength={300} onChange={e=>setComment(e.target.value)} placeholder="Contá tu experiencia, sin datos personales."/></label><button disabled={!rating||busy} className="rm-courier-btn" onClick={()=>onSave(rating,comment)}>Guardar valoración</button></>}</section>
}
export default function Page(){
 const params=useParams<{id:string}>(),router=useRouter(),id=params.id,{user,loading}=useAuth(),[data,setData]=useState<TripTracking|null>(null),[error,setError]=useState(""),[gpsError,setGpsError]=useState(""),[sharing,setSharing]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(""),[reputation,setReputation]=useState<SenderReputation|null>(null);
 const phase=data?.job.state==="assigned"?"pickup":"delivery",active=data?.job.state==="assigned"||data?.job.state==="picked_up",isCourier=data?.job.isCourier===true,path="/jobs/"+id;
 const terminal=useRef(false);
 const refresh=useCallback(async()=>{try{const d=await courier<TripTracking>(path+"/tracking");terminal.current=d.job.state==="cancelled"||!!bothRated(d.job);setData(d);setError("");}catch(e){setError((e as Error).message);setData(null);}},[path]);
 useEffect(()=>{setData(null);setSharing(false);terminal.current=false;if(!user?.id||user.role==="admin")return;let running=false;const run=async()=>{if(running||document.hidden)return;running=true;try{await refresh()}finally{running=false}};void run();const timer=setInterval(()=>{if(!terminal.current)void run()},6000);document.addEventListener("visibilitychange",run);return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",run)}},[refresh,user?.id,user?.role]);
 useEffect(()=>{if(!active||!isCourier)setSharing(false);},[active,isCourier]);
 useEffect(()=>{if(data&&bothRated(data.job)&&(data.job.isRequester||data.job.isCourier)){router.replace("/cadeteria?viaje="+encodeURIComponent(id)+"#mis-viajes");}},[data,id,router]);
 useEffect(()=>{
  if(!sharing||!active||!isCourier)return;
  if(!navigator.geolocation){setGpsError("Tu equipo no permite acceder al GPS.");setSharing(false);return;}
  let ended=false,inflight=false,last=0,latest:GeolocationPosition|null=null;
  async function send(){if(ended||document.hidden||!latest||inflight||Date.now()-last<14000)return;if(Date.now()-latest.timestamp>35000){setGpsError("Esperando una nueva posición GPS.");return;}if(latest.coords.accuracy>150){setGpsError("Esperando una señal GPS más precisa.");return;}
   inflight=true;last=Date.now();try{await courier(path+"/tracking",post({coords:[latest.coords.longitude,latest.coords.latitude],accuracy:latest.coords.accuracy,phase,consent:true}));if(!ended){setGpsError("");void refresh()}}catch(e){if(!ended)setGpsError((e as Error).message)}finally{inflight=false}
  }
  const watch=navigator.geolocation.watchPosition(p=>{latest=p;void send()},()=>setGpsError("No pudimos obtener el GPS. Revisá el permiso de ubicación."),{enableHighAccuracy:true,maximumAge:5000,timeout:15000});
  const timer=setInterval(()=>void send(),15000);return()=>{ended=true;clearInterval(timer);navigator.geolocation.clearWatch(watch);};
 },[sharing,active,isCourier,phase,path,refresh]);
 useEffect(()=>{if(!file){setPreview("");return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file]);
 useEffect(()=>{if(!isCourier)return;void courier<SenderReputation>(path+"/sender-reputation").then(setReputation).catch(()=>{});},[path,isCourier]);
 async function action(endpoint:string,body:object){setBusy(true);setMessage("");try{await courier(path+"/"+endpoint,post(body));setMessage(endpoint==="review"?"¡Gracias! Tu valoración quedó registrada.":"Estado actualizado.");await refresh()}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}}
 async function deliver(){if(!file)return;setBusy(true);setMessage("");try{const form=new FormData();form.append("proof",await imageFile(file),"entrega.jpg");await courier(path+"/proof",{method:"POST",body:form});setFile(null);setSharing(false);setMessage("¡Constancia enviada! El solicitante recibirá una notificación.");await refresh()}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}}
 const job=data?.job,finished=job?.state==="delivery_reported"||job?.state==="delivered",status=job?.state==="assigned"?"Rumbo al retiro":job?.state==="picked_up"?"Paquete en camino":job?.state==="delivery_reported"?"Entrega acreditada":job?.state==="delivered"?"Entrega confirmada":job?.state==="open"?"Buscando otro cadete":"Viaje cerrado";
 return <main className="rm-trip rm-courier"><header className="rm-trip-header"><Link href="/cadeteria#mis-viajes" aria-label="Volver a mis viajes"><ArrowLeft/></Link><div><h1>Seguimiento del envío</h1><small>Viaje #{id.slice(-8).toUpperCase()}</small></div></header>
 {loading?<div className="rm-trip-sheet">Cargando…</div>:!user?<div className="rm-trip-sheet"><Link className="rm-courier-btn" href="/login" onClick={()=>localStorage.setItem("post_login_redirect","/cadeteria/viaje/"+id)}>Ingresá para ver el envío</Link></div>:!data?<div className="rm-trip-sheet"><p role="status">{error||"Cargando seguimiento…"}</p>{error&&<button className="rm-courier-secondary" onClick={()=>void refresh()}><RefreshCw size={16}/>Reintentar</button>}</div>:<>
 <div className="rm-trip-stage"><span className="rm-trip-stage-dot"/><strong>{status}</strong>{data.near&&active&&<span>· Está cerca</span>}</div>
 {active&&data.points&&<TripMap data={data}/>}
 <section className="rm-trip-sheet"><div className="rm-trip-summary"><div className="rm-trip-package"><Package/></div><div><h2>{job?.businessName} → {job?.area}</h2><p>{data.courier?data.courier.name+" · "+(data.courier.vehicle==="motorcycle"?"Moto":"Bicicleta"):"Envío de Rosario Market"}</p></div><strong>{courierMoney(job?.agreedAmount||job?.offeredAmount||0)}</strong></div>
 {active&&data.points&&<section className="rm-courier-panel"><h2><MapPin size={20}/>{phase==="pickup"?"Punto de retiro":"Destino de entrega"}</h2><p><strong>Retiro / salida:</strong> {data.points.pickupAddress}</p><p><strong>Entrega:</strong> {data.points.destinationAddress}</p>{isCourier?<><button className={sharing?"rm-courier-secondary":"rm-courier-btn"} onClick={()=>setSharing(x=>!x)}><Navigation size={18}/>{sharing?"Pausar ubicación compartida":"Activar seguimiento GPS"}</button><small>Compartí la ubicación solo durante este viaje. Se consultan las coordenadas necesarias a un proveedor de rutas para dibujar las calles. Mantené el mapa abierto y miralo únicamente cuando estés detenido.</small>{gpsError&&<p className="rm-courier-message" role="alert">{gpsError}</p>}</>:<small>{data.location?"La ubicación se actualiza automáticamente mientras el GPS del cadete está activo.":"Esperando que el cadete comparta su ubicación. No mostraremos una posición antigua como actual."}</small>}
 {phase==="pickup"&&isCourier&&<button disabled={busy} className="rm-courier-btn" onClick={()=>void action("status",{action:"pickup"})}>Confirmar retiro · iniciar entrega</button>}
 {phase==="pickup"&&(job?.isRequester||isCourier)&&<button className="rm-courier-danger" disabled={busy} onClick={()=>void action("status",{action:isCourier?"courier-cancel":"cancel"})}>Cancelar antes del retiro</button>}
 {phase==="delivery"&&<p className="rm-courier-message rm-courier-success">El paquete está en camino. No se permite cancelar después del retiro.</p>}</section>}
 {job?.state==="picked_up"&&isCourier&&<section className="rm-courier-panel"><h2><Camera size={22}/> Acreditar entrega</h2><p>Una vez entregado, fotografiá el paquete en su destino. No incluyas rostros, DNI ni datos personales.</p><DeliveryCamera onFile={setFile} disabled={busy}/>{preview&&<><img className="rm-trip-proof" src={preview} alt="Vista previa de la foto de entrega"/><button className="rm-courier-btn" disabled={busy} onClick={()=>void deliver()}>{busy?"Enviando constancia…":"Confirmar entrega y enviar foto"}</button></>}</section>}
 {finished&&<section className="rm-courier-panel"><h2><CheckCircle2 size={23} color="#15803d"/> Constancia de entrega</h2><PrivateImage path={path+"/proof"} alt="Foto del paquete entregado" classes="rm-courier-document"/><small>Foto privada disponible durante 30 días. El seguimiento de ubicación terminó.</small>{job?.isRequester&&job.state==="delivery_reported"&&<button disabled={busy} className="rm-courier-btn" onClick={()=>void action("status",{action:"delivered"})}>Confirmar recepción</button>}{job?.state==="delivery_reported"&&!job.isRequester&&<p>Esperando confirmación del solicitante.</p>}</section>}
 {job?.state==="delivered"&&(job.isRequester||isCourier)&&<><Ratings existing={isCourier?job.senderReview:job.review} isCourier={isCourier} busy={busy} onSave={(rating,comment)=>void action("review",{rating,comment})}/>{(isCourier?job.senderReview:job.review)?.createdAt&&!bothRated(job)&&<p className="rm-courier-message rm-courier-success" role="status">Tu valoración quedó registrada. Cuando la otra parte califique, volverás automáticamente a Mis solicitudes y viajes. También podés volver ahora.</p>}</>}
 {isCourier&&reputation&&<section className="rm-courier-panel"><h2>Reputación del remitente</h2><p>{reputation.reviewCount?reputation.rating.toFixed(1)+" / 5 · "+reputation.reviewCount+" valoraciones":"Sin valoraciones todavía"}</p>{reputation.reviews.filter(r=>r.comment).slice(0,3).map((r,i)=><p key={i}>★ {r.rating}/5 · {r.comment}</p>)}</section>}
 {message&&<p className="rm-courier-message" role="status">{message}</p>}
 <section className="rm-courier-terms"><strong><ShieldCheck size={17}/> Contratación directa</strong><p>Rosario Market conecta a las partes, no transporta, custodia ni asegura el paquete. Desde el retiro, el cadete es responsable de su custodia y los reclamos por pérdida, robo o daño se coordinan con los responsables del traslado, sin excluir las obligaciones que correspondan por ley.</p><Link href="/terminos#cadeteria">Condiciones de Cadetería</Link></section><Link className="rm-courier-secondary" href={"/cadeteria?viaje="+id+"#mis-viajes"}>Volver a mis solicitudes y viajes</Link>
 </section></>}</main>
}
