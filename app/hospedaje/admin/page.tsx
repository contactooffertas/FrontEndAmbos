"use client";
import Link from "next/link";
import LodgingIcon from "../../componentes/LodgingIcon";
import MainLayout from "../../componentes/MainLayout";
import AdminLodgingPanel from "../../componentes/AdminLodgingPanel";
import {useAuth} from "../../context/authContext";
export default function Page(){
 const {user,loading}=useAuth();
 return <MainLayout><main className="rm-lodging mx-auto max-w-3xl px-4 pb-24 pt-5 text-slate-900">
  <Link href="/admin" className="font-semibold text-orange-800">← Administración</Link>
  <h1 className="my-3 flex items-center gap-2 text-3xl font-bold text-[#12344d]"><LodgingIcon size={28}/> Solicitudes de hospedaje</h1>
  {loading?<p>Cargando…</p>:user?.role==="admin"?<AdminLodgingPanel/>:<p>Esta sección está reservada a administración.</p>}
 </main></MainLayout>
}
