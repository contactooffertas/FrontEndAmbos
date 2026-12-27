"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useTracking} from "../context/TrackingContext";
import {useAuth} from "../context/authContext";
const url="https://new-backend-lovat.vercel.app/api/tracking/interest";
async function request(path="",body?:object){
  const token=localStorage.getItem("marketplace_token");
  if(!token)throw Error("Iniciá sesión");
  const res=await fetch(url+path,{method:body?path?"POST":"PUT":"GET",cache:"no-store",
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:body?JSON.stringify(body):undefined});
  if(!res.ok)throw Error("No se pudo actualizar");
  return res.status===204?null:res.json();
}
export async function saveInterest(enabled:boolean){
  await request("",{enabled});
  window.dispatchEvent(new Event("rm-interest"));
}
export function InterestSetting(){
  const [value,setValue]=useState<boolean|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  useEffect(()=>{
    const read=()=>request().then(data=>{setValue(data.enabled);setError(false)}).catch(()=>setError(true));
    void read();window.addEventListener("rm-interest",read);return ()=>window.removeEventListener("rm-interest",read);
  },[]);
  return <section style={{marginBlock:16,padding:14,background:"#f1f6fa",color:"#142a42",borderRadius:14,fontSize:14,lineHeight:1.5}}>
    <strong>Recordatorios de productos</strong>
    <p>Si interactuás con un producto y lo mirás durante 30 segundos, podemos enviarte un aviso después de 24 horas. Una vez por producto y como máximo uno por semana. Necesitás permitir notificaciones del dispositivo.</p>
    <button type="button" disabled={busy} onClick={async()=>{
      setBusy(true);setError(false);
      try{if(value===null)setValue((await request()).enabled);else{await saveInterest(!value);setValue(!value)}}
      catch{setError(true)}finally{setBusy(false)}
    }} style={{width:"100%",marginTop:10,padding:12,borderRadius:12,background:"#15354e",color:"white",fontWeight:700}}>
      {busy?"Guardando…":value===null?"Consultar preferencia":value?"Desactivar recordatorios":"Activar recordatorios"}
    </button>
    {error&&<p role="alert">No se pudo actualizar la preferencia. Volvé a intentar.</p>}
  </section>
}
export function markProductOpen(id:string){
  try{sessionStorage.setItem("rm-open",JSON.stringify([id,Date.now()]))}catch{}
}
export function ProductView({product,business,detail=false}:{product:string;business?:string;detail?:boolean}){
  const ref=useRef<HTMLSpanElement>(null);
  const {track,anonymousId}=useTracking();
  const {user}=useAuth();
  useEffect(()=>{
    const card=ref.current?.parentElement;
    if(!card||!business||!("IntersectionObserver" in window))return;
    let visible=false,active=true,seen=false,started=false,finished=false;
    let viewTimer=0,interestTimer=0,attempt=0;
    const permitted=()=>active&&visible&&!document.hidden&&document.hasFocus()&&
      (detail||!document.querySelector(".nid-spotlight-overlay"));
    function stop(){attempt++;clearTimeout(viewTimer);clearTimeout(interestTimer);started=false}
    function sync(){
      if(!permitted()){stop();return}
      if(!seen&&anonymousId){
        clearTimeout(viewTimer);
        viewTimer=window.setTimeout(()=>{
          if(permitted()){seen=true;track("product_view",{businessId:business,product_id:product})}
        },3000);
      }
    }
    async function begin(){
      if(!user||started||finished||!permitted())return;
      started=true;
      const current=++attempt;
      try{
        if(!(await request()).enabled||attempt!==current||!permitted())return;
        await request("/start",{product});
        if(attempt!==current||!permitted())return;
        interestTimer=window.setTimeout(()=>{
          if(current===attempt&&permitted()){
            finished=true;void request("/finish",{product}).catch(()=>{});
          }
        },30200);
      }catch{if(current===attempt)started=false}
    }
    function click(e:MouseEvent){
      if(!e.isTrusted||(e.target as HTMLElement)?.closest("button,a,input"))return;
      void begin();
    }
    const observer=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].intersectionRatio>=0.5;sync();
      if(detail&&permitted()){
        try{
          const [opened,at]=JSON.parse(sessionStorage.getItem("rm-open")||"[]");
          if(opened===product&&Date.now()-at<60000){
            sessionStorage.removeItem("rm-open");void begin();
          }
        }catch{}
      }
    },{threshold:[0,0.5]});
    observer.observe(card);
    document.addEventListener("visibilitychange",sync);
    window.addEventListener("blur",stop);window.addEventListener("focus",sync);
    card.addEventListener("click",click);
    return ()=>{active=false;stop();observer.disconnect();card.removeEventListener("click",click);
      document.removeEventListener("visibilitychange",sync);window.removeEventListener("blur",stop);window.removeEventListener("focus",sync)};
  },[product,business,detail,user,anonymousId,track]);
  return <span hidden ref={ref}/>;
}
type Top={_id:string;name:string;price:number;image?:string;business:{_id:string;name:string};views:number};
export function PopularProducts({admin=false}:{admin?:boolean}){
  const [items,setItems]=useState<Top[]|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    const read=async()=>{
      try{
        const res=await fetch(url+"/popular");
        if(!res.ok)throw Error();
        const data=await res.json();
        if(active){setItems(data);setFailed(false)}
      }catch{if(active)setFailed(true)}
    };
    void read();const timer=window.setInterval(()=>{if(!document.hidden)void read()},300000);
    return ()=>{active=false;clearInterval(timer)};
  },[]);
  if(!admin&&!items?.length)return null;
  return <section style={{background:"#fff",color:"#132e44",padding:16,borderRadius:18,maxWidth:1140,margin:"16px auto",boxShadow:"0 5px 20px #10263612"}}>
    <h2 style={{fontSize:19,fontWeight:800,color:"#132e44"}}>{admin?"Los 5 productos más visitados":items?.length===1?"El más visitado de la semana":"Los más visitados de la semana"}</h2>
    {admin&&<p style={{fontSize:14}}>Últimos 7 días · Cada navegador con permiso cuenta una vez por producto. Se actualiza cada 5 minutos.</p>}
    {failed?<p>No se pudo actualizar el ranking.</p>:!items?<p>Cargando…</p>:!items.length?<p>Todavía no hay visitas medidas para productos disponibles.</p>:null}
    <div style={{display:"grid",gridTemplateColumns:admin?"1fr":"repeat(auto-fit,minmax(min(290px,100%),1fr))",gap:10,marginTop:10}}>
      {items?.slice(0,admin?5:3).map((item,i)=><Link key={item._id} onClick={()=>{if(!admin)markProductOpen(item._id)}} href={`/negocio/${item.business._id}?p=${item._id}`} style={{display:"flex",alignItems:"center",gap:12,padding:10,background:"#f3f7fa",borderRadius:14,color:"#14293e",textDecoration:"none"}}>
        <img src={item.image||"/assets/navbarbolsa.png"} alt="" onError={e=>{if(!e.currentTarget.src.endsWith("navbarbolsa.png"))e.currentTarget.src="/assets/navbarbolsa.png"}} style={{width:76,height:82,objectFit:"contain",borderRadius:10,background:"white"}}/>
        <div style={{minWidth:0,overflowWrap:"anywhere",lineHeight:1.4}}><small style={{color:"#43586b"}}>#{i+1} · {item.business.name}</small><strong style={{display:"block",fontSize:17}}>{item.name}</strong><b style={{color:"#ab4306"}}>{admin?item.views+" navegadores":"$"+item.price.toLocaleString("es-AR")+" · Ver producto →"}</b></div>
      </Link>)}
    </div>
  </section>
}
