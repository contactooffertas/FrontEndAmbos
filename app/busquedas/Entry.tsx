"use client";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { useEffect,useState } from "react";
import { wanted } from "./api";
import styles from "./wanted.module.css";

export function useWantedCount(signedIn:boolean){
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
  return signedIn ? count : 0;
}

export function WantedLink({count,dock=false,current=false}:{count:number;dock?:boolean;current?:boolean}){
  return <Link aria-current={current?"page":undefined} href="/busquedas" title="Estoy buscando" aria-label={"Estoy buscando"+(count?", "+count+" avisos sin leer":"")} className={dock?"rmWanted":"category-item"} style={{position:"relative"}}>
    {dock?<Megaphone size={24}/>:<img src="/assets/cadeteria/wanted.webp" className="rm-brand-nav-icon" alt="" aria-hidden="true"/>}{count>0&&<b className={dock?undefined:styles.badge}>{count>99?"99+":count}</b>}
    {dock&&<span>Estoy buscando</span>}
  </Link>;
}
export function WantedBanner(){
  return <Link className={styles.banner} href="/busquedas?nuevo=1">
    <Megaphone aria-hidden size={26}/><span><strong>¿No encontrás lo que buscás?</strong><br/>Pedí ofertas a negocios y profesionales de tu zona.</span>
    <b>Estoy buscando →</b>
  </Link>;
}

