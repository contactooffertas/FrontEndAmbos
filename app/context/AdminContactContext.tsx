"use client";
import {createContext,useContext,useEffect,useState} from "react";
const API="https://new-backend-lovat.vercel.app/api";
const ContactContext=createContext<string|null>(null);
export function AdminContactProvider({children}:{children:React.ReactNode}){
  const [id,setId]=useState<string|null>(null);
  useEffect(()=>{
    let alive=true;
    async function refresh(){
      try{
        const response=await fetch(API+"/business/contact-admin",{cache:"no-store"});
        if(response.ok){const d=await response.json();if(alive)setId(d.businessId||null);}
      }catch{}
    }
    void refresh();
    window.addEventListener("focus",refresh);
    window.addEventListener("rm-business-updated",refresh);
    const timer=setInterval(refresh,90000);
    return()=>{alive=false;clearInterval(timer);window.removeEventListener("focus",refresh);window.removeEventListener("rm-business-updated",refresh);};
  },[]);
  return <ContactContext.Provider value={id}>{children}</ContactContext.Provider>;
}
export function useAdminContact(){return useContext(ContactContext);}
