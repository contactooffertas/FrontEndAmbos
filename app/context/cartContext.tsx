"use client";
// context/cartContext.tsx
// Carrito global persistido en backend. Al login, alerta si hay productos guardados.

import React, {
  createContext, useContext, useState, useEffect, useRef, ReactNode,
} from "react";
import { useAuth } from "./authContext";

const API = "https://new-backend-lovat.vercel.app/api";

interface CartItem {
  _id: string;
  productId: string;
  name: string;
  price: number;
  originalPrice?: number;
  discount?: number;
  quantity: number;
  stock: number;
  image?: string;
  businessId?: string;
  businessName?: string;
  businessPhone?: string;
  isFlashOffer?: boolean;
  // Código de afiliado (Programa de Afiliados). Solo se envía cuando el
  // producto se agrega desde un link ?ref=xxxx del producto compartido;
  // el backend lo revalida contra AffiliateOfferApplication antes de
  // guardarlo en el carrito, así que acá solo lo propagamos tal cual.
  affiliateCode?: string;
}

interface CartContextType {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  loading: boolean;
  addToCart: (item: Omit<CartItem, "quantity">) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  checkout: () => Promise<boolean>;
}

const CartContext = createContext<CartContextType | null>(null);

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("marketplace_token");
}

async function request(token:string, path="", method="GET", body?:object) {
  const res = await fetch(API+"/cart"+path, {
    method, cache:"no-store", signal:AbortSignal.timeout(30000),
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
    body:body ? JSON.stringify(body) : undefined,
  });
  if(!res.ok) throw Error("cart");
  if(path==="/checkout") return [];
  const data=await res.json();
  if(!Array.isArray(data.items)) throw Error("items");
  return data.items as CartItem[];
}

export function CartProvider({ children }: { children: ReactNode }) {
  const {user}=useAuth();
  const [snapshot,setSnapshot]=useState<{owner:string;items:CartItem[]}|null>(null);
  const cart=user && snapshot?.owner===user.id?snapshot.items:[];
  const [loading,setLoading]=useState(false);
  const session=useRef<{owner:string;token:string;rev:number;queue:Promise<void>}|null>(null);
  type Session=NonNullable<typeof session.current>;
  const current=(s:Session)=>session.current===s && getToken()===s.token;

  useEffect(()=>{
    const token=getToken();
    setSnapshot(null);setLoading(false);
    if(!user?.id||!token)return;
    const s:Session={owner:user.id,token,rev:0,queue:Promise.resolve()};
    session.current=s;
    let notified=false;
    const sync=async(initial=false)=>{
      if(!current(s))return;
      const rev=++s.rev;
      await s.queue;
      if(!current(s)||s.rev!==rev)return;
      try{
        const items=await request(token);
        if(!current(s)||s.rev!==rev)return;
        setSnapshot({owner:s.owner,items});
        if(initial && !notified && items.length && new URLSearchParams(location.search).get("tab")!=="cart"){
          const Swal=(await import("sweetalert2")).default;
          if(!current(s)||s.rev!==rev||Swal.isVisible())return;
          notified=true;
          const count=items.reduce((n,i)=>n+i.quantity,0);
          const result=await Swal.fire({title:"Tenés productos en tu carrito",
            text:count===1?"Tenés una unidad guardada.":"Tenés "+count+" unidades guardadas.",
            icon:"info",showCancelButton:true,confirmButtonText:"Ver carrito",cancelButtonText:"Más tarde",confirmButtonColor:"#f97316"});
          if(result.isConfirmed&&current(s))window.location.href="/panel?tab=cart";
        }
      }catch{
        if(initial&&current(s)&&s.rev===rev){
          const Swal=(await import("sweetalert2")).default;
          if(current(s)&&s.rev===rev&&!Swal.isVisible())void Swal.fire({toast:true,position:"top-end",timer:3500,showConfirmButton:false,icon:"warning",title:"No se pudo consultar el carrito"});
        }
      }
    };
    void sync(true);
    const resume=()=>{if(!document.hidden)void sync()};
    const restore=(e:PageTransitionEvent)=>{if(e.persisted)resume()};
    const storage=(e:StorageEvent)=>{
      if(e.key==="marketplace_token"&&!current(s)){setSnapshot(null);setLoading(false)}
      if(e.key==="rm_cart_changed"&&e.newValue?.startsWith(s.owner+":"))resume();
    };
    window.addEventListener("pageshow",restore);
    document.addEventListener("visibilitychange",resume);
    window.addEventListener("storage",storage);
    return ()=>{
      session.current=null;
      window.removeEventListener("pageshow",restore);
      document.removeEventListener("visibilitychange",resume);
      window.removeEventListener("storage",storage);
    };
  },[user?.id]);

  function change(path:string,method:string,body?:object,removed?:string,added?:string):Promise<boolean>{
    const s=session.current;
    if(!s||s.owner!==user?.id||!current(s))return Promise.resolve(false);
    ++s.rev;
    setLoading(true);
    const run=s.queue.then(async()=>{
      if(!current(s))return false;
      try{
        let items=await request(s.token,path,method,body);
        if(!current(s))return false;
        if(method==="DELETE"){
          items=await request(s.token);
          if(!current(s))return false;
        }
        setSnapshot({owner:s.owner,items});
        try{localStorage.setItem("rm_cart_changed",s.owner+":"+Date.now())}catch{}
        if(method==="DELETE"&&(removed?items.some(i=>i.productId===removed):items.length>0))throw Error("not removed");
        if(added){
          const Swal=(await import("sweetalert2")).default;
          if(current(s))void Swal.fire({icon:"success",title:"¡Agregado!",text:added+" fue agregado al carrito.",timer:1500,showConfirmButton:false,toast:true,position:"top-end"});
        }
        return true;
      }catch{
        if(current(s)&&path!=="/checkout"){
          const Swal=(await import("sweetalert2")).default;
          if(current(s))void Swal.fire({icon:"warning",title:"Revisá tu carrito",text:"No pudimos confirmar el cambio. Revisá tu conexión y volvé a intentar."});
        }
        return false;
      }
    });
    const done=run.then(()=>{},()=>{});
    s.queue=done;
    void done.then(()=>{if(current(s)&&s.queue===done)setLoading(false)});
    return run;
  }
  const addToCart=async(item:Omit<CartItem,"quantity">)=>{
    if(!user){
      const Swal=(await import("sweetalert2")).default;
      void Swal.fire({icon:"info",title:"Iniciá sesión",text:"Necesitás una cuenta para agregar al carrito.",timer:2000,showConfirmButton:false});
      return;
    }
    const {productId,price,originalPrice,discount,isFlashOffer,affiliateCode}=item;
    await change("/add","POST",{productId,quantity:1,price,originalPrice,discount,isFlashOffer:!!isFlashOffer,affiliateCode:affiliateCode||undefined},undefined,item.name);
  };
  const removeFromCart=async(id:string)=>{await change("/remove/"+encodeURIComponent(id),"DELETE",undefined,id)};
  const updateQuantity=async(productId:string,quantity:number)=>{await change("/update","PUT",{productId,quantity})};
  const clearCart=async()=>{await change("/clear","DELETE")};
  const checkout=()=>change("/checkout","POST");

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);

  // Si el precio ya viene con descuento flash aplicado, no volver a descontar
  const cartTotal = cart.reduce((acc, item) => {
    return acc + item.price * item.quantity;
  }, 0);

  return (
    <CartContext.Provider value={{ cart, cartCount, cartTotal, loading, addToCart, removeFromCart, updateQuantity, clearCart, checkout }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
