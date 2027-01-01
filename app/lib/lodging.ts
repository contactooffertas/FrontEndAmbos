export const LODGING_API=process.env.NEXT_PUBLIC_API_URL || "https://new-backend-lovat.vercel.app/api";
export type Institution={slug:string;name:string;address:string;aliases:string[];lat:number;lng:number;source:string};
export type InstitutionDistance=Institution&{distanceMeters:number};
export type InstitutionGroup={slug:string;name:string;aliases:string[];slugs:string[]};
export type DestinationChoice={kind:"institution";slug:string;label:string}|{kind:"group";slug:string;label:string}|{kind:"address";label:string;lat:number;lng:number};
export type LodgingReference={mode:"general"|"saved"|"institution"|"address"|"campuses";label:string;institutions:Institution[]};
export type Subcategory={slug:string;name:string};
export type Lodging={_id:string;name:string;subtype:string;neighborhood:string;address:string;description:string;image:string;photos?:string[];location:{type:"Point";coordinates:[number,number]};price:{amount:number;unit:"night"|"month";currency:"ARS"}|null;isStudentFriendly:boolean;flexible:boolean;addressVerified:boolean;reviewedAt?:string;verifiedUntil?:string;rating:number;reviewCount:number;distanceMeters?:number;distanceReference?:string;nearbyInstitutions?:InstitutionDistance[];business:{_id:string;name:string;phone?:string;logo?:string}|null;updatedAt?:string};
export type LodgingConfig={active:boolean;subcategories:Subcategory[];institutions:Institution[];groups?:InstitutionGroup[]};
export type LodgingResult={items:Lodging[];more:boolean;institution:Institution|null;reference?:LodgingReference|null;needsDestination?:boolean;alternatives?:boolean;sort?:"nearest"|"recommended"|"price"|"rating"};
export async function lodgingFetch<T>(path:string, options:RequestInit={}, authenticated=false):Promise<T>{
 const token=authenticated&&typeof window!=="undefined"?localStorage.getItem("marketplace_token"):null;
 const response=await fetch(LODGING_API+path,{...options,cache:"no-store",headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{}),...options.headers}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Object.assign(new Error(data.message||"No pudimos cargar la información."),{status:response.status});
 return data as T;
}
export const lodgingConfig=()=>lodgingFetch<LodgingConfig>("/lodging/config");
export const money=(value:number)=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(value);
export const distanceLabel=(meters:number)=>meters<1000?`${Math.round(meters)} m`:`${(meters/1000).toLocaleString("es-AR",{maximumFractionDigits:1})} km`;
export function whatsapp(phone?:string){
 const raw=phone?.trim()||"";let digits=raw.replace(/\D/g,"");if(digits.startsWith("00"))digits=digits.slice(2);
 if(digits.startsWith("54")&&digits.length>=12&&digits.length<=13)return digits;
 if(digits.startsWith("0"))digits=digits.slice(1);
 // Argentine local mobile numbers: area code 341, optional 15.
 if(/^34115\d{7}$/.test(digits))digits="341"+digits.slice(5);
 if(/^\d{10}$/.test(digits))return "549"+digits;
 return null;
}

