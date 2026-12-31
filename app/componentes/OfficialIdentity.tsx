"use client";
import Link from "next/link";
import {ShieldCheck,Store,MessageCircle} from "lucide-react";
import {useAdminContact,useCertifiedIdentity} from "../context/AdminContactContext";
import css from "./OfficialIdentity.module.css";

export const OFFICIAL_NAME="Rosario Market - Oficial";
export const OFFICIAL_LOGO="/assets/navbarbolsa.png";
export function useOfficialBusiness(businessId?:string|null){
  const officialId=useAdminContact();
  return Boolean(businessId&&officialId&&String(businessId)===officialId);
}
export function OfficialBadge({businessId,full=false}:{businessId?:string|null;full?:boolean}){
  const official=useOfficialBusiness(businessId);
  const certified=useCertifiedIdentity("business",businessId);
  if(!official)return certified?<CertifiedBadge/>:null;
  return <span className={css.badge} title="Identidad exclusiva de la cuenta administradora de Rosario Market"><ShieldCheck size={16} aria-hidden="true"/>{full?"Cuenta oficial exclusiva":"Oficial"}</span>;
}
function CertifiedBadge(){
  return <span className={css.certified} title="Identidad y nombre certificados por la administración de Rosario Market. No implica garantía de compra ni de matrícula profesional."><ShieldCheck size={15} aria-hidden="true"/> Oficial</span>;
}
export function ProfessionalIdentityBadge({id}:{id?:string|null}){
  return useCertifiedIdentity("professional",id)?<CertifiedBadge/>:null;
}
export function OfficialBusinessLink({businessId,compact=false}:{businessId?:string|null;compact?:boolean}){
  const official=useOfficialBusiness(businessId);
  if(!official)return null;
  return <Link href={"/negocio/"+businessId} className={css.view+(compact?" "+css.compact:"")}><Store size={16} aria-hidden="true"/>{compact?"Ver negocio":"Ver negocio oficial"}</Link>;
}
export function OfficialCategory(){
  return <span className={css.category}><ShieldCheck size={15} aria-hidden="true"/>Oficial</span>;
}
export function OfficialAdminLabel(){
  return <span className={css.admin}><ShieldCheck size={18} aria-hidden="true"/> Administración de Rosario Market</span>;
}

/** Only render discoverability once the server confirms the unique official ID. */
export function OfficialStoreSpotlight(){
  const id=useAdminContact();
  if(!id)return null;
  return <aside className={css.spotlight} aria-label="Tienda oficial de Rosario Market">
    <div className={css.spotInfo}><img src={OFFICIAL_LOGO} alt="" width={54} height={54}/>
      <div><OfficialCategory/><h3>{OFFICIAL_NAME}</h3><p>Rosario</p><p>Contactá directamente con la administración.</p></div>
    </div>
    <div className={css.spotActions}>
      <Link href={"/contactar/"+id} className={css.spotContact}><MessageCircle size={19} aria-hidden="true"/>Contactar</Link>
      <Link href={"/negocio/"+id} className={css.spotStore}><Store size={19} aria-hidden="true"/>Ver tienda oficial</Link>
    </div>
  </aside>;
}
export function OfficialNavLink(){
  const id=useAdminContact();
  if(!id)return null;
  return <Link href={"/negocio/"+id} className={"category-item "+css.navOfficial} aria-label="Tienda oficial de Rosario Market" title="Rosario Market - Oficial"><ShieldCheck size={25} aria-hidden="true"/><span>Oficial</span></Link>;
}
export function isOfficialSearch(query:string){
  const normal=query.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  return normal==="oficial"||normal==="tienda oficial"||normal.includes("rosario market")||normal.includes("rosariomarket");
}

