// app/lib/productService.ts
import {
  Monitor,
  Shirt,
  Home,
  Dumbbell,
  ShoppingBag,
  Heart,
  Car,
  Gift,
  BookOpen,
  PawPrint,
  Package,
} from "lucide-react";
import { categories as MARKET_CATEGORIES } from "./db";

const API_URL = "https://new-backend-lovat.vercel.app/api";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("marketplace_token");
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

function getUserLocation(): { lat: number; lng: number; locationEnabled: boolean } | null {
  try {
    const raw = localStorage.getItem("marketplace_user");
    if (!raw) return null;
    const user = JSON.parse(raw);
    if (user?.locationEnabled && user?.lat && user?.lng) {
      return { lat: user.lat, lng: user.lng, locationEnabled: true };
    }
    return null;
  } catch {
    return null;
  }
}

export interface FlashOffer {
  active: boolean;
  discount: number;
  startAt: string | null;
  endAt: string | null;
  durationHours: number;
}

export interface Product {
  user?: string;
  paused?: boolean;
  blocked?: boolean;
  _id: string;
  deliveryRadius: number;
  name: string;
  description?: string;
  price: number;
  discount?: number;
  finalPrice?: number;
  category: string;
  stock: number;
  image?: string;
  imageUrl?: string;
  photo?: string;
  thumbnail?: string;
  images?: string[];
  imagePublicId?: string;
  businessId?: string;
  createdAt?: string;
  flashOffer?: FlashOffer;
  flashOfferSecondsLeft?: number;
}

const CATEGORY_ICONS = {
  Monitor,
  Shirt,
  Home,
  Dumbbell,
  ShoppingBag,
  Heart,
  Car,
  Gift,
  BookOpen,
  PawPrint,
} as const;

export const CATEGORIES = MARKET_CATEGORIES.map((category) => ({
  value: category.slug,
  label: category.name,
  icon: CATEGORY_ICONS[category.iconName as keyof typeof CATEGORY_ICONS] ?? Package,
}));

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Error ${res.status}`);
  }
  return res.json();
}

export async function getPublicProducts(filters?: {
  category?: string;
  search?: string;
}): Promise<{ products: Product[] }> {
  const params = new URLSearchParams();
  if (filters?.category) params.set("category", filters.category);
  if (filters?.search)   params.set("search", filters.search);

  const location = getUserLocation();
  if (location) {
    params.set("lat", location.lat.toString());
    params.set("lng", location.lng.toString());
  }

  const res = await fetch(`${API_URL}/products?${params}`);
  const data = await res.json();
  return { products: data.products ?? [] };
}

export async function getMyProducts(): Promise<Product[]> {
  const res = await fetch(`${API_URL}/products/my-products`, {
    headers: authHeaders(),
  });
  return handleResponse<Product[]>(res);
}

export async function createProduct(formData: FormData): Promise<Product> {
  const res = await fetch(`${API_URL}/products`, {
    method: "POST",
    headers: authHeaders(),
    body: formData,
  });
  return handleResponse<Product>(res);
}

export async function updateProduct(
  id: string,
  formData: FormData
): Promise<Product> {
  const res = await fetch(`${API_URL}/products/${id}`, {
    method: "PUT",
    headers: authHeaders(),
    body: formData,
  });
  return handleResponse<Product>(res);
}

export async function deleteProduct(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/products/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return handleResponse<void>(res);
}

// ── Oferta Flash ─────────────────────────────────────────────────────────
export async function setFlashOffer(
  id: string,
  hours: number,
  discount: number
): Promise<Product> {
  const res = await fetch(`${API_URL}/products/${id}/flash-offer`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ hours, discount }),
  });
  return handleResponse<Product>(res);
}

export async function cancelFlashOffer(id: string): Promise<Product> {
  const res = await fetch(`${API_URL}/products/${id}/flash-offer`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ active: false }),
  });
  return handleResponse<Product>(res);
}

export async function setProductPause(id: string, paused: boolean) {
  const response = await fetch(`${API_URL}/products/${id}/pause`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ paused }),
  });
  return handleResponse<{paused:boolean}>(response);
}
