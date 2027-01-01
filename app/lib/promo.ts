export const API="https://new-backend-lovat.vercel.app/api/promo";
export type CampaignEntry={product:string;business:string;name:string;image?:string;stock?:number;category?:string;businessName?:string;businessCity?:string;businessLogo?:string;businessVerified?:boolean;reference:number;discount:number;promoPrice:number;soldOut?:boolean};
export type CampaignImage="capi-celebra"|"capi-black"|"capi-cyber"|"capi-reloj";
export type CampaignVisuals={normal:CampaignImage;urgent:CampaignImage;window:"start"|"end"|"both"};
export type Campaign={id:string;type:"CYBER"|"BLACK";status:"IDLE"|"RECRUITING"|"COUNTDOWN_24H"|"LIVE"|"ENDED";test:boolean;count:number;participantCount?:number;pausedAt?:string;createdAt?:string;updatedAt?:string;archivedAt?:string;min_products_trigger:number;live_starts_at?:string;ends_at:string;visuals?:Partial<CampaignVisuals>;entries:CampaignEntry[];serverNow:number};
export const titleOf=(c:Campaign)=>c.type==="CYBER"?"Cyber Monday":"Black Friday";
export const money=(n:number)=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:2}).format(n);
export const themes=[
 {id:"clasico",name:"Clásico",color:"#f97316",surface:"#123149"},
 {id:"oceano",name:"Océano",color:"#1b6590",surface:"#123149"},
 {id:"grafito",name:"Grafito",color:"#354455",surface:"#172333"},
 {id:"cobre",name:"Cobre",color:"#b94f20",surface:"#492d29"},
 {id:"marfil",name:"Marfil",color:"#e8d4b8",surface:"#39475a"}
] as const;
export async function promoFetch<T>(path:string,opts:RequestInit={}):Promise<T>{
 // Public GETs do not need the session or JSON request headers. Keeping them
 // simple avoids a separate CORS OPTIONS request on every refresh.
 const publicGet=(opts.method||"GET").toUpperCase()==="GET"&&(path==="/public"||path==="/public/announcement");
 const headers=new Headers(opts.headers);
 if(!publicGet){
  const token=typeof window!=="undefined"?localStorage.getItem("marketplace_token"):null;
  if(!headers.has("Content-Type"))headers.set("Content-Type","application/json");
  if(token&&!headers.has("Authorization"))headers.set("Authorization","Bearer "+token);
 }
 const r=await fetch(API+path,{cache:"no-store",...opts,headers,...(publicGet?{credentials:"omit" as const}:{})});
 const data=await r.json();
 if(!r.ok)throw new Error(data.message||"No se pudo completar la operación.");
 return data;
}

