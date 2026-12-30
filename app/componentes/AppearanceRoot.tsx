"use client";
import {useEffect} from "react";
export type Mode="light"|"dark"|"system";
export function applyMode(mode:Mode){
 const dark=mode==="dark"||(mode==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
 document.documentElement.dataset.rmMode=dark?"dark":"light";
 document.documentElement.style.colorScheme=dark?"dark":"light";
}
export default function AppearanceRoot(){
 useEffect(()=>{
 const apply=()=>{const v=localStorage.getItem("rm-mode");applyMode(v==="light"||v==="dark"?v:"system");};
 const m=window.matchMedia("(prefers-color-scheme: dark)");
 apply();m.addEventListener("change",apply);window.addEventListener("storage",apply);
 return()=>{m.removeEventListener("change",apply);window.removeEventListener("storage",apply);};
 },[]);return null;
}
