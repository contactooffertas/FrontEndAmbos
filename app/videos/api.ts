export const api="https://new-backend-lovat.vercel.app/api/videos";
export type Clip={views?:number;id:string;title:string;shop:{id:string;name:string;logo:string};likes:number;liked:boolean;saved:boolean;own:boolean;duration:number;status:"paused"|"review"|"deleted"|"live";reason?:string;blocked?:boolean;available:boolean;reportedAt?:string};
export type List={totalViews?:number;videoCount?:number;items:Clip[];next?:string;plus?:boolean;adminCommerce?:boolean;shop?:string};
export function token(){return localStorage.getItem("marketplace_token")}
export async function call(path:string,method="GET",data?:object,signal?:AbortSignal){
  const headers:Record<string,string>={};
  const t=token();if(t)headers.Authorization="Bearer "+t;
  if(data&&!(data instanceof FormData))headers["Content-Type"]="application/json";
  const res=await fetch(api+path,{method,cache:"no-store",headers,signal,body:data instanceof FormData?data:data?JSON.stringify(data):undefined});
  if(res.status===401&&method==="GET"&&path.startsWith("?scope=feed")) {
    const guest=await fetch(api+path,{cache:"no-store",signal});
    if(guest.ok)return guest.json();
  }
  const json=await res.json().catch(()=>null);
  if(!res.ok||!json)throw Object.assign(Error(json?.message||(res.status===401?"Iniciá sesión para continuar.":"No se pudo completar la solicitud. Volvé a intentar.")),{status:res.status});
  return json;
}
export async function share(c:Clip){
  const url="https://www.rosariomarket.com.ar/videos?v="+c.id+"&share=1";
  const text=c.title+" · "+c.shop.name+" en Rosario Market";
  if(navigator.share){await navigator.share({title:c.shop.name,text,url});return "Menú de compartir abierto"}
  await navigator.clipboard.writeText(text+"\n"+url);return "Enlace copiado";
}
export const message=(e:unknown)=>e instanceof Error?e.name==="AbortError"?"":e.message:"No se pudo completar la acción.";

