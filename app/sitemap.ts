import { MetadataRoute } from "next";

const SITE = "https://www.rosariomarket.com.ar";
const API = "https://new-backend-lovat.vercel.app/api";

import {lodgingSeo,institutionSlug,HOSPEDAJE_PATH} from "./lib/hospedajeSeo";
import {lodgingConfig} from "./lib/lodging";
export const dynamic="force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let categorySlugs:string[]=[];
  try{const r=await fetch(`${API}/search/categories`,{cache:"no-store"});if(r.ok){const data=await r.json();categorySlugs=data.categories.map((c:{slug:string})=>c.slug);}}catch{}
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/nosotros`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/destacados`, lastModified: new Date(), changeFrequency: "daily", priority: 0.7 },
    ...categorySlugs.filter(slug=>slug!=="hospedaje").map((slug) => ({
      url: `${SITE}/categoria/${slug}`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];

  let businessRoutes: MetadataRoute.Sitemap = [];
  try {
    const res = await fetch(`${API}/business/sitemap`, { cache: "no-store" });
    if (res.ok) {
      const businesses: { _id: string; updatedAt?: string }[] = await res.json();
      businessRoutes = businesses.map((b) => ({
        url: `${SITE}/negocio/${b._id}`,
        lastModified: b.updatedAt ? new Date(b.updatedAt) : new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      }));
    }
  } catch {}

  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const res = await fetch(`${API}/products/sitemap`, { next: { revalidate: 3600 } });
    if (res.ok) {
      const products: { _id: string; businessId: string; updatedAt?: string }[] = await res.json();
      productRoutes = products.map((p) => ({
        url: `${SITE}/negocio/${p.businessId}?p=${p._id}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        changeFrequency: "weekly" as const,
        priority: 0.6,
      }));
    }
  } catch {}

  if(categorySlugs.includes("hospedaje")){try{const config=await lodgingConfig();if(config.active){const seo=lodgingSeo();for(const path of [HOSPEDAJE_PATH,"/"+seo.studentSlug,"/"+seo.secondarySlug,...config.institutions.map(i=>"/"+institutionSlug(i.slug))])staticRoutes.push({url:SITE+path,changeFrequency:"weekly",priority:0.8});const r=await fetch(`${API}/lodging/sitemap`,{cache:"no-store"});if(r.ok){const rows=await r.json();for(const row of rows)staticRoutes.push({url:SITE+HOSPEDAJE_PATH+"/"+row._id,lastModified:row.updatedAt,changeFrequency:"weekly",priority:0.7});}}}catch{}}
  return [...staticRoutes, ...businessRoutes, ...productRoutes];
}
