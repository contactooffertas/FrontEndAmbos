"use client";
// context/AuthContext.tsx

import React, {
  createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode,
} from "react";

import {browserChatPushStatus,syncBrowserChatPush,registerCommercialBrowserPush,type BrowserChatPushStatus} from "../lib/browserChatPush";

import {setLocationPreference} from "../lib/locationPreference";

const API = "https://new-backend-lovat.vercel.app/api";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("marketplace_token");
}

function syncNativePushToken(token?: string | null) {
  if (typeof window === "undefined") return;
  const authToken = token ?? getToken();
  const nativePush = (window as Window & {
    RosarioMarketPush?: { registerAuthToken?: (value: string) => void };
  }).RosarioMarketPush;
  if (!authToken || typeof nativePush?.registerAuthToken !== "function") return;
  nativePush.registerAuthToken(authToken);
}

// ── Tipos ─────────────────────────────────────────────────────────────────────
export interface AuthUser {
  id:                   string;
  name:                 string;
  email:                string;
  role:                 "user" | "seller" | "admin";
  avatar?:              string;
  businessId?:          string;
  adminCommerce?:       boolean;
  temporaryPasswordActive?: boolean;
  notificationsEnabled: boolean;
  productAlerts?: boolean;
  locationEnabled:      boolean;
  lat?:                 number;
  lng?:                 number;
}

interface AuthContextType {
  user:                 AuthUser | null;
  loading:              boolean;
  login:                (email: string, password: string) => Promise<{ success: boolean; message: string }>;
  register:             (name: string, email: string, password: string, role?: string) => Promise<{ success: boolean; message: string }>;
  logout:               () => void;
  updateUser:           (data: Partial<AuthUser>) => void;
  enableNotifications:  () => Promise<boolean>;
  browserChatPush: BrowserChatPushStatus;
  enableChatNotifications: () => Promise<boolean>;
  disableNotifications: () => Promise<void>;
  enableLocation:       () => Promise<{ lat: number; lng: number } | null>;
  disableLocation:      () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

// ── Provider ──────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,    setUser]    = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const swRef = useRef<ServiceWorkerRegistration | null>(null);
  const [browserChatPush,setBrowserChatPush] = useState<BrowserChatPushStatus>("checking");
  const chatPushWork = useRef<{token:string;task:Promise<BrowserChatPushStatus>}|null>(null);
  const lastChatPush = useRef<{token:string;at:number}|null>(null);
  const reconcileChatPush = async (prompt=false): Promise<boolean> => {
    const token=getToken();
    if(!token)return false;
    const state=browserChatPushStatus();
    if(state!=="checking" && !(prompt&&state==="prompt")){
      lastChatPush.current=null;
      setBrowserChatPush(state);
      return false;
    }
    const previous=chatPushWork.current;
    if(previous?.token===token){return (await previous.task)==="active";}
    if(!prompt && lastChatPush.current?.token===token && Date.now()-lastChatPush.current.at<60000)return false;
    // Permission prompt runs synchronously from the user's click.
    const task=syncBrowserChatPush(token,prompt);
    chatPushWork.current={token,task};
    setBrowserChatPush("checking");
    const result=await task;
    if(chatPushWork.current?.task===task)chatPushWork.current=null;
    if(getToken()===token){
      if(result==="active")lastChatPush.current={token,at:Date.now()};
      else lastChatPush.current=null;
      setBrowserChatPush(result);
    }
    return result==="active";
  };
  useEffect(()=>{
    if(!user?.id){setBrowserChatPush("checking");lastChatPush.current=null;return;}
    const refresh=()=>{if(document.visibilityState==="visible")void reconcileChatPush();};
    refresh();
    window.addEventListener("focus",refresh);
    window.addEventListener("online",refresh);
    document.addEventListener("visibilitychange",refresh);
    const retry=window.setInterval(refresh,120000);
    return()=>{window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh);document.removeEventListener("visibilitychange",refresh);window.clearInterval(retry);};
  // Synchronize this browser with the current signed-in account, not with offer settings.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[user?.id]);
  const enableChatNotifications=()=>reconcileChatPush(true);

  // ── Cargar usuario persistido ──
  useEffect(() => {
    try {
      const stored = localStorage.getItem("marketplace_user");
      if (stored) setUser(JSON.parse(stored));
      syncNativePushToken();
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    if(user?.role !== "admin")return;
    let cancelled=false;
    const refresh=async()=>{
      const token=getToken();if(!token)return;
      try{
        const res=await fetch(API+"/business/admin-capability",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
        if(!res.ok)return;
        const d=await res.json();
        if(cancelled||getToken()!==token)return;
        setUser(prev=>{
          if(!prev||prev.id!==user.id)return prev;
          const enabled=d.enabled===true;
          const businessId=enabled?d.businessId||undefined:prev.businessId;
          if(prev.adminCommerce===enabled&&prev.businessId===businessId)return prev;
          const next={...prev,adminCommerce:enabled,businessId};
          localStorage.setItem("marketplace_user",JSON.stringify(next));return next;
        });
      }catch{}
    };
    void refresh();window.addEventListener("focus",refresh);window.addEventListener("rm-business-updated",refresh);
    return()=>{cancelled=true;window.removeEventListener("focus",refresh);window.removeEventListener("rm-business-updated",refresh);};
  },[user?.id,user?.role]);

  // ── Registrar Service Worker ──
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const handleWorkerMessage = (event:MessageEvent) => {
      if(event.data?.type==="NAVIGATE" && event.data?.url){
        try { const target=new URL(event.data.url,window.location.origin);if(target.origin===window.location.origin)window.location.assign(target.href); }catch{}
      }
      if(event.data?.type==="PUSH_SUBSCRIPTION_CHANGED" && getToken()){
        lastChatPush.current=null;
        void reconcileChatPush();
      }
      if(event.data?.type==="PUSH_RECEIVED" && ["chat_message","group_message","reaction"].includes(event.data?.notificationType)){
        let account:string|undefined;
        try {account=JSON.parse(localStorage.getItem("marketplace_user")||"null")?.id;}catch{}
        if(event.data?.recipient && event.data.recipient!==account)return;
        window.dispatchEvent(new Event("rm-chat-push"));
        // An open browser actually received this push. A server-side FCM/Web
        // acceptance alone is not a delivery confirmation.
        const token=getToken(), id=event.data?.messageId;
        if(event.data?.notificationType!=="reaction" && token && typeof id==="string" && /^[a-f0-9]{24}$/i.test(id)){
          void fetch(API+"/chat/messages/"+id+"/delivered",{method:"POST",headers:{Authorization:"Bearer "+token}}).catch(()=>{});
        }
      }
    };
    navigator.serviceWorker.addEventListener("message",handleWorkerMessage);
    navigator.serviceWorker.register("/sw.js").then(reg=>{swRef.current=reg;}).catch(err=>console.warn("[SW] Error registrando:",err));
    return()=>navigator.serviceWorker.removeEventListener("message",handleWorkerMessage);
  }, []);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const saveUser = (u: AuthUser | null) => {
    setUser(u);
    if (u) localStorage.setItem("marketplace_user", JSON.stringify(u));
    else   localStorage.removeItem("marketplace_user");
  };

  const updateUser = useCallback((data: Partial<AuthUser>) => {
    setUser(prev => {
      if (!prev || Object.entries(data).every(([key, value]) => prev[key as keyof AuthUser] === value)) return prev;
      const updated = { ...prev, ...data };
      localStorage.setItem("marketplace_user", JSON.stringify(updated));
      return updated;
    });
  }, []);

  // ── Auth ──────────────────────────────────────────────────────────────────
  const login = async (email: string, password: string) => {
    try {
      const res  = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, message: data.message || "Error al iniciar sesión" };

      localStorage.setItem("marketplace_token", data.token);
      syncNativePushToken(data.token);

      const u = data.user;
      const formattedUser: AuthUser = {
        id:                   u._id,
        name:                 u.name,
        email:                u.email,
        role:                 u.role,
        avatar:               u.avatar,
        businessId:           u.businessId,
        temporaryPasswordActive: u.temporaryPasswordActive === true,
        notificationsEnabled: u.notificationsEnabled ?? false,
        locationEnabled:      u.locationEnabled      ?? false,
        lat:                  u.lat,
        lng:                  u.lng,
      };
      saveUser(formattedUser);
      return { success: true, message: `Bienvenido, ${formattedUser.name}!` };
    } catch {
      return { success: false, message: "Error de conexión con el servidor" };
    }
  };

  const register = async (name: string, email: string, password: string, role = "user") => {
    try {
      const res  = await fetch(`${API}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, message: data.message || "Error al registrarse" };
      return { success: true, message: data.message };
    } catch {
      return { success: false, message: "Error de conexión con el servidor" };
    }
  };

  const logout = async () => {
    const token = getToken();
    try { (window as any).RosarioMarketPush?.logout?.(); } catch {}
    localStorage.removeItem("marketplace_token");
    saveUser(null);
    lastChatPush.current=null;
    setBrowserChatPush("checking");
    // Wait for an in-flight web registration to settle before removing it.
    const work=chatPushWork.current;
    if(work?.token===token)await work.task.catch(()=>{});
    // La limpieza de avisos no debe impedir el cierre local.
    try {
      const reg = swRef.current ?? await navigator.serviceWorker?.getRegistration();
      if (!reg || getToken()) return;
      const sub = await reg.pushManager.getSubscription();
      if (sub && !getToken()) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        if (token) {
          await Promise.allSettled(["/push/unsubscribe","/chat/browser-push"].map(path=>fetch(API+path, {
            method:  "DELETE",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body:    JSON.stringify({ endpoint }),
          })));
        }
      }
    } catch {}
  };

  // ── Push Notifications ────────────────────────────────────────────────────
  const preferenceUrl=API+"/tracking/interest";
  const choiceRevision=useRef(0);
  useEffect(()=>{
    const token=getToken();
    if(!token||!user?.id)return;
    let active=true;
    async function read(){
      const rev=choiceRevision.current;
      try{
        const res=await fetch(preferenceUrl,{cache:"no-store",headers:{Authorization:"Bearer "+token}});
        if(!res.ok)return;
        const data=await res.json();
        if(active&&rev===choiceRevision.current&&token===getToken()&&typeof data.bundle==="boolean"){
          updateUser({notificationsEnabled:data.bundle,productAlerts:data.bundle});
        }
      }catch{}
    }
    void read();
    window.addEventListener("focus",read);
    return ()=>{active=false;window.removeEventListener("focus",read)};
  },[user?.id]);

  async function saveAlerts(enabled:boolean,token:string){
    if(token!==getToken())throw Error("Cambió la sesión");
    choiceRevision.current++;
    const res=await fetch(preferenceUrl,{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({enabled,bundle:"products-v1"})});
    if(!res.ok||token!==getToken())throw Error("No se pudo guardar la preferencia");
    choiceRevision.current++;
    updateUser({notificationsEnabled:enabled,productAlerts:enabled});
    window.dispatchEvent(new Event("rm-personal"));
    window.dispatchEvent(new Event("rm-interest"));
  }

  const enableNotifications = async (): Promise<boolean> => {
    if (typeof window === "undefined") return false;
    const accountToken=getToken();
    if(!accountToken)return false;
    const bridge=(window as any).RosarioMarketPermissions;
    if(bridge?.requestPushOnly){
      try{
        const ok=await new Promise<boolean>(resolve=>{
          const finish=(e?:Event)=>{clearTimeout(timer);window.removeEventListener("rm-push-permission",finish);resolve((e as CustomEvent)?.detail===true)};
          const timer=window.setTimeout(finish,60000);
          window.addEventListener("rm-push-permission",finish);
          bridge.requestPushOnly();
        });
        if(!ok)return false;
        (window as any).RosarioMarketPush?.registerAuthToken?.(accountToken);
        await saveAlerts(true,accountToken);
        return true;
      }catch{return false}
    }
    try {
      if(!await enableChatNotifications())return false;
      if(!await registerCommercialBrowserPush(accountToken))return false;
      await saveAlerts(true,accountToken);
      return true;
    }catch{return false}
  };

  const disableNotifications = async (): Promise<void> => {
    const token=getToken();
    if(!token)throw Error("Sin sesión");
    await saveAlerts(false,token);
  };

  // ── Geolocation ───────────────────────────────────────────────────────────
  const enableLocation = async (): Promise<{ lat: number; lng: number } | null> => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return null;
    return new Promise(resolve => {
      navigator.geolocation.getCurrentPosition(
        async pos => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setLocationPreference("granted",true);
          updateUser({ locationEnabled: true, ...coords });

          // Guardar en backend
          try {
            const token = getToken();
            if (token) {
              await fetch(`${API}/push/location`, {
                method:  "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body:    JSON.stringify(coords),
              });
            }
          } catch {}

          resolve(coords);
        },
        err => {
          console.warn("[Location] Error:", err.message);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 300_000 }
      );
    });
  };

  const disableLocation = () => {
    setLocationPreference("off",true);
    updateUser({ locationEnabled: false, lat: undefined, lng: undefined });
  };

  return (
    <AuthContext.Provider value={{
      user, loading,
      login, register, logout, updateUser,
      enableNotifications, disableNotifications,
      browserChatPush, enableChatNotifications,
      enableLocation, disableLocation,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

