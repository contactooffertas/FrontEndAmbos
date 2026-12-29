// app/context/Providers.tsx
"use client";
import { AdminContactProvider } from "./AdminContactContext";
import { AuthProvider } from "./authContext";
import { CartProvider } from "./cartContext";
import { TrackingProvider } from "./TrackingContext";
import GeoPushSync from "../componentes/GeoPushSync";
import AffiliateFetchProxy from "../componentes/AffiliateFetchProxy";
import ApiHealthGuard from "../componentes/ApiHealthGuard";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AffiliateFetchProxy />
      <GeoPushSync />
      <TrackingProvider>
        <CartProvider>
          <ApiHealthGuard>
            <AdminContactProvider>{children}</AdminContactProvider>
          </ApiHealthGuard>
        </CartProvider>
      </TrackingProvider>
    </AuthProvider>
  );
}
