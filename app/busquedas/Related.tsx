"use client";
import {OfficialBadge,OfficialBusinessLink,ProfessionalIdentityBadge} from "../componentes/OfficialIdentity";
import StoreAction, {StoreLink} from "../componentes/StoreAction";
import Link from "next/link";
import { ArrowUpRight, Store, BriefcaseBusiness } from "lucide-react";
import { useEffect, useState } from "react";
import { wanted } from "./api";
import s from "./wanted.module.css";

type Match = {id:string;name:string;service:boolean;product?:{id:string;name:string}};

export function Related({id}:{id:string}){
  const [items,setItems]=useState<Match[]>([]);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  const [expanded,setExpanded]=useState(false);
  useEffect(()=>{
    let active=true;
    wanted<Match[]>("/"+id+"/related").then(result=>{
      if(active){setItems(result);setError(false)}
    }).catch(()=>{if(active)setError(true)});
    return ()=>{active=false};
  },[id,retry]);
  if(error)return <p>No pudimos cargar las sugerencias. <button className={s.secondary} onClick={()=>setRetry(v=>v+1)}>Reintentar</button></p>;
  if(!items.length)return null;
  const service=items[0].service;
  return <aside className={s.related} aria-label="Sugerencias para tu búsqueda">
    <h2>{service?"Profesionales":"Negocios"} relacionados con tu búsqueda</h2>
    <p>{service?"Estos perfiles ofrecen el oficio que buscás. Consultá disponibilidad.":"Estos negocios podrían tener lo que buscás. Confirmá precio y disponibilidad con cada tienda."}</p>
    {items.slice(0,expanded?items.length:3).map(item=>{
      const href=(item.service?"/servicios/":"/negocio/")+item.id;
      return <div key={item.id} className={s.shop}>
        {item.service?<BriefcaseBusiness aria-hidden/>:<Store aria-hidden/>}
        <div><strong>{item.name}</strong>{item.service?<ProfessionalIdentityBadge id={item.id}/>:<OfficialBadge businessId={item.id}/>}
          {item.product?<small>Producto relacionado · <Link href={href+"?p="+item.product.id}>{item.product.name}</Link></small>
            :<small>{item.service?"Coincide con el oficio":"Coincide con el rubro"}</small>}
        </div>
        <StoreLink href={href} productId={item.product?.id} aria-label={(item.service?"Ver perfil de ":"Entrar a la tienda de ")+item.name}>
          {item.service?<>Ver perfil <ArrowUpRight size={16} aria-hidden/></>:<StoreAction/>}
        </StoreLink>{!item.service&&<OfficialBusinessLink businessId={item.id}/>}
      </div>;
    })}
    {items.length>3&&<button type="button" className={s.secondary} aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      {expanded?"Mostrar menos":"Ver más sugerencias"}
    </button>}
  </aside>;
}
