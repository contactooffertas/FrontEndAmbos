"use client";
import {useEffect} from "react";

/** Restore the original brand palette, regardless of previously saved preferences. */
export default function AppearanceRoot(){
 useEffect(()=>{
  document.documentElement.removeAttribute("data-rm-mode");
  document.documentElement.style.colorScheme="light";
  try{localStorage.removeItem("rm-mode");}catch{}
 },[]);
 return null;
}
