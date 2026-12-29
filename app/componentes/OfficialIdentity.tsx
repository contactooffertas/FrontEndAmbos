"use client";
import Link from "next/link";
import {ShieldCheck,Store} from "lucide-react";
import {useAdminContact} from "../context/AdminContactContext";
import css from "./OfficialIdentity.module.css";

export const OFFICIAL_NAME="Rosario Market - Oficial";
export function useOfficialBusiness(businessId?:string|null){
  const officialId=useAdminContact();
  return Boolean(businessId&&officialId&&String(businessId)===officialId);
}
export function OfficialBadge({businessId,full=false}:{businessId?:string|null;full?:boolean}){
  const official=useOfficialBusiness(businessId);
  if(!official)return null;
  return <span className={css.badge} title="Identidad exclusiva de la cuenta administradora de Rosario Market"><ShieldCheck size={16} aria-hidden="true"/>{full?"Cuenta oficial exclusiva":"Oficial"}</span>;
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
