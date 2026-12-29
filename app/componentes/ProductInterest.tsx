"use client";
import MarketImage from "./MarketImage";
import {OfficialBadge} from "./OfficialIdentity";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useTracking} from "../context/TrackingContext";
import {useAuth} from "../context/authContext";
const url="https://new-backend-lovat.vercel.app/api/tracking/interest";
async function request(path="",body?:object){
  const token=localStorage.getItem("marketplace_token");
  if(!token)throw Error("Iniciá sesión");
  const res=await fetch(path==="/ranking"?"https://new-backend-lovat.vercel.app/api/admin/product-ranking":url+path,{method:body?path&&path!=="/mine"?"POST":"PUT":"GET",cache:"no-store",
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:body?JSON.stringify(body):undefined});
  if(!res.ok)throw Error("No se pudo actualizar");
  return res.status===204?null:res.json();
}
let openedProduct="",openedAt=0,openedToken:string|null=null;
export function markProductOpen(id:string){
  openedProduct=id;openedAt=Date.now();openedToken=localStorage.getItem("marketplace_token")
}
export function ProductView({product,business,detail=false}:{product:string;business?:string;detail?:boolean}){
  const ref=useRef<HTMLSpanElement>(null);
  const {track,anonymousId}=useTracking();
  const {user}=useAuth();
  useEffect(()=>{
    const card=ref.current?.parentElement;
    if(!card||!business||!("IntersectionObserver" in window))return;
    let visible=false,active=true,seen=false,started=false,finished=false;
    const accountToken=localStorage.getItem("marketplace_token");
    let viewTimer=0,interestTimer=0,attempt=0;
    const permitted=()=>active&&accountToken===localStorage.getItem("marketplace_token")&&visible&&!document.hidden&&document.hasFocus()&&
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
        if((await request("/mine")).personal && current===attempt && permitted()){await request("/view",{product});window.dispatchEvent(new Event("rm-personal"))}
        if(!(await request()).enabled||attempt!==current||!permitted()){started=false;return;}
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
      if(detail&&permitted()&&user){
        try{
          const opened=openedProduct,at=openedAt;
          if(accountToken===openedToken&&opened===product&&Date.now()-at<60000){
            void begin();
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
export function PersonalProducts(){
  const {user}=useAuth();
  const account=user?.id;
  if(!account)return null;
  return <PopularProducts key={account}/>;
}
export function PopularProducts({admin=false}:{admin?:boolean}){
  const [items,setItems]=useState<Top[]|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    const read=async()=>{
      try{
        const data=admin?await request("/ranking"):(await request("/mine")).items;
        if(active){setItems(data);setFailed(false)}
      }catch{if(active)setFailed(true)}
    };
    window.addEventListener("rm-personal",read);window.addEventListener("focus",read);
    void read();const timer=window.setInterval(()=>{if(!document.hidden)void read()},300000);
    return ()=>{active=false;window.removeEventListener("rm-personal",read);window.removeEventListener("focus",read);clearInterval(timer)};
  },[admin]);
  if(!admin&&!items?.length)return null;
  return <section style={{background:"#fff",color:"#132e44",padding:16,borderRadius:18,maxWidth:1140,margin:"16px auto",boxShadow:"0 5px 20px #10263612"}}>
    <h2 style={{fontSize:19,fontWeight:800,color:"#132e44"}}>{admin?"Los 5 productos más visitados":"¿Todavía te interesa?"}</h2>
    {!admin&&<p style={{fontSize:14}}>Retomá los productos que estuviste mirando.</p>}
    {admin&&<p style={{fontSize:14}}>Últimos 7 días · Cada navegador con permiso cuenta una vez por producto. Se actualiza cada 5 minutos.</p>}
    {failed?<p>No se pudo actualizar el ranking.</p>:!items?<p>Cargando…</p>:!items.length?<p>Todavía no hay visitas medidas para productos disponibles.</p>:null}
    <div style={{display:"grid",gridTemplateColumns:admin?"1fr":"repeat(auto-fit,minmax(min(290px,100%),1fr))",gap:10,marginTop:10}}>
      {items?.slice(0,admin?5:3).map((item,i)=><Link key={item._id} onClick={()=>{if(!admin)markProductOpen(item._id)}} href={`/negocio/${item.business._id}?p=${item._id}`} style={{display:"flex",alignItems:"center",gap:12,padding:10,background:"#f3f7fa",borderRadius:14,color:"#14293e",textDecoration:"none"}}>
        <MarketImage src={item.image||"/assets/navbarbolsa.png"} alt="" onError={e=>{if(!e.currentTarget.src.endsWith("navbarbolsa.png"))e.currentTarget.src="/assets/navbarbolsa.png"}} style={{width:76,height:82,objectFit:"contain",borderRadius:10,background:"white"}}/>
        <div style={{minWidth:0,overflowWrap:"anywhere",lineHeight:1.4}}><small style={{color:"#43586b"}}>{admin?"#"+(i+1)+" · ":""}{item.business.name}</small><OfficialBadge businessId={item.business._id}/><strong style={{display:"block",fontSize:17}}>{item.name}</strong><b style={{color:"#ab4306"}}>{admin?item.views+" navegadores":"$"+item.price.toLocaleString("es-AR")+" · Ver producto →"}</b></div>
      </Link>)}
    </div>
  </section>
}
