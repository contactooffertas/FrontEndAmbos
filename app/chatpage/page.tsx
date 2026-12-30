"use client";
import {OfficialBadge,OfficialBusinessLink,ProfessionalIdentityBadge,OFFICIAL_LOGO} from "../componentes/OfficialIdentity";
import MarketImage from "../componentes/MarketImage";
import { useEffect, useLayoutEffect, useRef, useState, useCallback, Suspense } from "react";
import { createPortal } from "react-dom";
import { afterClear,rememberClearCutoff,visibleChatMessages,withoutClearedPreview } from "../lib/chatClearState";
import { useRouter, useSearchParams } from "next/navigation";
import MainLayout from "../componentes/MainLayout";
import ChatPushControl from "../componentes/ChatPushControl";
import { useAuth } from "../context/authContext";
import Link from "next/link";

import ReportModal from "../componentes/reportModal";
import {
  Send,
  ImageIcon,
  Trash2,
  ArrowLeft,
  Search,
  CheckCheck,
  Check,
  X,
  MessageCircle,
  Loader2,
  SmilePlus,
  ShieldCheck,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Bell,
  Flag,
  MoreVertical,
  Reply,
  Pencil,
  Ban,
  Eraser,
  Clock3,
} from "lucide-react";
import { io, Socket } from "socket.io-client";
import Swal from "sweetalert2";
import "../styles/chatpage.css";

const API = "https://new-backend-lovat.vercel.app/api";
const WS_URL = "https://renderbackendconsocket.onrender.com";

const SECURITY_SEEN_KEY = "chat_security_seen_v1";

interface Participant {
  _id: string;
  name: string;
  logo?: string;
  avatar?: string;
}
interface ConvLastMsg {
  text?: string;
  image?: string;
  createdAt: string;
}
interface Conversation {
  _id: string;
  officialContact?: {id:string;name:string;logo?:string};
  identityContact?: {id:string;name:string;kind:"business"|"professional"};
  lastSeenAt?: string | null;
  clearedAt?: string | null;
  participants: Participant[];
  other: Participant;
  lastMessage?: ConvLastMsg | null;
  updatedAt: string;
  unreadCount: number;
  isBlocked?: boolean;
  blockedBy?: string | null;
  blockedUsers?: string[];
  temporaryMode?: { enabled: boolean; ttlHours: number; enabledBy?: string | null };
  kind?: "direct" | "group";
  name?: string;
}
interface Message {
  _id: string;
  conversation: string;
  sender: Participant;
  text?: string;
  image?: string;
  createdAt: string;
  deliveredBy?: string[];
  readBy: string[];
  editedAt?: string | null;
  replyTo?: string | null;
  replySnapshot?: {
    messageId?: string | null;
    text?: string;
    image?: string | null;
    senderName?: string;
  };
  reactions?: { user: string; emoji: string }[];
}

interface Announcement {
  _id: string;
  title: string;
  message: string;
  audience: "all" | "seller" | "buyer";
  durationHours: number;
  link?: string;
  createdAt: string;
  expiresAt: string;
}

function linkifyChatText(value: string) {
  const pattern = /(^|[\s([{])((?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|ar|net|org|edu|gov|io|app|co|info|me|dev|uy|br)(?:[/?#][^\s<>"']*)?)(?![\w@-]|\.[a-z0-9])/gi;
  const pieces: React.ReactNode[] = [];
  let offset=0;
  for (const match of value.matchAll(pattern)) {
    const start=match.index!+match[1].length;
    let url=match[2].replace(/[.,;:!?]+$/,"");
    while (url.endsWith(")") && (url.match(/\)/g)||[]).length>(url.match(/\(/g)||[]).length) url=url.slice(0,-1);
    let href: string;
    try { const parsed=new URL(/^https?:\/\//i.test(url)?url:"https://"+url); if (!["http:","https:"].includes(parsed.protocol)||!parsed.hostname) continue; href=parsed.href; }
    catch { continue; }
    pieces.push(value.slice(offset,start));
    pieces.push(<a key={start} href={href} target={typeof window!=="undefined" && (window as any).RosarioMarketAndroid ? "_self" : "_blank"} rel="noopener noreferrer" onClick={e=>e.stopPropagation()} style={{color:"inherit",fontWeight:650,textDecoration:"underline",overflowWrap:"anywhere"}}>{url}</a>);
    offset=start+url.length;
  }
  pieces.push(value.slice(offset));
  return pieces;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function presenceLabel(lastSeenAt?: string | null) {
  if (!lastSeenAt) return "Sin actividad reciente";
  const d = new Date(lastSeenAt);
  if (!Number.isFinite(d.getTime())) return "Sin actividad reciente";
  const now = new Date();
  const clock = d.toLocaleTimeString("es-AR", {hour:"2-digit",minute:"2-digit"});
  if (d.toDateString() === now.toDateString()) return "Últ. vez hoy a las " + clock;
  const yesterday = new Date(now); yesterday.setDate(now.getDate()-1);
  if (d.toDateString() === yesterday.toDateString()) return "Últ. vez ayer a las " + clock;
  return "Últ. vez " + d.toLocaleDateString("es-AR") + " · " + clock;
}
function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return "ahora";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  const d = new Date(iso);
  if (diff < 86_400_000)
    return d.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  if (diff < 7 * 86_400_000)
    return d.toLocaleDateString("es", { weekday: "short" });
  return d.toLocaleDateString("es", { day: "2-digit", month: "2-digit" });
}
function timeFull(iso: string) {
  return new Date(iso).toLocaleTimeString("es", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
function dateSep(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 86_400_000) return "Hoy";
  if (diff < 2 * 86_400_000) return "Ayer";
  return new Date(iso).toLocaleDateString("es", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}
function avatarUrl(p?: Partial<Participant> | null) {
  if (p?.logo) return p.logo;
  if (p?.avatar) return p.avatar;
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(p?.name || "?")}&background=f97316&color=fff&size=96&bold=true`;
}

// ── FIX 1: Web Audio API — no depende de archivos externos ni sufre CORS/autoplay block ──
function playNotif() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.12);

    gainNode.gain.setValueAtTime(0.25, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.35);

    // Cerrar el contexto para liberar recursos
    oscillator.onended = () => ctx.close();
  } catch {
    /* silent */
  }
}

function clearNativeNotifications(conversationId: string, messageIds: string[]) {
  try {
    const bridge=(window as any).RosarioMarketPush;
    if(bridge?.clearChatMessages) bridge.clearChatMessages(JSON.stringify(messageIds));
    else bridge?.clearNotifications?.();
    navigator.serviceWorker?.controller?.postMessage({type:"CHAT_READ",conversationId,messageIds});
  } catch {
    /* web/PWA: no native bridge */
  }
}

function ConvSkeleton() {
  return (
    <>
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px" }}
        >
          <div style={{
            width: 48, height: 48, borderRadius: "50%", flexShrink: 0,
            background: "linear-gradient(90deg,#f0f0f0 25%,#e0e0e0 50%,#f0f0f0 75%)",
            backgroundSize: "200% 100%",
            animation: "shimmer 1.4s ease-in-out infinite",
          }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 7 }}>
            {[`${50 + i * 7}%`, `${40 + i * 5}%`].map((w, j) => (
              <div key={j} style={{
                height: j === 0 ? 13 : 11, width: w, borderRadius: 6,
                background: "linear-gradient(90deg,#f0f0f0 25%,#e0e0e0 50%,#f0f0f0 75%)",
                backgroundSize: "200% 100%",
                animation: "shimmer 1.4s ease-in-out infinite",
              }} />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

// ─── Announcement countdown ───────────────────────────────────────────────────
function useCountdown(expiresAt: string) {
  const [text, setText] = useState("");
  useEffect(() => {
    const update = () => {
      const ms = new Date(expiresAt).getTime() - Date.now();
      if (ms <= 0) { setText("Expirado"); return; }
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      setText(h > 0 ? `${h}h ${m}m restantes` : `${m}m restantes`);
    };
    update();
    const t = setInterval(update, 60000);
    return () => clearInterval(t);
  }, [expiresAt]);
  return text;
}

// ─── Banner Modal ─────────────────────────────────────────────────────────────
function BannerModal({
  announcements,
  seenAnnouncements,
  onSeenAnnouncement,
  onClose,
}: {
  announcements: Announcement[];
  seenAnnouncements: Set<string>;
  onSeenAnnouncement: (id: string) => void;
  onClose: () => void;
}) {
  const now = new Date();
  const activeAnns = announcements.filter((a) => new Date(a.expiresAt) > now);
  const total = activeAnns.length + 1;
  const [idx, setIdx] = useState(() => {
    const firstUnseen = activeAnns.findIndex((a) => !seenAnnouncements.has(a._id));
    return firstUnseen >= 0 ? firstUnseen : 0;
  });

  const current = idx < activeAnns.length ? activeAnns[idx] : null;
  const isSecurity = idx >= activeAnns.length;

  useEffect(() => {
    if (current && !seenAnnouncements.has(current._id)) onSeenAnnouncement(current._id);
  }, [idx, current]);

  const countdown = current ? current.expiresAt : "";
  const cdText = useCountdown(countdown || new Date(Date.now() + 99999999).toISOString());

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 9999,
        background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
        display: "flex", alignItems: "flex-start", justifyContent: "center",
        padding: "clamp(8px,3vw,24px)", paddingTop: "clamp(48px,8vh,96px)",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff", borderRadius: 16,
          boxShadow: "0 20px 60px rgba(0,0,0,0.18), 0 4px 16px rgba(0,0,0,0.1)",
          width: "100%", maxWidth: 420, overflow: "hidden",
          animation: "bannerSlideIn 0.3s cubic-bezier(0.34,1.56,0.64,1)",
        }}
      >
        <div style={{
          background: isSecurity
            ? "linear-gradient(135deg,#1e3a5f,#2563eb)"
            : "linear-gradient(135deg,#f97316,#ea580c)",
          padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {isSecurity ? <ShieldCheck size={18} color="#fff" /> : <Bell size={18} color="#fff" />}
            <span style={{ color: "#fff", fontWeight: 800, fontSize: "0.88rem" }}>
              {isSecurity ? "Seguridad primero" : "Anuncio importante"}
            </span>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "rgba(255,255,255,0.2)", border: "none", borderRadius: 8,
              padding: "4px 8px", cursor: "pointer", color: "#fff",
              display: "flex", alignItems: "center",
            }}
          >
            <X size={15} />
          </button>
        </div>

        <div style={{ padding: "18px 20px" }}>
          {isSecurity ? (
            <>
              <p style={{ fontSize: "0.84rem", color: "#374151", lineHeight: 1.65, margin: "0 0 14px" }}>
                Para tu tranquilidad, acordá el pago y la entrega por este chat.
                Nunca compartas fotos de tu tarjeta de crédito, claves de cajero
                ni datos bancarios sensibles. El trato es directo entre vos y el
                vendedor: la plataforma no interviene en las transacciones.
              </p>
              <a href="/terminos" style={{
                display: "inline-flex", alignItems: "center", gap: 5,
                fontSize: "0.78rem", color: "#2563eb", fontWeight: 600, textDecoration: "none",
              }}>
                <ExternalLink size={13} /> Ver términos y condiciones
              </a>
            </>
          ) : current ? (
            <>
              <h3 style={{ fontSize: "0.95rem", fontWeight: 800, color: "#111", margin: "0 0 10px" }}>
                {current.title}
              </h3>
              <p style={{ fontSize: "0.84rem", color: "#374151", lineHeight: 1.65, margin: "0 0 12px" }}>
                {current.message}
              </p>
              {current.link && (
                <a href={current.link} target="_blank" rel="noopener noreferrer" style={{
                  display: "inline-flex", alignItems: "center", gap: 5,
                  fontSize: "0.78rem", color: "#f97316", fontWeight: 600,
                  textDecoration: "none", marginBottom: 10,
                }}>
                  <ExternalLink size={13} />
                  {current.link.length > 40 ? current.link.slice(0, 40) + "…" : current.link}
                </a>
              )}
              <div style={{ fontSize: "0.7rem", color: "#9ca3af", marginTop: 4 }}>
                {countdown ? cdText : ""}
              </div>
            </>
          ) : null}
        </div>

        {total > 1 && (
          <div style={{
            borderTop: "1px solid #f0f0f0", padding: "12px 20px",
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <button onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}
              style={{ background: "none", border: "none", cursor: idx === 0 ? "not-allowed" : "pointer", opacity: idx === 0 ? 0.3 : 1, padding: 4, display: "flex", alignItems: "center" }}>
              <ChevronLeft size={18} color="#6b7280" />
            </button>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              {Array.from({ length: total }).map((_, i) => (
                <button key={i} onClick={() => setIdx(i)} style={{
                  width: i === idx ? 20 : 7, height: 7, borderRadius: 999,
                  background: i === idx ? (i >= activeAnns.length ? "#2563eb" : "#f97316") : "#e5e7eb",
                  border: "none", cursor: "pointer", padding: 0, transition: "all 0.2s",
                }} />
              ))}
            </div>
            <button onClick={() => setIdx((i) => Math.min(total - 1, i + 1))} disabled={idx === total - 1}
              style={{ background: "none", border: "none", cursor: idx === total - 1 ? "not-allowed" : "pointer", opacity: idx === total - 1 ? 0.3 : 1, padding: 4, display: "flex", alignItems: "center" }}>
              <ChevronRight size={18} color="#6b7280" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Banner Trigger Button ────────────────────────────────────────────────────
function BannerTrigger({ hasUnseen, glowActive, onClick }: {
  hasUnseen: boolean;
  glowActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: 6,
        padding: "7px 13px", borderRadius: 10, border: "none",
        background: hasUnseen
          ? "linear-gradient(135deg,#f97316,#ea580c)"
          : "rgba(37,99,235,0.08)",
        color: hasUnseen ? "#fff" : "#2563eb",
        fontSize: "0.78rem", fontWeight: 700, cursor: "pointer",
        marginBottom: 10, position: "relative", transition: "all 0.2s",
        boxShadow: glowActive
          ? "0 0 0 4px rgba(249,115,22,0.18), 0 0 16px rgba(249,115,22,0.25)"
          : "none",
        animation: glowActive ? "glowPulse 1.8s ease-in-out infinite" : "none",
      }}
    >
      {hasUnseen ? <Bell size={14} /> : <ShieldCheck size={14} />}
      {hasUnseen ? "Nuevo anuncio" : "Aviso de seguridad"}
      {hasUnseen && (
        <span style={{
          position: "absolute", top: -4, right: -4,
          width: 10, height: 10, borderRadius: "50%",
          background: "#ef4444", border: "2px solid #fff",
        }} />
      )}
    </button>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════
function ChatPageInner() {
  const { user } = useAuth();
  const router   = useRouter();
  const params   = useSearchParams();

  const token  = typeof window !== "undefined" ? localStorage.getItem("marketplace_token") : null;
  const userId = (user as any)?._id || (user as any)?.id || "";
  const isAdmin = (user as any)?.role === "admin";

  const [conversations, setConversations]   = useState<Conversation[]>([]);
  const [activeId, setActiveId]             = useState<string | null>(null);
  const [messages, setMessages]             = useState<Message[]>([]);
  const [optimisticMessage, setOptimisticMessage] = useState<Message | null>(null);
  const displayedMessages = optimisticMessage && optimisticMessage.conversation === activeId && !messages.some(m=>m._id===optimisticMessage._id)
    ? [...messages,optimisticMessage] : messages;
  const [text, setText]                     = useState("");
  const contactDraft=useRef("");
  useEffect(()=>{
    const conversation=params?.get("conversationId"),product=params?.get("producto"),video=params?.get("video"),business=params?.get("negocio");
    if(!conversation||contactDraft.current===conversation)return;
    const valid=(s:string|null)=>!!s&&/^[a-f0-9]{24}$/i.test(s);
    const link=valid(video)?`https://www.rosariomarket.com.ar/videos?v=${video}`:valid(product)&&valid(business)?`https://www.rosariomarket.com.ar/negocio/${business}?p=${product}`:"";
    if(link){contactDraft.current=conversation;setText(prev=>prev||"Hola, me interesa esta publicación: "+link);}
  },[params]);
  const [imgFile, setImgFile]               = useState<File | null>(null);
  const [imgPreview, setImgPreview]         = useState<string | null>(null);
  const [convsLoading, setConvsLoading]     = useState(true);
  const [msgsLoading, setMsgsLoading]       = useState(false);
  const [sending, setSending]               = useState(false);
  const sendingRef = useRef(false);
  const [sendError, setSendError] = useState("");
  const pendingNonce = useRef<{id:string; conv:string; text:string; file:File|null; reply?:string}|null>(null);
  const [search, setSearch]                 = useState("");
  const [typing, setTyping]                 = useState(false);
  useEffect(()=>{if(!typing)return;const t=setTimeout(()=>setTyping(false),5000);return()=>clearTimeout(t)},[typing]);
  const [mobileView, setMobileView]         = useState<"list" | "chat">("list");
  const [lightbox, setLightbox]             = useState<string | null>(null);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo]         = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [chatMenuOpen, setChatMenuOpen]     = useState(false);
  const [chatActionBusy, setChatActionBusy] = useState(false);
  const menuWrapRef=useRef<HTMLDivElement|null>(null);
  const [clearChatTarget,setClearChatTarget]=useState<{id:string;name:string}|null>(null);
  const [clearingChat,setClearingChat]=useState(false);
  const clearBusyRef=useRef(false);
  const [clearChatError,setClearChatError]=useState("");
  const clearCancelRef=useRef<HTMLButtonElement|null>(null);
  const cutoffsRef=useRef(new Map<string,number>());
  useEffect(()=>{cutoffsRef.current.clear();setClearChatTarget(null);setChatMenuOpen(false);},[userId]);
  const filteredConversations=(items:Conversation[])=>items.map(c=>withoutClearedPreview(cutoffsRef.current,c));
  const visibleMessages=(id:string,items:Message[],cutoff?:string|null)=>visibleChatMessages(cutoffsRef.current,id,items,cutoff);
  useEffect(()=>{
    if(!chatMenuOpen)return;
    const outside=(event:PointerEvent)=>{
      if(!menuWrapRef.current?.contains(event.target as Node))setChatMenuOpen(false);
    };
    const focusOutside=(event:FocusEvent)=>{if(!menuWrapRef.current?.contains(event.target as Node))setChatMenuOpen(false);};
    const key=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){setChatMenuOpen(false);menuWrapRef.current?.querySelector("button")?.focus();}
    };
    document.addEventListener("pointerdown",outside,true);
    document.addEventListener("keydown",key);
    document.addEventListener("focusin",focusOutside);
    return()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",key);document.removeEventListener("focusin",focusOutside);};
  },[chatMenuOpen]);
  useEffect(()=>{setChatMenuOpen(false);},[activeId,mobileView]);
  useEffect(()=>{
    if(!clearChatTarget)return;
    clearCancelRef.current?.focus();
    const key=(event:KeyboardEvent)=>{if(event.key==="Escape"&&!clearBusyRef.current)setClearChatTarget(null)};
    document.addEventListener("keydown",key);
    return()=>document.removeEventListener("keydown",key);
  },[clearChatTarget]);
  const [deleteChatTarget, setDeleteChatTarget] = useState<Conversation | null>(null);
  const [deleteMessageTarget, setDeleteMessageTarget] = useState<Message | null>(null);
  const [deletingChat, setDeletingChat] = useState(false);
  const [deletingMessage, setDeletingMessage] = useState(false);

  // ── Banner state ──────────────────────────────────────────────────────────
  const [announcements, setAnnouncements]         = useState<Announcement[]>([]);
  const [seenAnnouncements, setSeenAnnouncements] = useState<Set<string>>(new Set());
  const [bannerOpen, setBannerOpen]               = useState(false);
  const [glowActive, setGlowActive]               = useState(false);

  // ── Report / blocked state ────────────────────────────────────────────────
  const [reportTarget, setReportTarget] = useState<Participant | null>(null);
  const [convBlocked, setConvBlocked]   = useState<{ isBlocked: boolean; blockedBy: string | null } | null>(null);

  const convsLoadedRef = useRef(false);
  const socketRef      = useRef<Socket | null>(null);
  const msgsEndRef     = useRef<HTMLDivElement | null>(null);
  const msgsAreaRef    = useRef<HTMLDivElement | null>(null);
  const chatRootRef    = useRef<HTMLDivElement | null>(null);
  const fileRef        = useRef<HTMLInputElement | null>(null);
  const typingTimer    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIdRef    = useRef<string | null>(null);
  // Ref con la lista de conversaciones actualizada, para poder resolver el id
  // del "otro" participante dentro del handler de socket sin recrear el efecto
  const conversationsRef = useRef<Conversation[]>([]);

  useEffect(() => { activeIdRef.current = activeId; }, [activeId]);
  useEffect(() => { conversationsRef.current = conversations; }, [conversations]);

  // Medir después de recuperar la sesión y reservar el espacio real del menú.
  useLayoutEffect(() => {
    const root = chatRootRef.current;
    if (!root) return;
    let raf = 0;
    const dock = document.querySelector<HTMLElement>("nav.rmDock");
    const viewport = window.visualViewport;
    const measure = () => {
      const visibleBottom = viewport
        ? viewport.offsetTop + viewport.height
        : document.documentElement.clientHeight;
      const inputFocused = !!root.querySelector(".input-ta:focus");
      const keyboardOpen = window.innerWidth <= 800 && mobileView === "chat" &&
        (inputFocused || (!!viewport && window.innerHeight - viewport.height > 120));
      // Ocultar la navegación general solamente mientras se escribe en móvil.
      root.classList.toggle("keyboard-open", keyboardOpen);
      const dockRect = dock?.getBoundingClientRect();
      const bottom = dockRect && dockRect.height > 0
        ? Math.min(visibleBottom, dockRect.top) : visibleBottom;
      const height = Math.max(0, Math.floor(bottom - root.getBoundingClientRect().top));
      const next = `${height}px`;
      if (root.style.getPropertyValue("--chat-viewport-height") !== next) {
        root.style.setProperty("--chat-viewport-height", next);
      }
    };
    const updateHeight = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    measure();
    const timer = window.setTimeout(updateHeight, 350);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateHeight) : null;
    document.querySelectorAll(".navbar, .category-bar, .rmDock, main > :not(.chat-root)").forEach(el => {
      // El chat cambia su propia altura; no observar su contenedor.
      if (el instanceof HTMLElement && !el.contains(root)) observer?.observe(el);
    });
    window.addEventListener("resize", updateHeight);
    window.addEventListener("scroll", updateHeight, { passive: true });
    viewport?.addEventListener("resize", updateHeight);
    viewport?.addEventListener("scroll", updateHeight);
    document.addEventListener("focusin", updateHeight);
    document.addEventListener("focusout", updateHeight);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener("resize", updateHeight);
      window.removeEventListener("scroll", updateHeight);
      viewport?.removeEventListener("resize", updateHeight);
      viewport?.removeEventListener("scroll", updateHeight);
      document.removeEventListener("focusin", updateHeight);
      document.removeEventListener("focusout", updateHeight);
      root.classList.remove("keyboard-open");
    };
  }, [userId, mobileView]);

  const activeConv = conversations.find((c) => c._id === activeId) ?? null;
  const effectiveConv =
    activeConv ??
    (activeId
      ? ({
          _id: activeId, participants: [],
          other: { _id: "", name: "Cargando...", logo: undefined, avatar: undefined },
          lastMessage: null, updatedAt: new Date().toISOString(), unreadCount: 0,
        } as Conversation)
      : null);

  const [presenceClock,setPresenceClock] = useState(Date.now);
  useEffect(()=>{const t=setInterval(()=>setPresenceClock(Date.now()),5000);return()=>clearInterval(t)},[]);
  const presenceTime = effectiveConv?.lastSeenAt ? new Date(effectiveConv.lastSeenAt).getTime() : 0;
  const online = !!presenceTime && presenceClock-presenceTime < 60000 && !effectiveConv?.isBlocked && !(effectiveConv?.blockedUsers?.length);
  const statusText = effectiveConv?.kind === "group" ? "Chat grupal" : online ? "En línea" : presenceLabel(effectiveConv?.lastSeenAt);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    // ── FIX 4: setTimeout 0 para esperar que el DOM se actualice ──
    setTimeout(() => {
      const area = msgsAreaRef.current;
      area?.scrollTo({ top: area.scrollHeight, behavior });
    }, 0);
  }, []);

  // ── Load announcements ────────────────────────────────────────────────────
  const loadAnnouncements = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API}/announcements/active`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const items: Announcement[] = data.announcements || [];
      const now = new Date();
      const active = items.filter((a) => new Date(a.expiresAt) > now);
      setAnnouncements(active);
      const seen = new Set<string>();
      active.forEach((a) => {
        if (localStorage.getItem(`chat_ann_seen_${a._id}`)) seen.add(a._id);
      });
      setSeenAnnouncements(seen);
      return active;
    } catch { /* silent */ }
    return [];
  }, [token]);

  useEffect(() => {
    if (!convsLoading && !convsLoadedRef.current) {
      convsLoadedRef.current = true;
      loadAnnouncements().then((active) => {
        if (!active) return;
        const now = new Date();
        const validActive = active.filter((a) => new Date(a.expiresAt) > now);
        const securitySeen = !!localStorage.getItem(SECURITY_SEEN_KEY);
        const hasUnseenAnn = validActive.some((a) => !localStorage.getItem(`chat_ann_seen_${a._id}`));
        if (hasUnseenAnn || !securitySeen) {
          setGlowActive(true);
          setTimeout(() => setGlowActive(false), 8000);
        }
      });
    }
  }, [convsLoading, loadAnnouncements]);

  const handleSeenAnnouncement = (id: string) => {
    localStorage.setItem(`chat_ann_seen_${id}`, Date.now().toString());
    setSeenAnnouncements((prev) => new Set([...prev, id]));
  };

  const openBanner = () => {
    localStorage.setItem(SECURITY_SEEN_KEY, Date.now().toString());
    setGlowActive(false);
    setBannerOpen(true);
  };

  const now = new Date();
  const activeAnns   = announcements.filter((a) => new Date(a.expiresAt) > now);
  const hasUnseenAnn = activeAnns.some((a) => !seenAnnouncements.has(a._id));

  // ── Socket.io ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    const socket = io(WS_URL, {
      auth: { token },
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    // ── FIX 2: Al conectar/reconectar:
    //    1) unirse a sala personal user_${userId} (donde el backend emite new_message)
    //    2) re-join conversación activa si ya hay una abierta ──
    socket.on("connect", () => {
      console.log("[socket] conectado", socket.id);
      // CRÍTICO: el backend hace io.to(`user_${pid}`).emit(...)
      // sin esta línea nunca llegan los mensajes en tiempo real
      if (userId) socket.emit("join_user_room", { userId });
      if (activeIdRef.current) {
        socket.emit("join_conv", { conversationId: activeIdRef.current });
      }
    });

    socket.on("connect_error", (err) => {
      console.warn("[socket] connect_error:", err.message);
    });

    socket.on("new_message", (msg: Message) => {
      if(!afterClear(cutoffsRef.current,String(msg.conversation),msg.createdAt))return;
      const isActive = msg.conversation === activeIdRef.current && document.visibilityState === "visible";
      const isMe     = msg.sender._id === userId;

      if (isActive) {
        setMessages((prev) =>
          prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]
        );
        fetch(`${API}/chat/conversations/${msg.conversation}/read`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type":"application/json" },
          body:JSON.stringify({messageIds:[msg._id]})
        }).then((response) => {
          if (response.ok) clearNativeNotifications(msg.conversation,[msg._id]);
        }).catch(() => {})

      }

      // ── Solo sonar si el mensaje es de otra persona ──
      if (!isMe && document.visibilityState === "visible") playNotif();

      setConversations((prev) => {
        const exists = prev.some((c) => c._id === msg.conversation);
        const updated = prev.map((c) =>
          c._id !== msg.conversation ? c : {
            ...c,
            lastMessage: { text: msg.text, image: msg.image, createdAt: msg.createdAt },
            updatedAt:   msg.createdAt,
            unreadCount: isActive ? 0 : c.unreadCount + (isMe ? 0 : 1),
          }
        );
        if (!exists) {
          fetch(`${API}/chat/conversations`, { headers: { Authorization: `Bearer ${token}` } })
            .then((r) => r.json())
            .then((data: Conversation[]) => {
              setConversations(filteredConversations(data).sort((a, b) =>
                new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
              ));
            })
            .catch(() => {});
          return prev;
        }
        return [...updated].sort((a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
    });

    socket.on("message_delivered", ({ messageId, userId }: { messageId: string; userId: string }) => {
      setMessages((prev) => prev.map((m) => {
        if (m._id !== messageId || m.deliveredBy?.includes(userId)) return m;
        return { ...m, deliveredBy: [...(m.deliveredBy || []), userId] };
      }));
    });

    // Only a confirmed reader is allowed to advance the read ticks. The
    // legacy socket relay may omit readerId; REST polling then reconciles.
    socket.on("messages_read", ({ conversationId, readerId, messageIds }: { conversationId: string; readerId?:string; messageIds?:string[] }) => {
      if (conversationId !== activeIdRef.current || !readerId || readerId === userId) return;
      setMessages(prev=>prev.map(m => m.sender._id === userId && !m.readBy.includes(readerId) && (!messageIds || messageIds.includes(m._id))
        ? {...m,readBy:[...m.readBy,readerId],deliveredBy:[...new Set([...(m.deliveredBy||[]),readerId])]} : m));
    });

    socket.on("typing", ({ conversationId }: { conversationId: string }) => {
      if (conversationId === activeIdRef.current) setTyping(true);
    });
    socket.on("stop_typing", ({ conversationId }: { conversationId: string }) => {
      if (conversationId === activeIdRef.current) setTyping(false);
    });
    socket.on("message_deleted", ({ messageId, conversationId }: { messageId: string; conversationId: string }) => {
      if (conversationId === activeIdRef.current)
        setMessages((prev) => prev.filter((m) => m._id !== messageId));
    });
    socket.on("message_edited", (edited: Message) => {
      if (edited.conversation === activeIdRef.current) {
        setMessages((prev) => prev.map((message) => message._id === edited._id ? edited : message));
      }
    });
    socket.on("conversation_sync", async ({ conversationId }: { conversationId: string }) => {
      try {
        const convRes = await fetch(`${API}/chat/conversations`, {
          headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
        });
        if (convRes.ok) {
          const convs: Conversation[] = await convRes.json();
          setConversations(filteredConversations(convs).sort((a,b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
        }
        if (conversationId === activeIdRef.current) {
          const msgRes = await fetch(`${API}/chat/conversations/${conversationId}/messages`, {
            headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
          });
          if (msgRes.ok) {
            const data = await msgRes.json();
            if (activeIdRef.current !== conversationId) return;
            setMessages(visibleMessages(conversationId,Array.isArray(data) ? data : (data.messages ?? []),data.clearedAt));
            setConvBlocked(data.isBlocked ? { isBlocked: true, blockedBy: data.blockedBy } : null);
          }
        }
      } catch { /* el respaldo REST continúa activo */ }
    });

    socket.on("conversation_blocked", ({ conversationId, blockedBy }: { conversationId: string; blockedBy: string; reason: string }) => {
      setConversations(prev => prev.map(c =>
        c._id === conversationId ? { ...c, isBlocked: true, blockedBy } : c
      ));
      if (conversationId === activeIdRef.current) {
        setConvBlocked({ isBlocked: true, blockedBy });
      }
    });

    socket.on("conversation_unblocked", ({ conversationId }: { conversationId: string }) => {
      setConversations(prev => prev.map(c =>
        c._id === conversationId ? { ...c, isBlocked: false, blockedBy: null } : c
      ));
      if (conversationId === activeIdRef.current) {
        setConvBlocked(null);
      }
    });

    socket.on("new_announcement", (ann: Announcement) => {
      const role = (user as any)?.role === "seller" ? "seller" : "buyer";
      if (ann.audience !== "all" && ann.audience !== role) return;
      setAnnouncements((prev) => prev.some((a) => a._id === ann._id) ? prev : [ann, ...prev]);
      setGlowActive(true);
      setTimeout(() => setGlowActive(false), 8000);
    });

    socket.on("disconnect", (reason) => console.log("[socket] desconectado:", reason));

    return () => { socket.disconnect(); };
  }, [token, userId]);

  const loadConversations = useCallback(async () => {
    if (!token) return;
    setConvsLoading(true);
    try {
      const res = await fetch(`${API}/chat/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const data: Conversation[] = await res.json();
      setConversations(filteredConversations(data).sort((a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ));
    } catch { /* silent */ }
    finally { setConvsLoading(false); }
  }, [token]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  // Respaldo REST para WebView/Android y redes inestables: si Socket.IO se
  // corta, el chat sigue actualizándose como una app de mensajería normal.
  useEffect(() => {
    if (!token) return;
    let cancelled = false, busy = false, again = false, lastListSync = 0;
    const sync = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      if (busy) { again = true; return; }
      busy = true;
      try {
        const current = activeIdRef.current;
        if (current) {
          const msgRes = await fetch(`${API}/chat/conversations/${current}/messages`, {
            headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
          });
          if (msgRes.ok && !cancelled && activeIdRef.current === current && document.visibilityState === "visible") {
            const data = await msgRes.json();
            if (cancelled || activeIdRef.current !== current || document.visibilityState !== "visible") return;
            const incoming: Message[] = Array.isArray(data) ? data : (data.messages ?? []);
            // Reemplazar, no fusionar: así desaparecen también los mensajes
            // temporales vencidos y los que el usuario vació para sí.
            const next = visibleMessages(current,incoming,data.clearedAt).sort((a,b)=>new Date(a.createdAt).getTime()-new Date(b.createdAt).getTime());
            setMessages(prev=>JSON.stringify(prev)===JSON.stringify(next)?prev:next);
            const unread = incoming.filter(m=>m.sender?._id!==userId && !m.readBy?.includes(userId)).map(m=>m._id).filter(id=>/^[a-f0-9]{24}$/i.test(id)).slice(-100);
            if (unread.length) void fetch(`${API}/chat/conversations/${current}/read`, {
              method:"POST", headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
              body:JSON.stringify({messageIds:unread})
            }).then((response) => {
              if (response.ok) clearNativeNotifications(current,unread);
            }).catch(()=>{})
          }
        }
        if (!lastListSync || Date.now()-lastListSync >= 7000) {
          lastListSync=Date.now();
        const convRes = await fetch(`${API}/chat/conversations`, {
          headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
        });
        if (convRes.ok && !cancelled) {
          const data: Conversation[] = await convRes.json();
          setConversations(filteredConversations(data).sort((a,b)=>new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime()));
        }
        }
      } catch {} finally { busy = false; if (again && !cancelled) { again=false; void sync(); } }
    };
    const timer=setInterval(()=>{if(activeIdRef.current || Date.now()-lastListSync>=7000)void sync();},2000);
    const onVisible=()=>{ if(document.visibilityState==="visible") void sync(); };
    document.addEventListener("visibilitychange",onVisible);
    window.addEventListener("online",onVisible);
    window.addEventListener("rm-chat-push",onVisible);
    return()=>{cancelled=true;clearInterval(timer);document.removeEventListener("visibilitychange",onVisible);window.removeEventListener("online",onVisible);window.removeEventListener("rm-chat-push",onVisible)};
  }, [token,userId]);

  useEffect(() => {
    if (!token || convsLoading) return;
    const convId = params?.get("conversationId");
    const bId    = params?.get("businessId");
    if (convId) {
      const exists = conversations.find((c) => c._id === convId);
      if (exists) { openConversation(convId); } else {
        (async () => { await loadConversations(); openConversation(convId); })();
      }
      return;
    }
    if (bId) {
      (async () => {
        try {
          const res = await fetch(`${API}/chat/start`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ participantId: bId }),
          });
          const data = await res.json();
          if (data._id) { await loadConversations(); openConversation(data._id); }
        } catch { /* silent */ }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, token, convsLoading]);

  const openConversation = async (id: string) => {
    if (sendingRef.current) return;
    if (activeIdRef.current && activeIdRef.current !== id) {
      setText("");setImgFile(null);setImgPreview(null);setReplyingTo(null);setEditingMessage(null);setSendError("");
    }
    activeIdRef.current = id;
    setActiveId(id);
    setMobileView("chat");
    setTyping(false);
    setMessages([]);
    setConvBlocked(null);
    setMsgsLoading(true);
    setConversations((prev) =>
      prev.map((c) => (c._id === id ? { ...c, unreadCount: 0 } : c))
    );
    try {
      const res = await fetch(`${API}/chat/conversations/${id}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (activeIdRef.current !== id) return;
      if (!res.ok) {
        if (res.status === 404) { setMessages([]); return; }
        throw new Error();
      }
      const data = await res.json();

      if (activeIdRef.current !== id) return;
      const msgs: Message[] = Array.isArray(data) ? data : (data.messages ?? []);
      setMessages(visibleMessages(id,msgs,data.clearedAt));

      if (!Array.isArray(data) && data.isBlocked) {
        setConvBlocked({ isBlocked: true, blockedBy: data.blockedBy });
        setConversations(prev => prev.map(c =>
          c._id === id ? { ...c, isBlocked: true, blockedBy: data.blockedBy } : c
        ));
      }

      if (document.visibilityState !== "visible" || activeIdRef.current !== id) return;
      const readResponse = await fetch(`${API}/chat/conversations/${id}/read`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type":"application/json" },
        body:JSON.stringify({messageIds:msgs.map(m=>m._id).filter(id=>/^[a-f0-9]{24}$/i.test(id)).slice(-100)})
      });
      if (readResponse.ok) clearNativeNotifications(id,msgs.map(m=>m._id));

      socketRef.current?.emit("join_conv", { conversationId: id });
    } catch { /* silent */ }
    finally { if (activeIdRef.current === id) setMsgsLoading(false); }
  };

  // ── FIX 4: scroll con setTimeout para esperar render del DOM ──
  useEffect(() => {
    if (displayedMessages.length === 0) return;
    scrollToBottom(displayedMessages.length <= 2 ? "instant" : "smooth");
  }, [messages, optimisticMessage, scrollToBottom]);

  useEffect(() => {
    if (typing) scrollToBottom("smooth");
  }, [typing, scrollToBottom]);

  // ── FIX 3: handleSend agrega el mensaje desde la respuesta del backend ──
  const handleSend = async () => {
    if ((!text.trim() && !imgFile) || !activeId || sendingRef.current || !token) return;
    sendingRef.current = true;
    setSending(true);
    setSendError("");

    // Guardar valores antes de limpiar
    const sentText = text.trim();
    const sentFile = imgFile;
    const sentPreview = imgPreview;
    let draftHidden = false;
    const replyMessage = replyingTo;
    const messageBeingEdited = editingMessage;

    // Conservar el borrador y el adjunto hasta confirmar la escritura en el servidor.
    const clearDraft = () => {
      setText("");setImgFile(null);setImgPreview(null);setReplyingTo(null);setEditingMessage(null);
      pendingNonce.current = null;
      const ta = document.querySelector<HTMLTextAreaElement>(".input-ta");
      if (ta) { ta.style.height = "auto"; ta.style.overflowY = "hidden"; }
    };

    socketRef.current?.emit("stop_typing", { conversationId: activeId });

    try {
      if (messageBeingEdited) {
        const res = await fetch(`${API}/chat/messages/${messageBeingEdited._id}`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ text: sentText }),
        });
        if (!res.ok) throw new Error((await res.json().catch(()=>({}))).error || "No se pudo editar el mensaje.");
        const updated: Message = await res.json();
        setMessages((prev) => prev.map((message) => message._id === updated._id ? updated : message));
        socketRef.current?.emit("sync_conversation", { conversationId: activeId, reason: "message_edited" });
        clearDraft();
        return;
      }
      const fd = new FormData();
      fd.append("conversationId", activeId);
      const prior = pendingNonce.current;
      if (!prior || prior.conv!==activeId || prior.text!==sentText || prior.file!==sentFile || prior.reply!==replyMessage?._id) {
        pendingNonce.current = {id:crypto.randomUUID(),conv:activeId,text:sentText,file:sentFile,reply:replyMessage?._id};
      }
      const nonce = pendingNonce.current!.id;
      fd.append("clientNonce", nonce);
      const digest = await crypto.subtle?.digest("SHA-256",new TextEncoder().encode(JSON.stringify(["web",String(userId),activeId,nonce]))).catch(()=>null);
      const optimisticId = digest ? Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("").slice(0,24) : "pending-"+nonce;
      setOptimisticMessage({_id:optimisticId,conversation:activeId,sender:{_id:userId,name:(user as any)?.name||"Vos"},text:sentText,image:imgPreview||undefined,createdAt:new Date().toISOString(),readBy:[userId],deliveredBy:[userId],...(replyMessage?{replySnapshot:{messageId:replyMessage._id,text:replyMessage.text,image:replyMessage.image,senderName:replyMessage.sender.name}}:{})});
      if (sentText) fd.append("text", sentText);
      if (sentFile) fd.append("image", sentFile);
      if (replyMessage) fd.append("replyTo", replyMessage._id);
      setText("");setImgFile(null);setImgPreview(null);setReplyingTo(null);
      draftHidden = true;

      const post = () => fetch(`${API}/chat/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
        ...(typeof AbortSignal.timeout === "function" ? {signal:AbortSignal.timeout(20000)} : {}),
      });
      // Same nonce on retry: an ambiguous transport failure cannot create duplicates.
      let res: Response;
      try { res = await post(); } catch { res = await post(); }
      if (res.status >= 500) res = await post();
      if (!res.ok) throw new Error((await res.json().catch(()=>({}))).error || "No se pudo enviar el mensaje.");

      // ── Parsear respuesta del backend y agregar si el socket no lo hizo aún ──
      const newMsg: Message = await res.json();
      if (newMsg?._id) {
        clearDraft();
        if(!afterClear(cutoffsRef.current,activeId,newMsg.createdAt))return;
        if (activeIdRef.current === activeId) setMessages((prev) =>
          prev.some((m) => m._id === newMsg._id) ? prev : [...prev, newMsg]
        );
        // Actualizar último mensaje en sidebar
        setConversations((prev) =>
          [...prev.map((c) =>
            c._id === activeId ? {
              ...c,
              lastMessage: { text: newMsg.text, image: newMsg.image, createdAt: newMsg.createdAt },
              updatedAt: newMsg.createdAt,
            } : c
          )].sort((a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          )
        );
        socketRef.current?.emit("sync_conversation", { conversationId: activeId, reason: "message_created" });
      } else throw new Error("No se recibió confirmación del servidor.");
    } catch (err) {
      if (draftHidden) { setText(sentText);setImgFile(sentFile);setImgPreview(sentPreview);setReplyingTo(replyMessage); }
      setSendError(err instanceof Error && err.name !== "TimeoutError" && err.name !== "TypeError"
        ? err.message + " Volvé a intentar." : "No se confirmó el envío. Revisá tu conexión y volvé a intentar.");
    } finally {
      setOptimisticMessage(null);
      sendingRef.current = false;
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleTyping = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    if (!activeId) return;
    socketRef.current?.emit("typing", { conversationId: activeId });
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socketRef.current?.emit("stop_typing", { conversationId: activeId });
    }, 1500);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { await Swal.fire({ icon:"warning", title:"Imagen demasiado grande", text:"La imagen no puede superar 5 MB.", confirmButtonColor:"#f97316" }); return; }
    setImgFile(f);
    const reader = new FileReader();
    reader.onload = (ev) => setImgPreview(ev.target?.result as string);
    reader.readAsDataURL(f);
    e.target.value = "";
  };

  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = conversations.find((conversation) => conversation._id === id);
    if (target) setDeleteChatTarget(target);
  };

  const reactToMessage = async (messageId: string, emoji: string) => {
    try {
      const res = await fetch(`${API}/chat/messages/${messageId}/reactions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setMessages(prev => prev.map(message => message._id === messageId ? { ...message, reactions: data.reactions } : message));
      setSelectedMessageId(null);
      socketRef.current?.emit("sync_conversation", { conversationId: activeId, reason: "message_reaction" });
    } catch { /* la sincronización periódica recuperará el estado */ }
  };

  const confirmDeleteConversation = async () => {
    if (!deleteChatTarget || deletingChat) return;
    const id = deleteChatTarget._id;
    setDeletingChat(true);
    try {
      const res = await fetch(`${API}/chat/conversations/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const problem = await res.json().catch(() => ({}));
        throw new Error(problem.error || "No se pudo enviar el mensaje");
      }
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (activeId === id) { setActiveId(null); setMessages([]); setMobileView("list"); }
      setDeleteChatTarget(null);
    } catch { await Swal.fire({ icon:"error", title:"No se pudo borrar el chat", text:"Intentá nuevamente.", confirmButtonColor:"#f97316" }); }
    finally { setDeletingChat(false); }
  };

  const deleteMessage = (msgId: string) => {
    const target = messages.find((message) => message._id === msgId);
    if (target) {
      setSelectedMessageId(null);
      setDeleteMessageTarget(target);
    }
  };

  const confirmDeleteMessage = async () => {
    if (!deleteMessageTarget || deletingMessage) return;
    const msgId = deleteMessageTarget._id;
    setDeletingMessage(true);
    try {
      const res = await fetch(`${API}/chat/messages/${msgId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      setMessages((prev) => prev.filter((m) => m._id !== msgId));
      setSelectedMessageId(null);
      setDeleteMessageTarget(null);
      socketRef.current?.emit("sync_conversation", { conversationId: activeId, reason: "message_deleted" });
    } catch { /* se conserva el mensaje si el servidor rechaza la operación */ }
    finally { setDeletingMessage(false); }
  };

  const runConversationAction = async (
    path: string,
    options: RequestInit,
    after: (data: any) => void,
    reason: string,
  ) => {
    if (!activeId || chatActionBusy || clearBusyRef.current) return;
    setChatMenuOpen(false);
    setChatActionBusy(true);
    try {
      const res = await fetch(`${API}/chat/conversations/${activeId}${path}`, {
        ...options,
        headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}) },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo realizar la acción");
      after(data);
      socketRef.current?.emit("sync_conversation", { conversationId: activeId, reason });
      setChatMenuOpen(false);
    } catch (error) {
      await Swal.fire({ icon:"error", title:"No se pudo realizar la acción", text:error instanceof Error ? error.message : "Intentá nuevamente.", confirmButtonColor:"#f97316" });
    } finally { setChatActionBusy(false); }
  };

  const clearActiveConversation=()=>{
    if(!activeId||chatActionBusy||clearBusyRef.current||sendingRef.current)return;
    setChatMenuOpen(false);
    setClearChatError("");
    setClearChatTarget({id:activeId,name:activeConv?.officialContact?.name||activeConv?.other?.name||"este contacto"});
  };
  const confirmClearConversation=async()=>{
    const target=clearChatTarget;
    if(!target||clearBusyRef.current||!token)return;
    clearBusyRef.current=true;
    setClearingChat(true);
    setClearChatError("");
    try{
      const response=await fetch(`${API}/chat/conversations/${target.id}/messages`,{
        method:"DELETE",headers:{Authorization:`Bearer ${token}`},
        ...(typeof AbortSignal.timeout==="function"?{signal:AbortSignal.timeout(20000)}:{}),
      });
      const data=await response.json().catch(()=>({}));
      if(localStorage.getItem("marketplace_token")!==token)return;
      if(!response.ok||!data.ok||!Number.isFinite(Date.parse(data.clearedAt)))throw new Error(data.error||"No se confirmó el vaciado. Volvé a intentar.");
      rememberClearCutoff(cutoffsRef.current,target.id,data.clearedAt);
      setConversations(prev=>prev.map(c=>c._id===target.id?withoutClearedPreview(cutoffsRef.current,c):c));
      if(activeIdRef.current===target.id){
        setMessages(prev=>visibleMessages(target.id,prev));
        setSelectedMessageId(null);
        setLightbox(null);
        setReplyingTo(null);
        if(editingMessage){setEditingMessage(null);setText("");}
      }
      setClearChatTarget(null);
      // Private operation: refresh only this account; no room-wide clear event.
      window.dispatchEvent(new Event("rm-chat-push"));
    }catch(error){
      if(localStorage.getItem("marketplace_token")!==token)return;
      setClearChatError(error instanceof Error && !["TimeoutError","TypeError"].includes(error.name)?error.message:"No se confirmó el vaciado. Revisá la conexión y volvé a intentar.");
    }finally{clearBusyRef.current=false;setClearingChat(false);}
  };

  const toggleBlockActiveUser = async () => {
    setChatMenuOpen(false);
    const isMine = !!activeConv?.blockedUsers?.includes(userId);
    const result = await Swal.fire({ icon:"question", title:`¿${isMine ? "Desbloquear" : "Bloquear"} usuario?`, text:activeConv?.other?.name || "Este usuario", showCancelButton:true, confirmButtonText:isMine?"Desbloquear":"Bloquear", cancelButtonText:"Cancelar", confirmButtonColor:"#f97316", cancelButtonColor:"#123a5a" });
    if (!result.isConfirmed) return;
    void runConversationAction("/block", { method: "PATCH" }, (data) => {
      setConversations(prev => prev.map(c => c._id === activeId
        ? { ...c, blockedUsers: data.blocked ? [...new Set([...(c.blockedUsers || []), userId])] : (c.blockedUsers || []).filter(id => id !== userId) }
        : c));
    }, "user_block_changed");
  };

  const setTemporary = (ttlHours: number | null) => {
    void runConversationAction("/temporary", {
      method: "PATCH",
      body: JSON.stringify({ enabled: ttlHours !== null, ttlHours: ttlHours || 24 }),
    }, (data) => {
      setConversations(prev => prev.map(c => c._id === activeId ? { ...c, temporaryMode: data.temporaryMode } : c));
    }, "temporary_mode_changed");
  };

  const startReply = (message: Message) => {
    setReplyingTo(message);
    setEditingMessage(null);
    setSelectedMessageId(null);
    document.querySelector<HTMLTextAreaElement>(".input-ta")?.focus();
  };

  const startEdit = (message: Message) => {
    if (!message.text) return;
    setEditingMessage(message);
    setReplyingTo(null);
    setText(message.text);
    setSelectedMessageId(null);
    document.querySelector<HTMLTextAreaElement>(".input-ta")?.focus();
  };

  const filtered    = conversations.filter((c) =>
    c.other?.name?.toLowerCase().includes(search.toLowerCase())
  );
  const totalUnread = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  const blockedByMe = !!activeConv?.blockedUsers?.includes(userId);
  const userBlocked = !!activeConv?.blockedUsers?.length;
  const sendingBlocked = !!convBlocked?.isBlocked || userBlocked;

  if (!user)
    return (
      <MainLayout>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", gap: 16 }}>
          <MessageCircle size={52} strokeWidth={1.2} style={{ color: "#d1d5db" }} />
          <p style={{ fontWeight: 600, fontSize: "1.1rem", color: "#374151" }}>
            Necesitás iniciar sesión para ver tus chats
          </p>
          <button onClick={() => router.push("/login")} style={{
            background: "linear-gradient(135deg,#f97316,#ea580c)", color: "#fff",
            border: "none", borderRadius: 12, padding: "11px 28px",
            fontWeight: 700, fontSize: "0.95rem", cursor: "pointer",
          }}>
            Iniciar sesión
          </button>
        </div>
      </MainLayout>
    );

  return (
    <MainLayout>
      <style>{`
        @keyframes bannerSlideIn {
          from { opacity: 0; transform: translateY(-20px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes glowPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(249,115,22,0.0); }
          50%       { box-shadow: 0 0 0 6px rgba(249,115,22,0.22), 0 0 22px rgba(249,115,22,0.18); }
        }
        .ci + .ci {
          border-top: 1.5px solid transparent;
          background-clip: padding-box;
          position: relative;
        }
        .ci + .ci::before {
          content: '';
          position: absolute;
          top: 0; left: 14px; right: 14px;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(249,115,22,0.28) 20%, rgba(249,115,22,0.28) 80%, transparent);
          pointer-events: none;
        }
      `}</style>

      {/* ── Lightbox ── */}
      {clearChatTarget && createPortal(
        <div className="chat-confirm-overlay rm-clear-chat-overlay" role="dialog" aria-modal="true" aria-labelledby="clear-chat-title" onClick={()=>{if(!clearingChat)setClearChatTarget(null)}}>
          <div className="chat-confirm-modal rm-message-delete" onClick={event=>event.stopPropagation()}>
            <div className="chat-confirm-brand"><img src="/assets/navbarbolsa.png" alt=""/><span>Rosario <strong>Market</strong></span></div>
            <div className="chat-confirm-icon"><Eraser size={25}/></div>
            <h3 id="clear-chat-title">¿Vaciar el chat?</h3>
            <p>Se quitarán los mensajes del chat con <strong>{clearChatTarget.name}</strong> solo para vos. La otra persona los conservará y los mensajes nuevos seguirán llegando.</p>
            {clearChatError&&<p className="rm-clear-chat-error" role="alert">{clearChatError}</p>}
            <div className="chat-confirm-actions">
              <button ref={clearCancelRef} type="button" className="chat-confirm-cancel" onClick={()=>setClearChatTarget(null)} disabled={clearingChat}>Cancelar</button>
              <button type="button" className="chat-confirm-delete rm-orange-delete" onClick={()=>void confirmClearConversation()} disabled={clearingChat}>{clearingChat?<><Loader2 size={16} className="chat-confirm-spinner"/> Vaciando…</>:<><Eraser size={16}/> Vaciar para mí</>}</button>
            </div>
          </div>
        </div>,document.body)}
      
      {deleteChatTarget && (
        <div className="chat-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-chat-title" onClick={() => !deletingChat && setDeleteChatTarget(null)}>
          <div className="chat-confirm-modal" onClick={(event) => event.stopPropagation()}>
            <div className="chat-confirm-icon"><Trash2 size={25} /></div>
            <h3 id="delete-chat-title">¿Borrar este chat?</h3>
            <p>
              La conversación con <strong>{deleteChatTarget.other?.name || "este usuario"}</strong> desaparecerá de tu lista. La otra persona conservará sus mensajes.
            </p>
            <div className="chat-confirm-actions">
              <button className="chat-confirm-cancel" onClick={() => setDeleteChatTarget(null)} disabled={deletingChat}>Cancelar</button>
              <button className="chat-confirm-delete" onClick={confirmDeleteConversation} disabled={deletingChat}>
                {deletingChat ? <><Loader2 size={16} className="chat-confirm-spinner" /> Borrando…</> : <><Trash2 size={16} /> Borrar chat</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteMessageTarget && (
        <div className="chat-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-message-title" onClick={() => !deletingMessage && setDeleteMessageTarget(null)}>
          <div className="chat-confirm-modal rm-message-delete" onClick={(event) => event.stopPropagation()}>
            <div className="chat-confirm-brand">
              <img src="/assets/navbarbolsa.png" alt="Rosario Market" />
              <span>Rosario <strong>Market</strong></span>
            </div>
            <div className="chat-confirm-icon"><Trash2 size={25} /></div>
            <h3 id="delete-message-title">¿Eliminar este mensaje?</h3>
            <p>Se borrará para las dos personas y no podrá recuperarse.</p>
            <div className="chat-confirm-preview">
              {deleteMessageTarget.image && <span>📷 Imagen</span>}
              {deleteMessageTarget.text && <span>“{deleteMessageTarget.text.slice(0, 90)}{deleteMessageTarget.text.length > 90 ? "…" : ""}”</span>}
            </div>
            <div className="chat-confirm-actions">
              <button className="chat-confirm-cancel" onClick={() => setDeleteMessageTarget(null)} disabled={deletingMessage}>Conservar</button>
              <button className="chat-confirm-delete rm-orange-delete" onClick={confirmDeleteMessage} disabled={deletingMessage}>
                {deletingMessage ? <><Loader2 size={16} className="chat-confirm-spinner" /> Eliminando…</> : <><Trash2 size={16} /> Eliminar para todos</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="imagen" onClick={(e) => e.stopPropagation()} />
          <button onClick={() => setLightbox(null)} style={{
            position: "absolute", top: 20, right: 20,
            background: "rgba(255,255,255,.12)", backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,255,255,.2)", color: "#fff",
            borderRadius: 12, padding: "9px 18px", cursor: "pointer",
            fontWeight: 700, fontSize: "0.85rem", display: "flex", alignItems: "center", gap: 6,
          }}>
            <X size={15} /> Cerrar
          </button>
        </div>
      )}

      {/* ── Banner modal ── */}
      {bannerOpen && (
        <BannerModal
          announcements={activeAnns}
          seenAnnouncements={seenAnnouncements}
          onSeenAnnouncement={handleSeenAnnouncement}
          onClose={() => setBannerOpen(false)}
        />
      )}

      {/* ── Report modal ── */}
      {reportTarget && (
        <ReportModal
          targetType="user"
          targetId={reportTarget._id}
          targetName={reportTarget.name}
          token={token || ""}
          onRequireAuth={async () => router.push("/login")}
          isOpenExternal={true}
          onCloseExternal={() => setReportTarget(null)}
        />
      )}

      <div className={`chat-root${mobileView === "chat" ? " mobile-thread" : ""}`} ref={chatRootRef}>
        {/* ══ SIDEBAR ══ */}
        <div className={`cs${mobileView === "chat" ? " hide" : ""}`}>
          <div className="cs-header">
            <h2 className="cs-title">
              <Link href="/" className="brand-link">
                <img className="brand-rm-logo" src="/assets/navbarbolsa.png" alt="Rosario Market" />
                <span className="brand-rm-name">Rosario <strong>Market</strong></span>
              </Link>
              <MessageCircle size={20} className="chat-icon" />
              {totalUnread > 0 && (
                <span className="unread-badge">{totalUnread > 99 ? "99+" : totalUnread}</span>
              )}
            </h2>

            <BannerTrigger
              hasUnseen={hasUnseenAnn}
              glowActive={glowActive}
              onClick={openBanner}
            />

            <ChatPushControl />
            <div className="cs-search">
              <Search size={14} style={{ color: "#bbb", flexShrink: 0 }} />
              <input
                placeholder="Buscar conversación..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button onClick={() => setSearch("")} style={{ background: "none", border: "none", cursor: "pointer", color: "#bbb", lineHeight: 0, padding: 0 }}>
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="cs-list">
            {convsLoading ? (
              <ConvSkeleton />
            ) : filtered.length === 0 ? (
              <div style={{ textAlign: "center", padding: "3rem 1rem", color: "#bbb" }}>
                <MessageCircle size={40} strokeWidth={1} style={{ marginBottom: 12 }} />
                <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "#888" }}>
                  {search ? "Sin resultados" : "No tenés conversaciones aún"}
                </p>
                {!search && (
                  <p style={{ fontSize: "0.8rem", color: "#bbb", marginTop: 4 }}>
                    Contactá un negocio para comenzar
                  </p>
                )}
              </div>
            ) : (
              filtered.map((conv, idx) => {
                const isActive = activeId === conv._id;
                const lastText =
                  conv.lastMessage?.image && !conv.lastMessage?.text
                    ? "Imagen"
                    : conv.lastMessage?.text || "";
                return (
                  <div
                    key={conv._id}
                    className={`ci${isActive ? " active" : ""}`}
                    onClick={() => openConversation(conv._id)}
                    style={{ borderTop: idx === 0 ? "none" : "1px solid rgba(249,115,22,0.13)" }}
                  >
                    {isActive && (
                      <div style={{
                        position: "absolute", left: 0, top: "15%", bottom: "15%",
                        width: 3, borderRadius: "0 3px 3px 0",
                        background: "linear-gradient(180deg,#f97316,#ea580c)",
                      }} />
                    )}
                    <MarketImage
                      src={conv.officialContact ? OFFICIAL_LOGO : avatarUrl(conv.other)}
                      alt={conv.other?.name || "Usuario"}
                      className="ci-avatar"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(conv.other?.name || "?")}&background=f97316&color=fff&size=96`;
                      }}
                    />
                    <div className="ci-info">
                      <div className="ci-name">{conv.officialContact?.name||conv.other?.name || "Usuario"} <OfficialBadge businessId={conv.officialContact?.id}/>{conv.identityContact&&(conv.identityContact.kind==="business"?<OfficialBadge businessId={conv.identityContact.id}/>:<ProfessionalIdentityBadge id={conv.identityContact.id}/>)}</div>
                      <div className={`ci-last${conv.unreadCount > 0 ? " unread" : ""}`}>
                        {lastText || (
                          <span style={{ color: "#ccc", fontStyle: "italic", fontSize: "0.75rem" }}>
                            Sin mensajes
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="ci-meta">
                      <span className="ci-time">
                        {conv.lastMessage ? timeAgo(conv.lastMessage.createdAt) : ""}
                      </span>
                      {conv.unreadCount > 0 && (
                        <span className="unread-badge">
                          {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <button className="ci-del" onClick={(e) => deleteConversation(conv._id, e)} title="Borrar conversación">
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ══ CHAT AREA ══ */}
        <div className={`ca${mobileView === "chat" ? " active" : ""}`}>
          {!effectiveConv ? (
            <div className="ca-empty">
              <div className="ca-empty-icon">
                <MessageCircle size={36} style={{ color: "#f97316" }} strokeWidth={1.5} />
              </div>
              <h3>Seleccioná una conversación</h3>
              <p>O contactá un negocio desde su página<br />para comenzar a chatear</p>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className={`ca-header${chatMenuOpen?" chat-menu-active":""}`}>
                <button
                  className="icon-btn btn-back-mobile btn-attach"
                  style={{ width: 36, height: 36 }}
                  onClick={() => { if(sendingRef.current)return; activeIdRef.current=null; setMobileView("list"); setActiveId(null); }}
                >
                  <ArrowLeft size={18} />
                </button>

                <div style={{ position: "relative", flexShrink: 0 }}>
                  <MarketImage
                    src={effectiveConv!.officialContact ? OFFICIAL_LOGO : avatarUrl(effectiveConv!.other)}
                    alt={effectiveConv!.other?.name}
                    style={{
                      width: 46, height: 46, borderRadius: "50%", objectFit: "cover",
                      border: "2px solid #ffe5cc", boxShadow: "0 2px 8px rgba(0,0,0,.1)", display: "block",
                    }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(effectiveConv!.other?.name || "?")}&background=f97316&color=fff&size=96`;
                    }}
                  />
                  <span style={{
                    position: "absolute", bottom: 1, right: 1,
                    width: 12, height: 12, borderRadius: "50%",
                    background: typing ? "#f97316" : online ? "#22c55e" : "#9ca3af",
                    border: "2px solid #fff", transition: "background .4s",
                    animation: typing ? "blink 1s ease-in-out infinite" : "none",
                  }} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="ca-header-name">{effectiveConv!.officialContact?.name||effectiveConv!.other?.name}</div>{effectiveConv!.officialContact&&<div style={{display:"flex",alignItems:"center",gap:5,flexWrap:"wrap"}}><OfficialBadge businessId={effectiveConv!.officialContact.id}/><OfficialBusinessLink compact businessId={effectiveConv!.officialContact.id}/></div>}{effectiveConv!.identityContact&&<div style={{display:"flex",alignItems:"center",gap:5,flexWrap:"wrap"}}>{effectiveConv!.identityContact.kind==="business"?<OfficialBadge businessId={effectiveConv!.identityContact.id}/>:<ProfessionalIdentityBadge id={effectiveConv!.identityContact.id}/>}<Link style={{fontSize:12,color:"#245571",fontWeight:700}} href={(effectiveConv!.identityContact.kind==="business"?"/negocio/":"/servicios/")+effectiveConv!.identityContact.id}>{effectiveConv!.identityContact.name}</Link></div>}
                  <div className="ca-header-sub">
                    {typing ? (
                      <>
                        <span style={{ color: "#f97316", fontWeight: 700, fontSize: "0.71rem" }}>escribiendo</span>
                        <span className="typing-header-dots">
                          <span className="typing-header-dot" />
                          <span className="typing-header-dot" />
                          <span className="typing-header-dot" />
                        </span>
                      </>
                    ) : (
                      <>
                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: online ? "#22c55e" : "#9ca3af", display: "inline-block", boxShadow: online ? "0 0 0 2px rgba(34,197,94,.25)" : "none" }} />
                        <span>{statusText}</span>
                      </>
                    )}
                  </div>
                </div>

                {!isAdmin && effectiveConv?.other?._id && (
                  <button
                    onClick={() => setReportTarget(effectiveConv!.other)}
                    title={`Reportar a ${effectiveConv!.other?.name}`}
                    style={{
                      background: "rgba(239,68,68,0.07)",
                      border: "1.5px solid rgba(239,68,68,0.18)",
                      borderRadius: 10,
                      padding: "7px 12px",
                      cursor: "pointer",
                      color: "#ef4444",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      fontFamily: "'Plus Jakarta Sans',sans-serif",
                      transition: "all .18s",
                      flexShrink: 0,
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.background = "#fef2f2";
                      (e.currentTarget as HTMLButtonElement).style.borderColor = "#ef4444";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.background = "rgba(239,68,68,0.07)";
                      (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(239,68,68,0.18)";
                    }}
                  >
                    <Flag size={13} />
                    <span style={{ display: "none" }} className="report-label-desktop">Reportar</span>
                  </button>
                )}
                <div className="chat-header-menu-wrap" ref={menuWrapRef}>
                  <button className="chat-header-menu-trigger" onClick={() => setChatMenuOpen(v => !v)} aria-label="Opciones del chat" aria-expanded={chatMenuOpen} aria-controls={chatMenuOpen?"chat-options-panel":undefined}>
                    <MoreVertical size={19} />
                  </button>
                  {chatMenuOpen && (
                    <div id="chat-options-panel" className="chat-header-menu">
                      <button onClick={clearActiveConversation} disabled={chatActionBusy||clearingChat||sending}><Eraser size={15} /> Vaciar para mí</button>
                      <div className="chat-menu-section">
                        <span><Clock3 size={13} /> Modo Momento RM</span>
                        {[1, 24, 168].map(hours => (
                          <button key={hours} className={activeConv?.temporaryMode?.enabled && activeConv.temporaryMode.ttlHours === hours ? "active" : ""} disabled={chatActionBusy} onClick={() => setTemporary(hours)}>
                            {hours === 1 ? "1 hora" : hours === 24 ? "24 horas" : "7 días"}
                          </button>
                        ))}
                        {activeConv?.temporaryMode?.enabled && <button disabled={chatActionBusy} onClick={() => setTemporary(null)}>Desactivar</button>}
                      </div>
                      <button className={blockedByMe ? "unblock" : "danger"} onClick={toggleBlockActiveUser} disabled={chatActionBusy||clearingChat}>
                        <Ban size={15} /> {blockedByMe ? "Desbloquear usuario" : "Bloquear usuario"}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <ChatPushControl thread />
              {/* Messages area */}
              <div className="ca-messages" ref={msgsAreaRef}>
                {convBlocked?.isBlocked && (
                  <div style={{
                    margin: "16px 16px 8px",
                    background: "rgba(239,68,68,0.08)",
                    border: "1.5px solid rgba(239,68,68,0.25)",
                    borderRadius: 12,
                    padding: "12px 16px",
                    display: "flex", alignItems: "flex-start", gap: 10,
                  }}>
                    <ShieldCheck size={16} style={{ color: "#ef4444", flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "0.82rem", color: "#f87171", marginBottom: 3 }}>
                        Conversación bloqueada por reporte
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "rgba(248,113,113,0.7)", lineHeight: 1.5 }}>
                        {convBlocked.blockedBy === userId
                          ? "Reportaste a este usuario. El equipo está revisando el caso."
                          : "Esta conversación fue bloqueada por un reporte. El equipo está revisando el caso."}
                        {" "}Los mensajes anteriores siguen visibles.
                      </div>
                    </div>
                  </div>
                )}
                {activeConv?.temporaryMode?.enabled && (
                  <div className="temporary-chat-notice"><Clock3 size={15} /> Modo Momento RM: lo nuevo desaparece en {activeConv.temporaryMode.ttlHours === 1 ? "1 hora" : activeConv.temporaryMode.ttlHours === 24 ? "24 horas" : "7 días"}.</div>
                )}
                {userBlocked && !convBlocked?.isBlocked && (
                  <div className="blocked-chat-notice"><Ban size={15} /> {blockedByMe ? "Bloqueaste a este usuario." : "Este usuario bloqueó la conversación."}</div>
                )}

                {msgsLoading ? (
                  <div style={{ display: "flex", justifyContent: "center", padding: "3rem", color: "#bbb", flexDirection: "column", alignItems: "center", gap: 10 }}>
                    <Loader2 size={28} style={{ animation: "spin 0.8s linear infinite" }} />
                    <span style={{ fontSize: "0.85rem" }}>Cargando mensajes...</span>
                  </div>
                ) : displayedMessages.length === 0 ? (
                  <div style={{ textAlign: "center", color: "#bbb", fontSize: "0.85rem", padding: "3rem 1rem", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                    <SmilePlus size={36} strokeWidth={1} />
                    <span>No hay mensajes aún.<br />¡Mandá el primero!</span>
                  </div>
                ) : (
                  (() => {
                    let lastDateLabel = "";
                    return displayedMessages.map((msg) => {
                      const pending = optimisticMessage?._id === msg._id && !messages.some(m=>m._id===msg._id);
                      const mine      = msg.sender._id === userId;
                      const dateLabel = dateSep(msg.createdAt);
                      const showDate  = dateLabel !== lastDateLabel;
                      lastDateLabel   = dateLabel;
                      const allRead   = msg.readBy.some(id => id !== userId);
                      const delivered = allRead || (msg.deliveredBy || []).some(id => id !== userId);
                      const imgOnly   = !!msg.image && !msg.text;
                      const canReport =
                        !mine &&
                        !isAdmin &&
                        effectiveConv?.other?._id === msg.sender._id;

                      return (
                        <div key={msg._id}>
                          {showDate && (
                            <div className="date-sep"><span>{dateLabel}</span></div>
                          )}
                          <div className={`brow ${mine ? "mine" : "theirs"}`}>
                            {!mine && (
                              <MarketImage
                                src={avatarUrl(effectiveConv?.other)}
                                alt=""
                                className="b-avatar"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    `https://ui-avatars.com/api/?name=${encodeURIComponent(effectiveConv?.other?.name || "?")}&background=f97316&color=fff&size=56`;
                                }}
                              />
                            )}
                            <div className="b-wrap">
                              {mine && !pending && (
                                <button
                                  className="b-del-btn right"
                                  onClick={() => deleteMessage(msg._id)}
                                  title="Borrar"
                                >
                                  <Trash2 size={10} />
                                </button>
                              )}
                              {canReport && (
                                <button
                                  className="b-report-btn"
                                  onClick={() => setReportTarget(effectiveConv!.other)}
                                  title={`Reportar a ${effectiveConv!.other?.name}`}
                                >
                                  <Flag size={11} />
                                </button>
                              )}
                              {!pending && <button
                                className="message-actions-trigger"
                                onClick={() => setSelectedMessageId((current) => current === msg._id ? null : msg._id)}
                                aria-label="Acciones del mensaje"
                              >
                                <MoreVertical size={15} />
                              </button>}
                              {!pending && selectedMessageId === msg._id && (
                                <div className={`message-actions-menu ${mine ? "mine" : "theirs"}`}>
                                  <div className="reaction-picker" aria-label="Reaccionar">
                                    {["👍","❤️","😂","😮","😢","🙏","✅"].map(emoji=><button type="button" key={emoji} onClick={()=>void reactToMessage(msg._id,emoji)} aria-label={`Reaccionar ${emoji}`}>{emoji}</button>)}
                                  </div>
                                  <button onClick={() => startReply(msg)}><Reply size={14} /> Responder</button>
                                  {mine && msg.text && <button onClick={() => startEdit(msg)}><Pencil size={14} /> Editar</button>}
                                  {mine && <button className="danger" onClick={() => deleteMessage(msg._id)}><Trash2 size={14} /> Eliminar</button>}
                                </div>
                              )}
                              <div className={`bubble ${mine ? "mine" : "theirs"}`}>
                                {msg.replySnapshot?.messageId && (
                                  <div className="quoted-message">
                                    <strong>{msg.replySnapshot.senderName || "Mensaje"}</strong>
                                    <span>{msg.replySnapshot.text || (msg.replySnapshot.image ? "📷 Imagen" : "Mensaje")}</span>
                                  </div>
                                )}
                                {msg.image && (
                                  <div className={`b-img-wrap${imgOnly ? " img-only" : ""}`}>
                                    <img
                                      src={msg.image}
                                      alt="imagen"
                                      className="b-img"
                                      onClick={() => setLightbox(msg.image!)}
                                      onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.style.display = "none";
                                      }}
                                    />
                                  </div>
                                )}
                                {msg.text && (
                                  <span style={{ display: "block", whiteSpace: "pre-wrap", wordBreak: "break-word", overflowWrap: "anywhere" }}>
                                    {linkifyChatText(msg.text)}
                                  </span>
                                )}
                                <div className={`b-meta${mine && allRead ? " read-ticks" : ""}`}>
                                  {msg.editedAt && <span className="edited-label">editado</span>}
                                  <span>{timeFull(msg.createdAt)}</span>
                                  {mine && (
                                    pending ? <Clock3 size={12} aria-label="Enviando" /> : delivered
                                      ? <CheckCheck size={12} aria-label={allRead ? "Leído" : "Entregado"} style={allRead ? { color: "#60a5fa" } : undefined} />
                                      : <Check size={12} aria-label="Enviado" />
                                  )}
                                </div>
                              </div>
                              {!!msg.reactions?.length && <div className="message-reactions">{Object.entries(msg.reactions.reduce<Record<string,number>>((acc,r)=>{acc[r.emoji]=(acc[r.emoji]||0)+1;return acc},{})).map(([emoji,count])=><button key={emoji} onClick={()=>void reactToMessage(msg._id,emoji)}>{emoji}{count>1&&<span>{count}</span>}</button>)}</div>}
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()
                )}

                {typing && (
                  <div className="brow theirs" style={{ alignItems: "flex-end", gap: 8 }}>
                    <MarketImage
                      src={avatarUrl(effectiveConv?.other)}
                      alt=""
                      className="b-avatar"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(effectiveConv?.other?.name || "?")}&background=f97316&color=fff&size=56`;
                      }}
                    />
                    <div className="typing-bubble">
                      <div className="t-dot" />
                      <div className="t-dot" />
                      <div className="t-dot" />
                    </div>
                  </div>
                )}

                <div ref={msgsEndRef} style={{ height: 1 }} />
              </div>

              {/* Image preview */}
              {(replyingTo || editingMessage) && (
                <div className="composer-context">
                  <div>
                    <strong>{editingMessage ? "Editando mensaje" : `Respondiendo a ${replyingTo?.sender?.name || "mensaje"}`}</strong>
                    <span>{editingMessage?.text || replyingTo?.text || (replyingTo?.image ? "📷 Imagen" : "")}</span>
                  </div>
                  <button onClick={() => { setReplyingTo(null); setEditingMessage(null); if (editingMessage) setText(""); }} aria-label="Cancelar"><X size={17} /></button>
                </div>
              )}
              {imgPreview && (
                <div className="img-preview-bar">
                  <img src={imgPreview} alt="preview" />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: "0.82rem", color: "#f97316" }}>Imagen lista</div>
                    <div style={{ fontSize: "0.75rem", color: "#888" }}>
                      {imgFile?.name} · {((imgFile?.size || 0) / 1024).toFixed(0)} KB
                    </div>
                  </div>
                  <button onClick={() => { setImgFile(null); setImgPreview(null); }}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#ef4444", lineHeight: 0 }}>
                    <X size={18} />
                  </button>
                </div>
              )}

              {/* Input — hidden when conversation is blocked */}
              {sendingBlocked ? (
                <div style={{
                  padding: "16px 20px",
                  background: "linear-gradient(135deg, #1a0a0a, #2d0f0f)",
                  borderTop: "1.5px solid rgba(239,68,68,0.25)",
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <ShieldCheck size={18} style={{ color: "#ef4444" }} />
                    <span style={{ color: "#f87171", fontWeight: 700, fontSize: "0.88rem" }}>
                      Conversación bloqueada
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: "0.78rem", color: "rgba(248,113,113,0.7)", textAlign: "center", lineHeight: 1.5 }}>
                    {userBlocked
                      ? (blockedByMe ? "Bloqueaste a este usuario. Podés desbloquearlo desde el menú del chat." : "Este usuario bloqueó la conversación. No se pueden enviar mensajes.")
                      : convBlocked?.blockedBy === userId
                      ? "Reportaste a este usuario. El equipo está revisando el caso. Mientras tanto, no podés enviar mensajes."
                      : "Un reporte está siendo revisado por el equipo. No podés enviar mensajes por ahora."}
                  </p>
                </div>
              ) : (
                <div style={{flexShrink:0}}>
                  {sendError && <div role="alert" style={{padding:"9px 14px",background:"#fff3e6",color:"#853807",borderTop:"1px solid #f97316",fontSize:13,fontWeight:600}}>{sendError}</div>}
                <div className="ca-input">
                  <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFileChange} />
                  {!editingMessage && <button className="icon-btn btn-attach" disabled={sending} onClick={() => fileRef.current?.click()} title="Adjuntar imagen">
                    <ImageIcon size={18} />
                  </button>}
                  <textarea
                    className="input-ta"
                    disabled={sending}
                    placeholder="Escribí un mensaje…"
                    value={text}
                    onChange={handleTyping}
                    onKeyDown={handleKeyDown}
                    onFocus={() => window.setTimeout(() => scrollToBottom("instant"), 120)}
                    rows={1}
                    onInput={(e) => {
                      const t = e.target as HTMLTextAreaElement;
                      t.style.height = "auto";
                      const maxHeight = 112;
                      t.style.height = Math.min(t.scrollHeight, maxHeight) + "px";
                      t.style.overflowY = t.scrollHeight > maxHeight ? "auto" : "hidden";
                    }}
                  />
                  <button
                    className="icon-btn btn-send"
                    onClick={handleSend}
                    disabled={(!text.trim() && !imgFile) || sending}
                    title="Enviar"
                  >
                    {sending
                      ? <Loader2 size={17} style={{ animation: "spin 0.8s linear infinite" }} />
                      : <Send size={17} />
                    }
                  </button>
                </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </MainLayout>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100dvh" }}>
        <Loader2 size={32} style={{ color: "#f97316" }} />
      </div>
    }>
      <ChatPageInner />
    </Suspense>
  );
}
