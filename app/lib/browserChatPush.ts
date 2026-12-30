// The web subscription is device/origin-specific, not an advertising preference.
export type BrowserChatPushStatus = "checking" | "native" | "unsupported" | "prompt" | "denied" | "active" | "error";
const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "BLR8fiu0VNED_-qHI0rOQn_UPEtJptD4wiYJXuBQxgBhFFRf_SvU54F95IBaBG86V-cv3wwZ4l_NlLD236io1rw";
const API = "https://new-backend-lovat.vercel.app/api";
const currentToken = () => localStorage.getItem("marketplace_token");
const OWNER_KEY = "rm_browser_push_owner";
function currentAccount():string { try {return String(JSON.parse(localStorage.getItem("marketplace_user")||"null")?.id||"");}catch{return "";} }

export function browserChatPushStatus(): BrowserChatPushStatus {
  if (typeof window === "undefined") return "checking";
  if ((window as any).RosarioMarketPush || (window as any).RosarioMarketPermissions) return "native";
  if (!window.isSecureContext || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" ? "checking" : "prompt";
}

function applicationServerKey(): ArrayBuffer {
  const padded = VAPID_PUBLIC + "=".repeat((4 - VAPID_PUBLIC.length % 4) % 4);
  const bytes = Uint8Array.from(window.atob(padded.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  return bytes.buffer as ArrayBuffer;
}
async function readyRegistration(): Promise<ServiceWorkerRegistration> {
  // register() resolves before activation. pushManager needs an active worker.
  await navigator.serviceWorker.register("/sw.js", { scope:"/" });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => { timeout=setTimeout(()=>reject(new Error("Service worker no disponible")),12000); }),
    ]);
  } finally { if(timeout) clearTimeout(timeout); }
}

// A user gesture is needed for prompt=true. Reconciliation never prompts.
export async function syncBrowserChatPush(token: string, prompt = false): Promise<BrowserChatPushStatus> {
  const initial = browserChatPushStatus();
  if (initial === "native" || initial === "unsupported" || initial === "denied") return initial;
  if (initial === "prompt" && !prompt) return initial;
  if (currentToken() !== token) return "checking";
  try {
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return permission === "denied" ? "denied" : "prompt";
    }
    const reg = await readyRegistration();
    if (currentToken() !== token) return "checking";
    let sub = await reg.pushManager.getSubscription();
    const account=currentAccount();
    const owner=localStorage.getItem(OWNER_KEY);
    // Never reuse a shared device endpoint across distinct signed-in accounts.
    if(sub && owner && account && owner!==account){
      if(!await sub.unsubscribe())return "error";
      sub=null;
    }
    // Old installs may have a subscription created using another VAPID key.
    const key=applicationServerKey();
    const previous=sub?.options?.applicationServerKey;
    if (sub && previous && (previous.byteLength!==key.byteLength || new Uint8Array(previous).some((x,i)=>x!==new Uint8Array(key)[i]))) {
      if (!await sub.unsubscribe()) return "error";
      sub=null;
    }
    sub ??= await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:key});
    if (currentToken() !== token) return "checking";
    const res = await fetch(API+"/chat/browser-push",{
      method:"POST",
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
      body:JSON.stringify({subscription:sub.toJSON()}),
      ...(typeof AbortSignal.timeout === "function" ? {signal:AbortSignal.timeout(12000)} : {}),
    });
    if(currentToken()!==token)return "checking";
    if(!res.ok)return "error";
    if(account)localStorage.setItem(OWNER_KEY,account);
    return "active";
  } catch { return currentToken() === token ? "error" : "checking"; }
}

// Commercial alerts are registered only after the separate explicit opt-in.
export async function registerCommercialBrowserPush(token:string):Promise<boolean>{
  if(currentToken()!==token || Notification.permission!=="granted")return false;
  try{
    const reg=await readyRegistration();
    const sub=await reg.pushManager.getSubscription();
    if(!sub||currentToken()!==token)return false;
    return (await fetch(API+"/push/subscribe",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({subscription:sub.toJSON()})})).ok;
  }catch{return false;}
}

