import type {Metadata} from "next";
import type {ReactNode} from "react";

const site="https://www.rosariomarket.com.ar";
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
  const {id}=await params;
  if(!/^[a-f0-9]{24}$/i.test(id))return {};
  try{
    const response=await fetch("https://new-backend-lovat.vercel.app/api/business/"+id,{next:{revalidate:300},signal:AbortSignal.timeout(4500)});
    if(!response.ok)return {};
    const shop=await response.json();
    if(!shop?.name||shop.blocked)return {};
    const url=site+"/negocio/"+id;
    const title=shop.name+" · Rosario Market";
    const description=String(shop.description||"Conocé la tienda y explorá su catálogo en Rosario Market.").slice(0,180);
    const logo=typeof shop.logo==="string"&&/^https:\/\//i.test(shop.logo)?shop.logo:site+"/assets/navbarbolsa.png";
    return {title:{absolute:title},description,alternates:{canonical:url},
      openGraph:{type:"website",siteName:"Rosario Market",locale:"es_AR",title,description,url,images:[{url:logo,alt:shop.name}]},
      twitter:{card:"summary_large_image",title,description,images:[logo]}};
  }catch{return {}}
}
export default function StoreLayout({children}:{children:ReactNode}){return children}
