"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useParams} from "next/navigation";
import MainLayout from "../../../componentes/MainLayout";
import {CourierReputation,PrivateImage} from "../../../componentes/CourierUI";
import {useAuth} from "../../../context/authContext";
import {courier,type Profile} from "../../../lib/courier";
export default function Page(){
 const params=useParams<{id:string}>(),id=params?.id||"",{user,loading}=useAuth(),[profile,setProfile]=useState<Profile|null>(null),[error,setError]=useState("");
 useEffect(()=>{setProfile(null);setError("");if(id&&user&&user.role!=="admin")void courier<Profile>("/profile/"+encodeURIComponent(id)).then(setProfile).catch(e=>setError(e.message));},[id,user?.id]);
 return <MainLayout><main className="rm-courier rm-courier-page"><Link className="rm-courier-secondary" href="/cadeteria">Volver a Cadetería</Link>{loading?<p>Cargando…</p>:!user?<Link className="rm-courier-btn" href="/login" onClick={()=>localStorage.setItem("post_login_redirect","/cadeteria/perfil/"+id)}>Ingresar para ver perfil</Link>:user.role==="admin"?<Link className="rm-courier-btn" href="/cadeteria/admin">Administrar Cadetería</Link>:error?<p className="rm-courier-message" role="alert">{error}</p>:profile?<section className="rm-courier-panel"><div className="rm-courier-person-top"><PrivateImage path={"/photo/"+profile._id} alt={"Foto de "+profile.displayName} classes="rm-courier-avatar"/><div><h1>{profile.displayName}</h1><p>{profile.publicId} · Identidad revisada</p></div></div><CourierReputation profile={profile} expanded/><section className="rm-courier-panel"><h2>Comentarios de entregas confirmadas</h2>{profile.reviews?.length?profile.reviews.map((r,i)=><div key={i} className="rm-courier-reputation"><strong>★ {r.rating}/5</strong>{r.comment&&<p>{r.comment}</p>}</div>):<p>Todavía no hay comentarios.</p>}</section>{profile.bio&&<p>{profile.bio}</p>}<div className="rm-courier-vehicle"><PrivateImage path={"/photo/"+profile._id+"?kind=vehicle"} alt="Vehículo verificado" classes="rm-courier-vehicle-photo"/><div><strong>{profile.vehicle==="motorcycle"?"Moto":"Bicicleta"}</strong><p>{profile.vehicleDescription}</p></div></div><Link className="rm-courier-btn" href="/cadeteria#solicitar-envio">Solicitar envío</Link><small>Las valoraciones corresponden a entregas confirmadas. El nivel refleja cantidad de viajes, no una garantía de seguridad.</small></section>:<p>Cargando perfil…</p>}</main></MainLayout>
}
