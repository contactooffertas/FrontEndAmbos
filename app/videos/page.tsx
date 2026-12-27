import type {Metadata} from "next";
import {api,type List} from "./api";
import MainLayout from "../componentes/MainLayout";
import {Suspense} from "react";
import {Feed} from "./Feed";
export async function generateMetadata({searchParams}:{searchParams:Promise<{v?:string|string[]}>}):Promise<Metadata>{
  const {v}=await searchParams;
  if(typeof v!=="string"||!/^[a-f0-9]{24}$/.test(v))
    return {title:"Videos de negocios",alternates:{canonical:"/videos"}};
  const url="https://www.rosariomarket.com.ar/videos?v="+v;
  const fallback:Metadata={title:"Video de negocio",alternates:{canonical:url},openGraph:{url,title:"Video de negocio",images:[]},twitter:{card:"summary",images:[]},robots:{index:false}};
  try{
    const response=await fetch(api+"?scope=feed&id="+v,{cache:"no-store",signal:AbortSignal.timeout(5000)});
    if(!response.ok)return fallback;
    const clip=((await response.json()) as List).items.find(c=>c.id===v&&c.available&&c.status==="live");
    if(!clip)return fallback;
    const title=clip.shop.name+" · "+clip.title;
    const description="Mirá el video de "+clip.shop.name+" en Rosario Market.";
    const src=clip.shop.logo?.trim();
    const images:string[]=[];
    if(src){
      const avatar=new URL(src,url);
      if(avatar.protocol==="https:"&&!avatar.username&&!avatar.password)images.push(avatar.href);
    }
    return {title,description,alternates:{canonical:url},
      openGraph:{type:"website",siteName:"Rosario Market",locale:"es_AR",url,title,description,images:images.map(image=>({url:image,alt:clip.shop.name}))},
      twitter:{card:"summary",title,description,images}};
  }catch{return fallback}
}
export default function Page(){
  return <MainLayout><Suspense fallback={<p>Cargando videos…</p>}><Feed/></Suspense></MainLayout>;
}
