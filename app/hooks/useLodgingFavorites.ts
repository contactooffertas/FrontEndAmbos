"use client";
import {useCallback,useEffect,useState} from "react";
import {useAuth} from "../context/authContext";
import {lodgingFavoritesKey,LODGING_FAVORITES_EVENT,parseLodgingFavorites,toggleLodgingFavorite} from "../lib/lodgingFavorites";

export function useLodgingFavorites(){
 const {user,loading}=useAuth();
 const key=lodgingFavoritesKey(user?.id);
 const [snapshot,setSnapshot]=useState<{key:string;ids:string[]}|null>(null);
 const [error,setError]=useState("");
 useEffect(()=>{
  if(loading)return;
  const sync=()=>{try{setSnapshot({key,ids:parseLodgingFavorites(localStorage.getItem(key))});setError("");}catch{setSnapshot({key,ids:[]});setError("No pudimos acceder a los favoritos de este dispositivo.");}};
  sync();window.addEventListener("storage",sync);window.addEventListener(LODGING_FAVORITES_EVENT,sync);window.addEventListener("focus",sync);
  return()=>{window.removeEventListener("storage",sync);window.removeEventListener(LODGING_FAVORITES_EVENT,sync);window.removeEventListener("focus",sync);};
 },[key,loading]);
 const ready=!loading&&snapshot?.key===key;
 const toggle=useCallback((id:string)=>{
  if(loading)return;
  try{const ids=toggleLodgingFavorite(parseLodgingFavorites(localStorage.getItem(key)),id);localStorage.setItem(key,JSON.stringify(ids));setSnapshot({key,ids});setError("");window.dispatchEvent(new Event(LODGING_FAVORITES_EVENT));}
  catch{setError("No pudimos guardar el favorito. Revisá el almacenamiento de tu dispositivo.");}
 },[key,loading]);
 return {favorites:ready?(snapshot?.ids||[]):[],toggle,ready,error};
}
