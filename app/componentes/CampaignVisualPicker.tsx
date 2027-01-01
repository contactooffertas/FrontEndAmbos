"use client";
import type {CampaignVisuals} from "../lib/promo";
import {campaignImages,campaignImageUrl} from "../lib/promoVisual";
import styles from "./CampaignVisualPicker.module.css";

export default function CampaignVisualPicker({value,onChange,disabled=false}:{value:CampaignVisuals;onChange:(value:CampaignVisuals)=>void;disabled?:boolean}){
 return <fieldset className={styles.picker} disabled={disabled}>
  <legend>Imágenes del Capi</legend>
  {(["normal","urgent"] as const).map(slot=><div key={slot}>
   <p className={styles.label}>{slot==="normal"?"Imagen principal":"Imagen de cuenta regresiva"}</p>
   <div className={styles.grid} role="group" aria-label={slot==="normal"?"Imagen principal":"Imagen de cuenta regresiva"}>
    {campaignImages.map(image=><button type="button" key={image.id} className={styles.option} aria-pressed={value[slot]===image.id} aria-label={image.label} disabled={value[slot==="normal"?"urgent":"normal"]===image.id} onClick={()=>onChange({...value,[slot]:image.id})}>
     <img src={campaignImageUrl(image.id)} alt="" width={76} height={100} loading="lazy"/><span>{image.label.replace("Capi ","")}</span>
    </button>)}
   </div>
  </div>)}
  <label className={styles.timing}>Cambiar a la segunda imagen<select value={value.window} onChange={e=>onChange({...value,window:e.target.value as CampaignVisuals["window"]})}>
   <option value="both">2 horas antes de iniciar y de terminar</option>
   <option value="start">Solo 2 horas antes de iniciar</option>
   <option value="end">Solo las últimas 2 horas del evento</option>
  </select></label>
  <small>El cambio es automático. Fuera de ese período vuelve la imagen principal.</small>
 </fieldset>
}
