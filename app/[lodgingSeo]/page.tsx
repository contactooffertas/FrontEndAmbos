import {notFound} from "next/navigation";
import {LodgingPage,lodgingMetadata} from "../lib/lodgingPage";
export const dynamic="force-dynamic";
type Props={params:Promise<{lodgingSeo:string}>};
const valid=(s:string)=>/^alquiler-estudiantes-rosario-\d{4}$|^pensiones-y-residencias-cerca-de-[a-z0-9-]+$/.test(s);
export async function generateMetadata({params}:Props){const {lodgingSeo:slug}=await params;if(!valid(slug))return {robots:{index:false,follow:false}};return lodgingMetadata(slug);}
export default async function Page({params}:Props){const {lodgingSeo:slug}=await params;if(!valid(slug))notFound();return <LodgingPage slug={slug}/>;}
