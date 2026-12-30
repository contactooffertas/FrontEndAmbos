import type {Metadata} from "next";
import {notFound} from "next/navigation";
import MainLayout from "../../componentes/MainLayout";
import CampaignPublicPage from "../../componentes/CampaignPublicPage";
import {CAMPAIGN_SHARE,CAMPAIGN_SITE,campaignShareUrl,campaignTypeFromSlug} from "../../lib/promoShare";

type Props={params:Promise<{evento:string}>};
export const dynamicParams=false;
export function generateStaticParams(){return Object.values(CAMPAIGN_SHARE).map(c=>({evento:c.slug}));}

export async function generateMetadata({params}:Props):Promise<Metadata>{
 const type=campaignTypeFromSlug((await params).evento);
 if(!type)return {};
 const c=CAMPAIGN_SHARE[type];
 const url=campaignShareUrl(type);
 const image=CAMPAIGN_SITE+c.image;
 return {
   title:c.name+" | Ofertas de Rosario Market",
   description:c.description,
   alternates:{canonical:url},
   openGraph:{type:"website",siteName:"Rosario Market",locale:"es_AR",url,title:c.name+" en Rosario Market",description:c.description,images:[{url:image,width:1200,height:630,type:"image/jpeg",alt:"Carpincho de "+c.name+" de Rosario Market"}]},
   twitter:{card:"summary_large_image",title:c.name+" en Rosario Market",description:c.description,images:[image]},
 };
}
export default async function Page({params}:Props){
 const type=campaignTypeFromSlug((await params).evento);
 if(!type)notFound();
 return <MainLayout><CampaignPublicPage type={type}/></MainLayout>;
}
