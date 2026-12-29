"use client";
import {OfficialBadge,OfficialBusinessLink,OFFICIAL_NAME,useOfficialBusiness} from "../../componentes/OfficialIdentity";
import {useEffect,useState} from "react";
import {useParams,useRouter} from "next/navigation";
import Link from "next/link";
import {MessageCircle} from "lucide-react";
import MainLayout from "../../componentes/MainLayout";
import {useAuth} from "../../context/authContext";
const API="https://new-backend-lovat.vercel.app/api";
export default function ContactPage(){
  const {id}=useParams<{id:string}>();
  const official=useOfficialBusiness(id);
  const router=useRouter();
  const {user,loading}=useAuth();
  const [error,setError]=useState("");
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    if(loading)return;
    const token=localStorage.getItem("marketplace_token");
    if(!user||!token){
      localStorage.setItem("post_login_redirect",window.location.pathname+window.location.search);
      router.replace("/login");return;
    }
    if(user.businessId===id&&user.adminCommerce){router.replace("/negocio");return;}
    const controller=new AbortController();
    setError("");
    fetch(API+"/chat/start",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({businessId:id}),signal:controller.signal}).then(async r=>{
      const data=await r.json();
      if(!r.ok||!data._id)throw Error(data.error||data.message||"No pudimos abrir el contacto.");
      if(controller.signal.aborted)return;
      const q=new URLSearchParams(window.location.search);
      const dest=new URLSearchParams({conversationId:data._id});
      const product=q.get("producto"),video=q.get("video");
      if(product&&/^[a-f0-9]{24}$/i.test(product))dest.set("producto",product);
      if(video&&/^[a-f0-9]{24}$/i.test(video))dest.set("video",video);
      if(product)dest.set("negocio",id);
      router.replace("/chatpage?"+dest.toString());
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message||"No pudimos abrir el contacto.");});
    return()=>controller.abort();
  },[id,loading,user?.id,user?.businessId,user?.adminCommerce,router,attempt]);
  return <MainLayout><main style={{minHeight:"65vh",display:"grid",placeItems:"center",padding:20}}><section style={{maxWidth:440,width:"100%",background:"#fff",borderRadius:20,padding:28,textAlign:"center",boxShadow:"0 8px 35px #142c4220",color:"#14334b"}}><MessageCircle size={38} color="#f97316"/><h1>{official?OFFICIAL_NAME:"Contactar"}</h1><OfficialBadge businessId={id} full/><p role={error?"alert":"status"}>{error||"Abriendo la conversación privada en Rosario Market…"}</p><p><OfficialBusinessLink businessId={id}/></p>{error&&<><button onClick={()=>retry(x=>x+1)} style={{background:"#f97316",border:0,borderRadius:10,padding:"12px 18px",fontWeight:700}}>Reintentar</button><p><Link href="/">Volver al inicio</Link></p></>}</section></main></MainLayout>;
}
