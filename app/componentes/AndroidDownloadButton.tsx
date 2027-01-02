"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, RefreshCw } from "lucide-react";
import { useTracking } from "../context/TrackingContext";

type AppVersion = { version: string; versionCode: number; apkUrl: string; label?: string };
const STORE = "https://play.google.com/store/apps/details?id=com.rosariomarket.app";
const WHATSAPP = "https://wa.me/543413559323?text=Hola%2C%20Gabriel.%20Me%20gustar%C3%ADa%20ser%20tester%20de%20tu%20app%20Rosario%20Market.%20%C2%BFMe%20pas%C3%A1s%20la%20invitaci%C3%B3n%3F";
const INVITE = "https://play.google.com/apps/testing/com.rosariomarket.app";
// Enable only after the owner has linked this group to the Alpha track.
const groupId = process.env.NEXT_PUBLIC_ALPHA_GOOGLE_GROUP?.trim() ?? "rosario-market-testers@googlegroups.com";
const GROUP = groupId && /^[a-z0-9_-]+@googlegroups\.com$/i.test(groupId)
  ? "https://groups.google.com/g/" + groupId.split("@")[0] : "";
const initiallyTesting = process.env.NEXT_PUBLIC_ANDROID_RELEASE_CHANNEL !== "production";

function compareVersions(a: string, b: string) {
  const aa = a.split(".").map(n => Number(n) || 0);
  const bb = b.split(".").map(n => Number(n) || 0);
  for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
    const d = (aa[i] || 0) - (bb[i] || 0);
    if (d) return d;
  }
  return 0;
}

function removeLegacyInstallButtons() {
  const selectors = [
    ".btn-pwa-install",
    "[data-pwa-install]",
    "[data-install-pwa]",
    "[aria-label*='instalar' i]",
    "[title*='instalar' i]",
  ];
  document.querySelectorAll(selectors.join(",")).forEach((el) => {
    if ((el as HTMLElement).id !== "rosario-market-apk-action") el.remove();
  });

  const official = document.getElementById("rosario-market-apk-action");
  document.querySelectorAll("#rosario-market-apk-action").forEach((el, i) => {
    if (i > 0 && el !== official) el.remove();
  });
}

export default function AndroidDownloadButton() {
  const [testing, setTesting] = useState(initiallyTesting);
  const dialog = useRef<HTMLDialogElement>(null);
  const { track } = useTracking();
  const [target, setTarget] = useState<Element | null>(null);
  const [latest, setLatest] = useState<AppVersion | null>(null);
  const [playUpdate,setPlayUpdate] = useState(false);
  const [ua, setUa] = useState("");
  const [apple,setApple]=useState(false);
  const [standalone,setStandalone]=useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    const onUpdate = () => setPlayUpdate(true);
    window.addEventListener("rm-play-update",onUpdate);
    const checkListing = () => {
      if (document.hidden || !initiallyTesting || /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1)) return;
      fetch("/api/android-release", {signal:ctrl.signal,credentials:"omit",cache:"no-store"})
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.available !== true || ctrl.signal.aborted) return;
          dialog.current?.close();
          setTesting(false);
          try { localStorage.setItem("rm-play-public","1"); } catch {}
        }).catch(()=>{});
    };
    try { if (localStorage.getItem("rm-play-public")==="1") setTesting(false); } catch {}
    checkListing();
    const timer = window.setInterval(checkListing, 15*60*1000);
    document.addEventListener("visibilitychange",checkListing);
    setUa(navigator.userAgent || "");
    setApple(/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1));
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & {standalone?:boolean}).standalone===true);
    const actions = document.querySelector(".navbar-actions");
    setTarget(actions);

    removeLegacyInstallButtons();
    const observer = new MutationObserver(removeLegacyInstallButtons);
    observer.observe(document.body, { childList: true, subtree: true });

    fetch("/app-version.json", { cache: "no-store" })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(setLatest)
      .catch(() => setLatest({ version: "4.0.0", versionCode: 52, apkUrl: STORE }));

    return () => { ctrl.abort(); observer.disconnect(); window.clearInterval(timer); document.removeEventListener("visibilitychange",checkListing); window.removeEventListener("rm-play-update",onUpdate); };
  }, []);

  const nativeVersion = useMemo(
    () => ua.match(/RosarioMarketAndroid\/([0-9.]+)/i)?.[1] || null,
    [ua]
  );
  const insideAndroidApp = !!nativeVersion || /;\s*wv\)/i.test(ua) || /\bwv\b/i.test(ua);
  const hasUpdate = playUpdate || !!(nativeVersion && latest && compareVersions(latest.version, nativeVersion) > 0);

  if (!target || (apple && standalone) || (insideAndroidApp && !hasUpdate)) return null;

  const isUpdate = insideAndroidApp && hasUpdate;
  const ask = !apple && testing && !isUpdate;
  const label = apple ? "Instalar Rosario Market en iPhone o iPad" : isUpdate ? "Actualizar Rosario Market" : ask ? "¿Querés ser tester?" : "Descargar Rosario Market para Android";
  const action = { display: "block", padding: "13px 10px", borderRadius: 12, textAlign: "center" as const, fontWeight: 700, textDecoration: "none" };
  return <>
    {createPortal(
      <a id="rosario-market-apk-action" href={apple ? "https://support.apple.com/es-lamr/guide/iphone/iphea86e5236/ios" : ask ? (GROUP || WHATSAPP) : STORE}
        aria-label={label} title={label} aria-haspopup={ask || apple ? "dialog" : undefined}
        onClick={e => {
          if ((ask || apple) && dialog.current?.showModal) {
            e.preventDefault();
            dialog.current.showModal();
          } else {
            track(isUpdate ? "apk_update" : "apk_download", { source: "navbar" });
          }
        }}
      style={{ order:9999,width:38,height:38,minWidth:38,flex:"0 0 38px",display:"inline-flex",alignItems:"center",justifyContent:"center",background:"rgba(249,115,22,0.08)",border:"1px solid rgba(249,115,22,0.28)",borderRadius:10,color:"#f97316",textDecoration:"none",padding:0,boxSizing:"border-box" }}
      >
        {isUpdate ? <RefreshCw size={18} /> : <Download size={18} />}
      </a>, target)}
    {apple && createPortal(
      <dialog ref={dialog} aria-labelledby="rm-ios-title" id="rm-ios-dialog" style={{margin:"auto",padding:24,border:0,borderRadius:20,background:"white",color:"#123a5a",width:"min(390px, 92vw)",boxSizing:"border-box",maxHeight:"90dvh",overflowY:"auto",lineHeight:1.5}}>
        <style>{`#rm-ios-dialog::backdrop{background:rgba(7,25,45,.66)}`}</style>
        <img src="/assets/offerton.png" width={58} height={58} alt="" style={{borderRadius:14}}/>
        <h2 id="rm-ios-title" style={{fontSize:24,fontWeight:800,margin:"12px 0"}}>Instalá Rosario Market en iPhone</h2>
        <p>Usá la app web directamente desde tu pantalla de inicio, sin pasar por Google Play.</p>
        <ol style={{paddingLeft:22,display:"grid",gap:10,margin:"16px 0"}}><li>Abrí Rosario Market en Safari.</li><li>Tocá el botón Compartir (o el menú de página).</li><li>Elegí <strong>Agregar a inicio</strong>.</li><li>Si aparece, activá <strong>Abrir como app web</strong> y tocá Agregar.</li></ol>
        <button type="button" onClick={()=>dialog.current?.close()} style={{...action,width:"100%",background:"#f97316",color:"#123a5a",border:0,cursor:"pointer"}}>Entendido</button>
      </dialog>,document.body)}
    {ask && createPortal(
      <dialog ref={dialog} aria-labelledby="rm-test-title" id="rm-test-dialog"
        style={{ margin:"auto", padding:24, border:0, borderRadius:20, background:"white", color:"#123a5a", width:"min(390px, 92vw)", boxSizing:"border-box", maxHeight:"90dvh", overflowY:"auto", lineHeight:1.45 }}>
        <style>{`#rm-test-dialog::backdrop{background:rgba(7,25,45,.66)}`}</style>
        <p style={{color:"#a44109",fontWeight:700,fontSize:14}}>Rosario Market · Prueba cerrada</p>
        <h2 id="rm-test-title" style={{fontSize:25,fontWeight:800,margin:"6px 0 12px"}}>¿Querés ser tester?</h2>
        <p>Probá Rosario Market durante 14 días y contanos qué mejorarías. Usá la misma cuenta de Google en todos los pasos.</p>
        <a href={GROUP || WHATSAPP} target="_blank" rel="noopener noreferrer" style={{...action,background:"#08764c",color:"white",margin:"16px 0 8px"}}>
          {GROUP ? "1. Unirme al grupo de Google" : "1. Pedir acceso por WhatsApp"}
        </a>
        <p style={{fontSize:14}}>{GROUP ? "En Google Groups, tocá «Unirme al grupo». Si ya sos miembro, seguí con el paso 2." : "Cuando te confirmen que agregaron tu correo, volvé acá. Si ya estás en la lista, seguí con el paso 2."}</p>
        <a href={INVITE} target="_blank" rel="noopener noreferrer" style={{...action,background:"#fff0e4",color:"#933700",margin:"10px 0"}}>2. Aceptar la prueba cerrada</a>
        <p style={{fontSize:14}}>Confirmá tu participación en Google Play. Si ya aceptaste, andá directo a la descarga.</p>
        <a href={STORE} style={{...action,background:"#123a5a",color:"white",margin:"10px 0"}}
          onClick={() => { dialog.current?.close(); track("apk_download", {source:"tester"}); }}>
          3. Descargar en Google Play
        </a>
        {GROUP && <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" style={{...action,color:"#08764c",textDecoration:"underline",fontSize:14}}>¿Problemas para unirte? Escribinos por WhatsApp</a>}
        <button type="button" onClick={() => dialog.current?.close()} style={{...action,width:"100%",color:"#123a5a",background:"transparent",border:0,cursor:"pointer",marginTop:6}}>Ahora no</button>
      </dialog>, document.body)}
  </>;
}
