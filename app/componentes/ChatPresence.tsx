"use client";
import { useEffect } from "react";
import { useAuth } from "../context/authContext";

const API = "https://new-backend-lovat.vercel.app/api";
export default function ChatPresence() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user?.id) return;
    let busy = false, stopped = false;
    let last = 0;
    const sync = async () => {
      if (stopped || busy || document.visibilityState !== "visible" || Date.now() - last < 5000) return;
      const token = localStorage.getItem("marketplace_token");
      if (!token) return;
      busy = true;
      try {
        const res = await fetch(API+"/chat/presence", {
          method:"POST", headers:{Authorization:"Bearer "+token},
          cache:"no-store", ...(typeof AbortSignal.timeout === "function" ? {signal:AbortSignal.timeout(10000)} : {})
        });
        if (res.ok) last = Date.now();
      } catch {} finally { busy = false; }
    };
    void sync();
    const timer = window.setInterval(sync, 25000);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    return () => {
      stopped = true; window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
    };
  }, [user?.id]);
  return null;
}
