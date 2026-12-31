"use client";

import { useEffect, useState } from "react";
import { categories as FALLBACK_CATEGORIES, type Category } from "../lib/db";

const API = "https://new-backend-lovat.vercel.app/api";

function iconForSlug(slug: string, backendIcon?: string) {
  const normalized = String(slug || "").trim().toLowerCase();
  const forcedIcons: Record<string, string> = {
    electronica: "Electronica",
    tecnologia: "Monitor",
    lavanderia: "Lavanderia",
  };
  return forcedIcons[normalized] || backendIcon || "Tag";
}

const fallback=FALLBACK_CATEGORIES.map(item=>({
  ...item,iconName:iconForSlug(item.slug,item.iconName),
}));
let cached:{items:Category[];until:number}|null=null;
let pending:Promise<Category[]|null>|null=null;
function loadCategories():Promise<Category[]|null>{
  if(cached&&Date.now()<cached.until)return Promise.resolve(cached.items);
  if(pending)return pending;
  // Category metadata is public; respect the backend's short CDN/browser TTL.
  const task=fetch(`${API}/search/categories`)
    .then(res=>res.ok?res.json():null)
    .then(data=>{
      if(!Array.isArray(data?.categories)||!data.categories.length)return null;
      const items:Category[]=data.categories.map((item:any,index:number)=>({
        id:String(item._id||item.id||index+1),
        name:String(item.name||""),
        slug:String(item.slug||""),
        iconName:iconForSlug(String(item.slug||""),String(item.iconName||"")),
      }));
      cached={items,until:Date.now()+15000};
      return items;
    })
    .catch(()=>null)
    .finally(()=>{if(pending===task)pending=null;});
  pending=task;
  return task;
}
export function useMarketCategories(){
  const [categories,setCategories]=useState<Category[]>(()=>cached&&Date.now()<cached.until?cached.items:fallback);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    void loadCategories().then(items=>{if(active&&items)setCategories(items);})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[]);
  return {categories,loading};
}
