"use client";
import {useEffect,useState} from "react";
import {Sun,Check,Palette} from "lucide-react";
import MainLayout from "../componentes/MainLayout";
import {themes} from "../lib/promo";
type NativeIcon={setIcon:(id:string)=>void;getIcon:()=>string};
function bridge(){return (window as Window & {RosarioMarketAppearance?:NativeIcon}).RosarioMarketAppearance;}
export default function Appearance(){
 const [icon,setIcon]=useState("clasico");const [native,setNative]=useState(false);const [message,setMessage]=useState("");
 useEffect(()=>{const b=bridge();setNative(!!b);setIcon(b?.getIcon()||localStorage.getItem("rm-icon")||"clasico");},[]);
 function selectIcon(v:string){const b=bridge();if(b){b.setIcon(v);setMessage("El lanzador de Android puede tardar en actualizar el icono.");}else{setMessage("Vista previa guardada. El icono del lanzador se puede cambiar desde la versión Android compatible.");}localStorage.setItem("rm-icon",v);setIcon(v);}
 return <MainLayout><div className="rm-settings"><h1><Palette/> Apariencia</h1><p>Personalizá el icono de Rosario Market sin cambiar su diseño original.</p>
 <section className="rm-panel"><h2><Sun size={22}/> Diseño estándar</h2><p>Rosario Market mantiene su apariencia original en todos los dispositivos.</p></section>
 <section className="rm-panel"><h2>Icono de Rosario Market</h2><p>{native?"Conservá nuestra bolsa, elegí tu color.":"Vista previa de los cinco estilos del icono Android."}</p><div className="rm-theme-grid">{themes.map(t=><button key={t.id} aria-pressed={icon===t.id} onClick={()=>selectIcon(t.id)}><span className="rm-icon-preview" style={{background:t.color}}><img src="/assets/navbarbolsa.png" alt=""/></span>{t.name}{icon===t.id&&<Check size={16}/>}</button>)}</div><p role="status">{message}</p></section>
 </div></MainLayout>;
}
