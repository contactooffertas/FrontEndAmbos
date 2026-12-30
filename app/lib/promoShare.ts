import type {Campaign} from "./promo";

export const CAMPAIGN_SITE="https://www.rosariomarket.com.ar";
export const CAMPAIGN_SHARE={
 CYBER:{slug:"cyber-monday",name:"Cyber Monday",image:"/assets/campaigns/cyber-share.jpg",mascot:"/assets/campaigns/cyber.webp",description:"Descubrí las fechas y las ofertas de Cyber Monday de los comercios locales de Rosario Market."},
 BLACK:{slug:"black-friday",name:"Black Friday",image:"/assets/campaigns/black-share.jpg",mascot:"/assets/campaigns/black.webp",description:"Descubrí las fechas y las ofertas de Black Friday de los comercios locales de Rosario Market."},
} as const;

export type CampaignType=Campaign["type"];
export const campaignTypeFromSlug=(slug:string):CampaignType|null=>slug===CAMPAIGN_SHARE.CYBER.slug?"CYBER":slug===CAMPAIGN_SHARE.BLACK.slug?"BLACK":null;
export const campaignShareUrl=(type:CampaignType)=>CAMPAIGN_SITE+"/campana/"+CAMPAIGN_SHARE[type].slug;
