import {GraduationCap,MapPin} from "lucide-react";
import {distanceLabel,type Lodging} from "../lib/lodging";
export default function LodgingInstitutionDistances({item}:{item:Lodging}){
 const institutions=item.nearbyInstitutions||[];
 if(!institutions.length)return null;
 return <div className="ld-campus-distances">
  <h3><GraduationCap size={19} className="shrink-0 text-[#EA580C]"/> Distancias a centros de estudio</h3>
  <ul>{institutions.map(i=><li key={i.slug}><a href={"https://www.google.com/maps/dir/?"+new URLSearchParams({api:"1",origin:item.location.coordinates[1]+","+item.location.coordinates[0],destination:i.lat+","+i.lng,travelmode:"walking"}).toString()} target="_blank" rel="noopener noreferrer"><span>{i.name}<small>Ver recorrido a pie</small></span><strong><MapPin size={14}/>{distanceLabel(i.distanceMeters)}</strong></a></li>)}</ul>
  <p>Distancias aproximadas en línea recta desde el alojamiento.</p>
 </div>;
}
