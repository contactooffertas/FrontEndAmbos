import {LodgingPage,lodgingMetadata} from "../lib/lodgingPage";
export const dynamic="force-dynamic";
export const generateMetadata=()=>lodgingMetadata();
export default async function Page({searchParams}:{searchParams:Promise<{q?:string}>}){const q=(await searchParams).q;return <LodgingPage query={typeof q==="string"?q.slice(0,120):""}/>;}
