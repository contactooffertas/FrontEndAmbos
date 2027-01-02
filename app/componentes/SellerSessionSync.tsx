"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "../context/authContext";

const API = process.env.NEXT_PUBLIC_API_URL || "https://new-backend-lovat.vercel.app/api";

/** Refresh permissions without resetting drafts or requiring a new login after promotion. */
export default function SellerSessionSync() {
  const { user, updateUser, logout } = useAuth();
  const logoutRef = useRef(logout);
  logoutRef.current = logout;
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const token = localStorage.getItem("marketplace_token");
    if (!token) return;
    const controller = new AbortController();
    let pending = false;
    let lastChecked = 0;
    const refresh = async (force = false) => {
      if (pending || controller.signal.aborted || (!force && Date.now() - lastChecked < 30000)) return;
      pending = true;
      try {
        const res = await fetch(`${API}/auth/session`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store", signal: controller.signal,
        });
        if (controller.signal.aborted || localStorage.getItem("marketplace_token") !== token) return;
        if (res.status === 401) { void logoutRef.current(); return; }
        if (!res.ok) return; // Temporary network failures must not clear session or form fields.
        const account = await res.json();
        if (controller.signal.aborted || account.id !== userId || localStorage.getItem("marketplace_token") !== token) return;
        if (!["user", "seller", "admin"].includes(account.role)) return;
        // Old businesses created before role persistence remain accessible to their owners.
        const role = account.role === "user" && account.businessId ? "seller" : account.role;
        updateUser({ role, businessId: account.businessId || undefined, temporaryPasswordActive: account.temporaryPasswordActive === true });
        lastChecked = Date.now();
      } catch { /* retry on focus or next refresh */ }
      finally { pending = false; }
    };
    const onFocus = () => { if (document.visibilityState === "visible") void refresh(); };
    const onBusiness = () => { void refresh(true); };
    void refresh(true);
    const interval = window.setInterval(onFocus, 60000);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("rm-business-updated", onBusiness);
    return () => {
      controller.abort(); clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("rm-business-updated", onBusiness);
    };
  }, [userId, updateUser]);
  return null;
}
