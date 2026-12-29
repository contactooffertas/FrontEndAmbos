"use client";
import MarketImage from "../componentes/MarketImage";
import { useState } from "react";
import s from "./wanted.module.css";

export function Photo({src, compact=false}:{src?:string|null; compact?:boolean}) {
  const [broken,setBroken]=useState<string|null>(null);
  const photo=src && src!==broken ? src : null;
  return <div className={[s.photo, compact?s.thumb:"",photo?"":s.brand].join(" ")}>
    <MarketImage width={512} height={512}
      src={photo || "/assets/navbarbolsa.png"}
      alt={photo?"Foto de referencia del pedido":"Rosario Market"}
      onError={()=>{if(photo)setBroken(photo)}}/>
  </div>;
}
