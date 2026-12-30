export const API="https://new-backend-lovat.vercel.app/api/promo";
export type CampaignEntry={product:string;business:string;name:string;image?:string;reference:number;discount:number;promoPrice:number;soldOut?:boolean};
export type Campaign={id:string;type:"CYBER"|"BLACK";status:"IDLE"|"RECRUITING"|"COUNTDOWN_24H"|"LIVE"|"ENDED";test:boolean;count:number;participantCount?:number;pausedAt?:string;createdAt?:string;updatedAt?:string;min_products_trigger:number;live_starts_at?:string;ends_at:string;entries:CampaignEntry[];serverNow:number};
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
 const token=typeof window!=="undefined"?localStorage.getItem("marketplace_token"):null;
 const r=await fetch(API+path,{cache:"no-store",...opts,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{}),...opts.headers}});
 const data=await r.json();
 if(!r.ok)throw new Error(data.message||"No se pudo completar la operación.");
 return data;
}
