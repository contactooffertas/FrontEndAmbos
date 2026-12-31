import type {Metadata} from "next";
import {notFound} from "next/navigation";
import Link from "next/link";
import MainLayout from "../../componentes/MainLayout";
import LodgingDetailActions from "../../componentes/LodgingDetailActions";
import {lodgingFetch,lodgingConfig,type Lodging} from "../../lib/lodging";
import {HOSPEDAJE_PATH,HOSPEDAJE_SITE,jsonLd} from "../../lib/hospedajeSeo";
export const dynamic="force-dynamic";
type Props={params:Promise<{id:string}>};
async function get(id:string){if(!/^[a-f\d]{24}$/i.test(id))notFound();try{return await lodgingFetch<Lodging>("/lodging/"+id);}catch(e){if((e as {status?:number}).status===404)notFound();throw e;}}
export async function generateMetadata({params}:Props):Promise<Metadata>{const item=await get((await params).id);const url=HOSPEDAJE_SITE+HOSPEDAJE_PATH+"/"+item._id;const description=item.description||`${item.name} · Hospedaje en Rosario. Contacto directo, sin comisiones.`;return {title:item.name+" · Hospedaje en Rosario",description,alternates:{canonical:url},openGraph:{title:item.name,description,url,type:"website",locale:"es_AR",siteName:"Rosario Market",images:[{url:item.image,alt:item.name}]}};}
export default async function Page({params}:Props){
 const item=await get((await params).id),config=await lodgingConfig();
 const url=HOSPEDAJE_SITE+HOSPEDAJE_PATH+"/"+item._id;
 const schema={"@context":"https://schema.org","@type":"LodgingBusiness",name:item.name,url,image:item.image,description:item.description,address:{"@type":"PostalAddress",streetAddress:item.address,addressLocality:"Rosario",addressRegion:"Santa Fe",addressCountry:"AR"},geo:{"@type":"GeoCoordinates",latitude:item.location.coordinates[1],longitude:item.location.coordinates[0]},...(item.price?{priceRange:"ARS "+item.price.amount+" / "+(item.price.unit==="month"?"mes":"noche")}:{}),...(item.reviewCount?{aggregateRating:{"@type":"AggregateRating",ratingValue:item.rating,reviewCount:item.reviewCount,bestRating:5,worstRating:1}}:{})};
 return <MainLayout><div className="mx-auto max-w-3xl px-4 pb-24 pt-5 text-slate-900"><Link className="font-semibold text-orange-800" href={HOSPEDAJE_PATH}>← Volver a Hospedaje</Link><h1 className="my-4 text-3xl font-bold text-[#12344d]">{item.name}</h1><LodgingDetailActions item={item} typeName={config.subcategories.find(s=>s.slug===item.subtype)?.name||item.subtype}/><section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-xl font-bold">Sobre el alojamiento</h2><p className="mt-2 whitespace-pre-line break-words">{item.description||"Consultá condiciones y disponibilidad con el establecimiento."}</p><p className="mt-3 text-sm text-slate-700">{item.address}</p><a href={`https://www.google.com/maps/search/?api=1&query=${item.location.coordinates[1]},${item.location.coordinates[0]}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-orange-800 underline">Ver ubicación en el mapa</a><p className="mt-3 text-sm"><Link href={"/negocio/"+item.business._id} className="text-orange-800 underline">Consultar perfil comercial o reportar</Link>{item.verifiedUntil&&<> · Revisión vigente hasta {new Date(item.verifiedUntil).toLocaleDateString("es-AR")}</>}</p><p className="mt-4 text-sm">La revisión documental no equivale a una inspección oficial ni garantiza la seguridad. Visitá el lugar con una persona de confianza, comprobá condiciones y no adelantes dinero sin verificarlo. Rosario Market no procesa reservas ni pagos.</p></section></div><script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(schema)}}/></MainLayout>
}

