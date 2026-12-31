"use client";
import { Store,MessageCircle,ShieldCheck } from "lucide-react";
import Link from "next/link";
import {createContext,useContext,type ComponentProps} from "react";
import {useAdminContact} from "../context/AdminContactContext";
import styles from "./StoreAction.module.css";

const ContactAction=createContext(false);
export function StoreLink({href,children,videoId,productId,...props}:Omit<ComponentProps<typeof Link>,"href">&{href:string;videoId?:string;productId?:string}){
  const adminId=useAdminContact();
  const match=href.match(/^\/negocio\/([^/?#]+)(?:\?([^#]*))?$/);
  const contact=Boolean(adminId&&match?.[1]===adminId);
  const query=new URLSearchParams();
  const product=productId||(match?.[2]?new URLSearchParams(match[2]).get("p"):null);
  if(product)query.set("producto",product);
  if(videoId)query.set("video",videoId);
  const dest=contact?"/contactar/"+adminId+(query.size?"?"+query.toString():""):href;
  return <Link {...props} href={dest} aria-label={contact?"Contactar a Rosario Market - Oficial":props["aria-label"]}><ContactAction.Provider value={contact}>{children}</ContactAction.Provider></Link>;
}
export default function StoreAction(){
  const contact=useContext(ContactAction);
  return <span className={styles.action+(contact?" "+styles.official:"")}>{contact?<><MessageCircle size={18} aria-hidden="true"/><span>Contactar <span className={styles.officialTag}><ShieldCheck size={13} aria-hidden="true"/> Oficial</span></span></>:<><Store size={18} aria-hidden="true"/><span>Entrar a la tienda</span></>}</span>;
}
