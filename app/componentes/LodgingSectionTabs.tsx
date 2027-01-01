import Link from "next/link";
import { Building2, ClipboardList, Search } from "lucide-react";
const tabs=[
 {key:"directory",label:"Hospedaje",href:"/hospedaje-en-rosario",Icon:Search},
 {key:"mine",label:"Mis hospedajes",href:"/hospedaje/gestion",Icon:Building2},
 {key:"requests",label:"Solicitudes",href:"/hospedaje/solicitudes",Icon:ClipboardList},
] as const;
export default function LodgingSectionTabs({active}:{active:typeof tabs[number]["key"]}){
 return <nav className="ld-section-tabs" aria-label="Secciones de hospedaje">{tabs.map(({key,label,href,Icon})=><Link key={key} href={href} aria-current={active===key?"page":undefined}><Icon size={19} aria-hidden="true"/><span>{label}</span></Link>)}</nav>;
}
