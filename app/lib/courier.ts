export const COURIER_API=process.env.NEXT_PUBLIC_API_URL||"https://new-backend-lovat.vercel.app/api";
export const courierTerms="cadeteria-2026-12-v1";
export const courierMoney=(n:number)=>new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(n);
export const kinds:Record<string,string>={portrait:"Foto personal actual",vehicle:"Foto del vehículo", "identity-front":"DNI frente", "identity-back":"DNI dorso",license:"Licencia de conducir",registration:"Cédula / constancia del vehículo",insurance:"Seguro vigente"};
export const proofKinds=(v:string)=>["portrait","vehicle","identity-front","identity-back",...(v==="motorcycle"?["license","registration","insurance"]:[])];
export type Profile={_id:string;publicId:string;displayName:string;vehicle:"motorcycle"|"bicycle";vehicleDescription:string;participantId?:string;rating?:number;reviewCount?:number;reviews?:CourierReview[];bio?:string;completedTrips?:number;level?:string;nextLevel?:string|null;nextAt?:number|null;progress?:number;activeTrip?:boolean;seriousReport?:boolean;submittedAt?:string;status?:string;phone?:string;plate?:string;dni?:string;reviewNote?:string;paidUntil?:string;approvedUntil?:string;available?:boolean;proofs?:string[]};
export type PricingInfo={economyFactor:number;marketFactor:number;period:string|null;source:string;economyStatus:string;marketStatus:string;marketSamples:number;marketBuyers:number;marketCouriers:number;lastCheckedAt:string|null;lastMarketCheckAt:string|null;routeConfigured:boolean;history:{at:string;kind:string;period?:string;before:number;after:number;observed?:number;applied?:number;target?:number;samples?:number}[]};
export type Config={enabled:boolean;fee:number;termsVersion:string;rates:{base:number;perKm:number;perMinute:number;small:number;medium:number}};
export type PaymentStatus="current"|"overdue"|"unpaid";
export type Availability={enabled:boolean;identity:boolean;documents:boolean;consent:boolean;payment:PaymentStatus;canActivate:boolean;active:boolean;registeredAvailable:boolean;paidUntil:string|null;approvedUntil:string|null;status:string};
export type Service={enabled:boolean;fee:number;availability:Availability|null};
export const courierDate=(v?:string|null)=>v?new Date(v).toLocaleDateString("es-AR",{timeZone:"America/Argentina/Cordoba"}):"Sin registrar";
export const paymentLabels:Record<PaymentStatus,string>={current:"Al día",overdue:"Vencida",unpaid:"Sin pago registrado"};
export type Nearby={count:number;items:Profile[]};
export type Quote=Nearby&{amount:number;quoteToken:string;distanceKm:number;durationMinutes?:number;method?:string;multiplier?:number;breakdown?:{base:number;distance:number;time:number;package:number;market?:number;demand:number};pricingEconomyFactor?:number;pricingMarketFactor?:number;pickup:string;size:string};
export type Job={_id:string;order:string|null;candidateCount:number;queuedCount:number;declinedCount:number;offerRound:number;offerUntil:string|null;deliveryReportedAt?:string|null;state:string;businessName:string;area:string;size:string;packageDescription:string;distanceKm:number;durationMinutes?:number;quoteMethod?:string;estimate:number;offeredAmount:number;agreedAmount?:number;expiresAt:string;isRequester:boolean;isCourier:boolean;canRespond?:boolean;canHide?:boolean;counteroffers:{courier:string;amount:number;name?:string}[];review?:{rating:number;comment:string;createdAt?:string};senderReview?:CourierReview;reported:boolean;pickup?:string;pickupDistanceKm?:number|null;destination?:string;assigned?:Profile;requesterId?:string};
export async function courier<T>(path:string,opts:RequestInit={}):Promise<T>{
 const token=localStorage.getItem("marketplace_token");if(!token)throw new Error("Iniciá sesión para continuar.");
 const res=await fetch(COURIER_API+"/courier"+path,{...opts,cache:"no-store",headers:{Authorization:"Bearer "+token,...(!(opts.body instanceof FormData)?{"Content-Type":"application/json"}:{}),...opts.headers}});
 const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.message||"No se pudo completar la operación.");return data as T;
}
export const post=(data:object,method="POST"):RequestInit=>({method,body:JSON.stringify(data)});
export async function openChat(id:string){
 const token=localStorage.getItem("marketplace_token");const res=await fetch(COURIER_API+"/chat/start",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({participantId:id})});const data=await res.json();if(!res.ok||!data._id)throw Error("No se pudo abrir el chat.");return "/chatpage?conversationId="+encodeURIComponent(data._id);
}
export async function imageFile(file:File):Promise<Blob>{
 if(!file.type.startsWith("image/")||file.size>20*1024*1024)throw Error("Elegí una imagen de hasta 20 MB.");
 const url=URL.createObjectURL(file);
 try{const image=new Image();image.src=url;await image.decode();const scale=Math.min(1,1400/Math.max(image.width,image.height));const canvas=document.createElement("canvas");canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);const ctx=canvas.getContext("2d");if(!ctx)throw Error("Imagen no disponible.");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
 for(const quality of [.9,.8,.68,.55]){const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));if(blob&&blob.size<750*1024)return blob;}throw Error("La foto pesa demasiado. Elegí otra.");
 }finally{URL.revokeObjectURL(url);}
}

export type CourierReview={rating:number;comment:string;createdAt?:string};
export type SenderReputation={rating:number;reviewCount:number;reviews:CourierReview[]};
export type Coordinates=[number,number];
export type StreetRoute={coordinates:Coordinates[];origin:Coordinates;distanceKm:number;durationMinutes:number;method:"osm-road";profile?:"motorcycle"|"bicycle"};
export type TripTracking={job:Job;points:{pickup:Coordinates;destination:Coordinates;pickupAddress:string;destinationAddress:string}|null;courier:{name:string;vehicle:"motorcycle"|"bicycle";publicId:string}|null;location:{coords:Coordinates;accuracy:number;at:string;route:StreetRoute|null}|null;lastUpdate:string|null;near:boolean;plannedRoute?:StreetRoute|null};
