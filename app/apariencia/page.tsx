"use client";
import {useEffect,useState} from "react";
import {Moon,Sun,Monitor,Check,Palette} from "lucide-react";
import MainLayout from "../componentes/MainLayout";
import {applyMode,Mode} from "../componentes/AppearanceRoot";
import {themes} from "../lib/promo";
type NativeIcon={setIcon:(id:string)=>void;getIcon:()=>string};
function bridge(){return (window as Window & {RosarioMarketAppearance?:NativeIcon}).RosarioMarketAppearance;}
export default function Appearance(){
 const [mode,setMode]=useState<Mode>("system");const [icon,setIcon]=useState("clasico");const [native,setNative]=useState(false);const [message,setMessage]=useState("");
 useEffect(()=>{const v=localStorage.getItem("rm-mode");if(v==="dark"||v==="light")setMode(v);const b=bridge();setNative(!!b);setIcon(b?.getIcon()||localStorage.getItem("rm-icon")||"clasico");},[]);
 function selectMode(v:Mode){setMode(v);localStorage.setItem("rm-mode",v);applyMode(v);}
 function selectIcon(v:string){const b=bridge();if(b){b.setIcon(v);setMessage("El lanzador de Android puede tardar en actualizar el icono.");}else{setMessage("Vista previa guardada. El icono del lanzador se puede cambiar desde la versión Android compatible.");}localStorage.setItem("rm-icon",v);setIcon(v);}
 return <MainLayout><div className="rm-settings"><h1><Palette/> Apariencia</h1><p>Elegí cómo querés ver Rosario Market en este dispositivo.</p>
 <section className="rm-panel"><h2>Modo de pantalla</h2><div className="rm-theme-grid">{([{id:"light",label:"Claro",Icon:Sun},{id:"dark",label:"Oscuro",Icon:Moon},{id:"system",label:"Automático",Icon:Monitor}] as const).map(({id,label,Icon})=><button key={id} aria-pressed={mode===id} onClick={()=>selectMode(id)}><Icon size={25}/>{label}{mode===id&&<Check size={16}/>}</button>)}</div></section>
 <section className="rm-panel"><h2>Icono de Rosario Market</h2><p>{native?"Conservá nuestra bolsa, elegí tu color.":"Vista previa de los cinco estilos del icono Android."}</p><div className="rm-theme-grid">{themes.map(t=><button key={t.id} aria-pressed={icon===t.id} onClick={()=>selectIcon(t.id)}><span className="rm-icon-preview" style={{background:t.color}}><img src="/assets/navbarbolsa.png" alt=""/></span>{t.name}{icon===t.id&&<Check size={16}/>}</button>)}</div><p role="status">{message}</p></section>
 </div></MainLayout>;
}
