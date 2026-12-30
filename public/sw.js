// public/sw.js
// Service Worker — push notifications, navegación, badge

const MANIFEST_URL = "/manifest.json";
const BACKEND_ORIGIN = "https://new-backend-lovat.vercel.app";
let cachedManifest = null;

// ── Instalar ──────────────────────────────────────────────────────────────────
self.addEventListener("install", () => {
  // Activar inmediatamente sin esperar que otras pestañas cierren
  self.skipWaiting();
});

// ── Activar ───────────────────────────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  // Tomar control de todas las pestañas abiertas de inmediato
  event.waitUntil(clients.claim());
});

// ── Proxy same-origin SOLO para Afiliados/Términos ───────────────────────────
// No cambia el backend ni intercepta el resto de Rosario Market. Evita que el
// navegador bloquee por CORS las llamadas históricas que aún usan la URL
// absoluta del backend dentro de BuyerDashboard/SellerDashboard.
async function proxyBackendRequest(request) {
  const url = new URL(request.url);
  const apiPath = url.pathname.replace(/^\/api\//, "");
  const proxyUrl = new URL(`/api/backend-proxy/${apiPath}`, self.location.origin);
  proxyUrl.search = url.search;

  const method = request.method.toUpperCase();
  const init = {
    method,
    headers: new Headers(request.headers),
    cache: "no-store",
    credentials: "same-origin",
    redirect: "follow",
  };

  if (method !== "GET" && method !== "HEAD") {
    init.body = await request.clone().arrayBuffer();
  }

  return fetch(proxyUrl.toString(), init);
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const isBackend = url.origin === BACKEND_ORIGIN;
  const isAffiliateRequest = url.pathname === "/api/affiliates" || url.pathname.startsWith("/api/affiliates/");
  const isTermsRequest = url.pathname === "/api/terminos" || url.pathname.startsWith("/api/terminos/");

  if (isBackend && (isAffiliateRequest || isTermsRequest)) {
    event.respondWith(proxyBackendRequest(event.request));
  }
  // Todo lo demás sigue pasando al network normalmente.
});

// ── Helper: obtener ícono del manifest ───────────────────────────────────────
async function getIcon() {
  try {
    if (!cachedManifest) {
      const res = await fetch(MANIFEST_URL);
      if (res.ok) cachedManifest = await res.json();
    }
    if (cachedManifest?.icons?.length) {
      return cachedManifest.icons[0].src;
    }
  } catch (e) {
    console.warn("[SW] getIcon error:", e);
  }
  return "/assets/ofertas.webp";
}

// ── Helper: actualizar badge del ícono (como WhatsApp) ───────────────────────
// Solo tiene efecto si la PWA está instalada (agregada a inicio / como app).
// En una pestaña normal del navegador la Badging API no hace nada, es
// limitación del navegador, no del código.
async function updateBadge(count) {
  const badgeApi = typeof self.navigator?.setAppBadge === "function" ? self.navigator : self.registration;
  if (typeof badgeApi?.setAppBadge !== "function") return;
  try {
    if (count > 0) await badgeApi.setAppBadge(count);
    else if(typeof badgeApi.clearAppBadge === "function") await badgeApi.clearAppBadge();
  } catch (e) {
    console.warn("[SW] updateBadge error:", e);
  }
}

// ── Push ──────────────────────────────────────────────────────────────────────
// Se dispara aunque la app esté completamente cerrada.
// El navegador despierta el SW en background, muestra la notificación nativa
// del SO, actualiza el badge del ícono y (si la app está abierta) manda un
// mensaje al Navbar para el toast.
self.addEventListener("push", (event) => {
  let data = {};
  try { const raw=event.data?.json(); if(raw && typeof raw==="object" && !Array.isArray(raw))data=raw; }
  catch { data={title:"Rosario Market",body:event.data?.text()||"Tenés una novedad",url:"/"}; }
  const chat=["chat_message","group_message","reaction"].includes(data.type);
  const icon=chat?"/assets/offerton-192.png":data.icon||"/assets/offerton-192.png";
  const badge="/assets/notification-badge.png";
  const tag=data.tag || (data.messageId?String(data.messageId):"rm-notif-"+Date.now());
  const title=typeof data.title==="string"?data.title:"Rosario Market";
  const body=typeof data.body==="string"?data.body:"Tenés una novedad";
  const options={
    body,icon,badge,image:chat?undefined:data.image||undefined,
    vibrate:Array.isArray(data.vibrate)?data.vibrate:[100,50,100],
    data:{url:data.url||"/",badgeCount:data.badgeCount||0,notificationType:data.type||"",conversationId:data.conversationId||"",messageId:data.messageId||""},
    actions:[{action:"open",title:"Ver ahora"},{action:"dismiss",title:"Cerrar"}],
    tag,renotify:chat?false:data.renotify??true,requireInteraction:!!data.requireInteraction,
  };
  event.waitUntil((async()=>{
    // An old/rotated subscription must not reveal a private message to a shared browser.
    if(chat && (data.subscriptionEndpoint||data.webDelivery?.endpoint)){
      const sub=await self.registration.pushManager.getSubscription();
      if(!sub || sub.endpoint!==(data.subscriptionEndpoint||data.webDelivery.endpoint))return;
    }
    const existing=chat?await self.registration.getNotifications({tag}):[];
    const duplicate=existing.some(notice=>data.messageId ? notice.data?.messageId===String(data.messageId) : notice.title===title&&notice.body===body);
    if(!duplicate)await self.registration.showNotification(title,options);
    // Delivery is only confirmed by the receiving browser, never the send server.
    const receipt=(async()=>{
      if(data.webDelivery && data.type!=="reaction"){
        try {await fetch(BACKEND_ORIGIN+"/api/chat/web-delivery",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data.webDelivery),cache:"no-store"});}catch{}
      }
    })();
    const sync=(async()=>{
      const visible=await self.registration.getNotifications();
      const count=Math.max(0,Number(data.badgeCount)||0,visible.length);
      await updateBadge(count);
      if(duplicate)return;
      const windows=await clients.matchAll({type:"window",includeUncontrolled:true});
      windows.forEach(client=>client.postMessage({type:"PUSH_RECEIVED",title,body,url:options.data.url,icon,notificationType:data.type||"",conversationId:options.data.conversationId,messageId:options.data.messageId,badgeCount:count,recipient:data.recipient||""}));
    })();
    await Promise.allSettled([receipt,sync]);
  })());
});

// No account JWT is stored in the worker. An open signed-in page repairs a changed
// subscription; when no page exists, the next launch reconciles it.
self.addEventListener("pushsubscriptionchange",event=>{
  event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(windows=>windows.forEach(client=>client.postMessage({type:"PUSH_SUBSCRIPTION_CHANGED"}))));
});

// ── Click en la notificación ──────────────────────────────────────────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "dismiss") return;

  const notice=event.notification.data || {};
  const chat=["chat_message","group_message","reaction"].includes(notice.notificationType);
  let target;
  try {
    target = new URL(notice.url || "/",self.location.origin);
    if(!["https:","http:"].includes(target.protocol) || (chat && target.origin!==self.location.origin))throw new Error("Destino inválido");
  }catch{target=new URL("/",self.location.origin);}

  event.waitUntil((async()=>{
    // Opening one chat is not the same as reading every unread conversation.
    if(!chat)await updateBadge(0);
    if(target.origin!==self.location.origin)return clients.openWindow(target.href);
    const all=await clients.matchAll({type:"window",includeUncontrolled:true});
    const exact=all.find(client=>{
      if(client.url===target.href)return true;
      if(!chat||target.pathname!=="/chatpage"||!target.searchParams.get("conversationId"))return false;
      try {const current=new URL(client.url);return current.origin===target.origin&&current.pathname===target.pathname&&current.searchParams.get("conversationId")===target.searchParams.get("conversationId");}catch{return false;}
    });
    if(exact) {await exact.focus();return;}
    // Navigate an existing window directly, even if it is suspended and unable
    // to consume a NAVIGATE postMessage. Otherwise create a new window.
    const client=all.find(c=>c.focused)||all[0];
    if(client && typeof client.navigate==="function"){
      try {const navigated=await client.navigate(target.href);if(navigated){await navigated.focus();return;}}catch{}
    }
    return clients.openWindow(target.href);
  })());
});

// ── Cierre de notificación ────────────────────────────────────────────────────
self.addEventListener("notificationclose", (event) => {
  console.log("[SW] Notificación cerrada:", event.notification.tag);
});

// ── Background sync ───────────────────────────────────────────────────────────
self.addEventListener("sync", (event) => {
  if (event.tag === "sync-orders") {
    event.waitUntil(
      clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((clientList) => {
          clientList.forEach((client) => {
            client.postMessage({ type: "SYNC_ORDERS" });
          });
        })
    );
  }
});

// ── Mensajes desde el frontend ────────────────────────────────────────────────
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if(event.data?.type==="CHAT_READ"){
    const ids=new Set(Array.isArray(event.data.messageIds)?event.data.messageIds:[]);
    event.waitUntil((async()=>{
      const notices=await self.registration.getNotifications();
      for(const notice of notices) {
        if(notice.data?.conversationId===event.data.conversationId&&ids.has(notice.data?.messageId))notice.close();
      }
      // Do not clear the badge for unrelated conversations or sales.
      const remaining=await self.registration.getNotifications();
      await updateBadge(remaining.length);
    })());
    return;
  }
  if (event.data?.type === "CLEAR_BADGE") {
    event.waitUntil(updateBadge(0));
    return;
  }

  if (event.data?.type === "CHECK_UPDATES") {
    event.waitUntil(
      fetch(MANIFEST_URL)
        .then((res) => res.json())
        .then((newManifest) => {
          cachedManifest = newManifest;
          event.ports[0]?.postMessage({ success: true, manifest: newManifest });
        })
        .catch((e) => {
          event.ports[0]?.postMessage({ success: false, error: e.message });
        })
    );
  }
});
