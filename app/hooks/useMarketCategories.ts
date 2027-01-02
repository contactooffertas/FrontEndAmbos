"use client";
import {useEffect,useState} from "react";
import type {Category} from "../lib/db";
const API=process.env.NEXT_PUBLIC_API_URL||"https://new-backend-lovat.vercel.app/api";
let cached:Category[]|null=null;
let cacheAt=0;
const emptyCategories:Category[]=[];
let pending:Promise<void>|null=null;
const listeners=new Set<(categories:Category[])=>void>();
let interval:ReturnType<typeof setInterval>|undefined;
function refresh(force=false){
 if(pending)return pending;
 if(!force&&cached&&Date.now()-cacheAt<15000)return Promise.resolve();
 pending=fetch(API+"/search/categories",{cache:"no-store"}).then(async res=>{
  if(!res.ok)throw Error("categorías");
  const data=await res.json();if(!Array.isArray(data.categories))throw Error("categorías");
  const next:Category[]=data.categories.map((item:{_id?:string;id?:string;name:string;slug:string;iconName:string},i:number)=>({id:String(item._id||item.id||i),name:item.name,slug:item.slug,iconName:({electronica:"Electronica",tecnologia:"Monitor",lavanderia:"Lavanderia",hospedaje:"Hotel"} as Record<string,string>)[item.slug]||item.iconName||"Tag"}));
  if(!cached||JSON.stringify(cached)!==JSON.stringify(next))cached=next;
  cacheAt=Date.now();listeners.forEach(fn=>fn(cached!));
 }).catch(()=>{cacheAt=0;listeners.forEach(fn=>fn(cached||emptyCategories));}).finally(()=>{pending=null;});
 return pending;
}
function visibleRefresh(){if(document.visibilityState==="visible")void refresh();}
function invalidate(){cacheAt=0;void refresh(true);}
function storage(e:StorageEvent){if(e.key==="rm-category-revision")invalidate();}
export function useMarketCategories(){
 const [categories,setCategories]=useState<Category[]>(()=>cached||emptyCategories);
 const [loading,setLoading]=useState(!cached);
 useEffect(()=>{
  const listener=(items:Category[])=>{setCategories(items);setLoading(false);};
  listeners.add(listener);if(cached)listener(cached);
  if(listeners.size===1){interval=setInterval(visibleRefresh,15000);window.addEventListener("focus",visibleRefresh);document.addEventListener("visibilitychange",visibleRefresh);window.addEventListener("rm-categories-updated",invalidate);window.addEventListener("storage",storage);}
  void refresh();
  return()=>{listeners.delete(listener);if(!listeners.size){clearInterval(interval);window.removeEventListener("focus",visibleRefresh);document.removeEventListener("visibilitychange",visibleRefresh);window.removeEventListener("rm-categories-updated",invalidate);window.removeEventListener("storage",storage);}};
 },[]);
 return {categories,loading};
}

