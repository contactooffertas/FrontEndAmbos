"use client";
import {createContext,useContext,useEffect,useState} from "react";
const API="https://new-backend-lovat.vercel.app/api";
const ContactContext=createContext<string|null>(null);
const IdentityContext=createContext<{business:string[];professional:string[]}>({business:[],professional:[]});
export function AdminContactProvider({children}:{children:React.ReactNode}){
  const [id,setId]=useState<string|null>(null);
  const [identities,setIdentities]=useState<{business:string[];professional:string[]}>({business:[],professional:[]});
  useEffect(()=>{
    let alive=true, identityRevision=0;
    async function refresh(){
      try{
        const response=await fetch(API+"/business/contact-admin",{cache:"no-store"});
        if(response.ok){const d=await response.json();if(alive)setId(d.businessId||null);}
      }catch{}
    }
    async function refreshIdentities(){
      const revision=++identityRevision;
      try{
        const r=await fetch(API+"/business/verified-identities",{cache:"no-store"});
        const d=r.ok?await r.json():null;
        if(alive&&revision===identityRevision)setIdentities({business:Array.isArray(d?.business)?d.business:[],professional:Array.isArray(d?.professional)?d.professional:[]});
      }catch{if(alive&&revision===identityRevision)setIdentities({business:[],professional:[]});}
    }
    const update=()=>{void refresh();void refreshIdentities();};
    update();
    window.addEventListener("focus",update);
    window.addEventListener("rm-business-updated",update);
    const timer=setInterval(update,60000);
    return()=>{alive=false;clearInterval(timer);window.removeEventListener("focus",update);window.removeEventListener("rm-business-updated",update);};
  },[]);
  return <ContactContext.Provider value={id}><IdentityContext.Provider value={identities}>{children}</IdentityContext.Provider></ContactContext.Provider>;
}
export function useAdminContact(){return useContext(ContactContext);}

export function useCertifiedIdentity(kind:"business"|"professional",id?:string|null){const entries=useContext(IdentityContext);return Boolean(id&&entries[kind].includes(String(id)));}
