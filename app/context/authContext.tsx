"use client";
// context/AuthContext.tsx

import React, {
  createContext, useContext, useState, useEffect, useRef, ReactNode,
} from "react";

const API = "https://new-backend-lovat.vercel.app/api";

// ── Helpers VAPID ─────────────────────────────────────────────────────────────
function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64  = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer  = new ArrayBuffer(rawData.length);
  const view    = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) view[i] = rawData.charCodeAt(i);
  return buffer;
}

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
    navigator.serviceWorker
      .register("/sw.js")
      .then(reg => {
        swRef.current = reg;
        navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
          if (event.data?.type === "NAVIGATE" && event.data?.url) {
            window.location.href = event.data.url;
          }
        });
      })
      .catch(err => console.warn("[SW] Error registrando:", err));
  }, []);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const saveUser = (u: AuthUser | null) => {
    setUser(u);
    if (u) localStorage.setItem("marketplace_user", JSON.stringify(u));
    else   localStorage.removeItem("marketplace_user");
  };

  const updateUser = (data: Partial<AuthUser>) => {
    setUser(prev => {
      if (!prev) return prev;
      const updated = { ...prev, ...data };
      localStorage.setItem("marketplace_user", JSON.stringify(updated));
      return updated;
    });
  };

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
    localStorage.removeItem("marketplace_token");
    saveUser(null);
    // La limpieza de avisos no debe impedir el cierre local.
    try {
      const reg = swRef.current ?? await navigator.serviceWorker?.getRegistration();
      if (!reg || getToken()) return;
      const sub = await reg.pushManager.getSubscription();
      if (sub && !getToken()) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        if (token) {
          await fetch(`${API}/push/unsubscribe`, {
            method:  "DELETE",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body:    JSON.stringify({ endpoint }),
          });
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
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      console.warn("[Push] Navegador no soporta notificaciones");
      return false;
    }

    const VAPID_PUBLIC = "BLR8fiu0VNED_-qHI0rOQn_UPEtJptD4wiYJXuBQxgBhFFRf_SvU54F95IBaBG86V-cv3wwZ4l_NlLD236io1rw";
    if (!VAPID_PUBLIC) {
      console.warn("[Push] Falta NEXT_PUBLIC_VAPID_PUBLIC_KEY");
      return false;
    }

    try {
      // 1. Pedir permiso
      const permission = Notification.permission==="granted"?"granted":await Notification.requestPermission();
      if (permission !== "granted") {
        console.log("[Push] Permiso denegado");
        return false;
      }

      // 2. Obtener SW registrado
      const reg = swRef.current ?? (await navigator.serviceWorker.ready);

      // 3. Suscribir al push
      const subscription = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({
        userVisibleOnly:      true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC),
      });

      // 4. Enviar suscripción al backend
      const token = getToken();
      if (!token) return false;

      const res = await fetch(`${API}/push/subscribe`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body:    JSON.stringify({ subscription: subscription.toJSON() }),
      });

      if (!res.ok) throw new Error("Error guardando suscripción");

      await saveAlerts(true,accountToken);
      console.log("[Push] Suscripción guardada ✅");
      return true;
    } catch (err) {
      console.error("[Push] Error al suscribirse:", err);
      return false;
    }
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
    updateUser({ locationEnabled: false, lat: undefined, lng: undefined });
  };

  return (
    <AuthContext.Provider value={{
      user, loading,
      login, register, logout, updateUser,
      enableNotifications, disableNotifications,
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
