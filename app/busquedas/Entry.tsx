"use client";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { useEffect,useState } from "react";
import { wanted } from "./api";
import styles from "./wanted.module.css";

export function WantedLink({signedIn}:{signedIn:boolean}){
  const [count,setCount]=useState(0);
  useEffect(()=>{
    if (!signedIn) return;
    let active=true;
    const refresh=()=>{
      if(!document.hidden) wanted<{count:number}>("/count")
        .then(data=>{if(active)setCount(data.count)}).catch(()=>{});
    };
    refresh();
    const timer=setInterval(refresh,60000);
    window.addEventListener("wanted-read",refresh);
    window.addEventListener("focus",refresh);
    return ()=>{active=false;clearInterval(timer);window.removeEventListener("wanted-read",refresh);window.removeEventListener("focus",refresh)};
  },[signedIn]);
  return <Link href="/busquedas" title="Estoy buscando" aria-label={"Estoy buscando"+(signedIn&&count?", "+count+" avisos sin leer":"")} className="category-item" style={{position:"relative"}}>
    <Megaphone size={24}/>{signedIn&&count>0&&<b className={styles.badge}>{count>99?"99+":count}</b>}
  </Link>;
}
export function WantedBanner(){
  return <Link className={styles.banner} href="/busquedas?nuevo=1">
    <Megaphone aria-hidden size={26}/><span><strong>¿No encontrás lo que buscás?</strong><br/>Pedí ofertas a negocios y profesionales de tu zona.</span>
    <b>Estoy buscando →</b>
  </Link>;
}
