import type {Metadata} from "next";
import {notFound} from "next/navigation";
import Link from "next/link";
import MainLayout from "../componentes/MainLayout";
import HospedajeDirectory from "../componentes/HospedajeDirectory";
import {lodgingConfig,type LodgingConfig} from "./lodging";
import {lodgingSeo,generalLodgingSeo,institutionSlug,jsonLd,HOSPEDAJE_PATH,HOSPEDAJE_SITE} from "./hospedajeSeo";
export async function getConfig():Promise<LodgingConfig>{return lodgingConfig();}
function resolve(config:LodgingConfig,slug?:string){
 const seo=lodgingSeo();
 if(!config.active)return null;
 if(!slug)return {seo:generalLodgingSeo,path:HOSPEDAJE_PATH,institution:""};
 const year=slug.match(/^alquiler-estudiantes-rosario-(\d{4})$/);
 if(year&&[seo.targetYear,seo.secondaryYear].includes(Number(year[1])))return {seo:lodgingSeo(new Date(),undefined,Number(year[1])),path:"/"+slug,institution:""};
 const institution=config.institutions.find(i=>institutionSlug(i.slug)===slug);
 if(institution)return {seo:lodgingSeo(new Date(),institution.name),path:"/"+slug,institution:institution.slug};
 return null;
}
export async function lodgingMetadata(slug?:string):Promise<Metadata>{
 try{const config=await getConfig(),result=resolve(config,slug);if(!result)return {title:"Hospedaje no disponible",robots:{index:false,follow:false}};return {title:result.seo.title,description:result.seo.description,keywords:result.seo.keywords,alternates:{canonical:HOSPEDAJE_SITE+result.path},openGraph:{title:result.seo.title,description:result.seo.description,url:HOSPEDAJE_SITE+result.path,siteName:"Rosario Market",locale:"es_AR",type:"website",images:[{url:"/assets/offerton.png",alt:"Rosario Market"}]}};}
 catch{return {title:"Hospedaje temporalmente no disponible",robots:{index:false,follow:false}};}
}
const faq=[{q:"¿Cómo encuentro alojamiento cerca de mi facultad?",a:"Elegí una universidad, facultad o dirección de destino. Calculamos la distancia desde cada hospedaje hasta el lugar de estudio, independientemente de dónde estés buscando."},{q:"¿Rosario Market cobra comisiones por alquilar?",a:"No. Contactás directamente con el hospedaje para confirmar precio, disponibilidad y condiciones."},{q:"¿Qué significa domicilio verificado?",a:"Significa que la administración revisó el domicilio informado; no garantiza la seguridad, disponibilidad ni las condiciones del alquiler."}];
export async function LodgingPage({slug,query=""}:{slug?:string;query?:string}){
 const config=await getConfig();
 const result=resolve(config,slug);if(!result)notFound();
 const seo=lodgingSeo();
 return <MainLayout><HospedajeDirectory config={config} title={slug?result.seo.title:seo.title} initialStudent={Boolean(slug)||/\b(estudiante[s]?|unr|utn|facultad|universidad|universitaria[s]?)\b/i.test(query)} initialInstitution={result.institution} initialQuery={query}/>
 <section className="rm-lodging mx-auto max-w-5xl px-4 pb-24 text-slate-900"><h2 className="text-xl font-bold text-[#12344d]">Preguntas frecuentes</h2>{faq.map(x=><details key={x.q} className="mt-3 rounded-xl border border-slate-200 bg-white p-4"><summary className="font-bold">{x.q}</summary><p className="mt-2 text-sm">{x.a}</p></details>)}
 <details className="mt-4 rounded-xl border border-slate-200 bg-white p-4"><summary className="font-bold text-[#12344d]">Hospedajes para estudiantes por institución</summary><div className="mt-3 flex flex-wrap gap-2">{config.institutions.map(i=><Link className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#12344d]" key={i.slug} href={"/"+institutionSlug(i.slug)}>{i.name}</Link>)}</div>
 <p className="mt-4 text-sm"><Link className="underline" href={"/"+seo.studentSlug}>Alquiler estudiantes {seo.targetYear}</Link> · <Link className="underline" href={"/"+seo.secondarySlug}>Alquiler estudiantes {seo.secondaryYear}</Link></p></details></section>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({"@context":"https://schema.org","@type":"FAQPage",mainEntity:faq.map(x=>({"@type":"Question",name:x.q,acceptedAnswer:{"@type":"Answer",text:x.a}}))})}}/>
 </MainLayout>
}

