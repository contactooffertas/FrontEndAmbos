import MainLayout from "../componentes/MainLayout";
import {Suspense} from "react";
import {Feed} from "./Feed";
export const metadata={title:"Videos de negocios",alternates:{canonical:"/videos"}};
export default function Page(){
  return <MainLayout><Suspense fallback={<p>Cargando videos…</p>}><Feed/></Suspense></MainLayout>;
}
