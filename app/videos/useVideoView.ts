import {useEffect,type RefObject} from "react";
import {call} from "./api";

let fallback="";
function guestId(){
  const key="rm-video-visit";
  try{
    const saved=sessionStorage.getItem(key);
    if(saved&&/^[a-f0-9]{32}$/.test(saved))return saved;
  }catch{}
  fallback ||= Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,"0")).join("");
  try{sessionStorage.setItem(key,fallback)}catch{}
  return fallback;
}

export function useVideoView(ref:RefObject<HTMLVideoElement|null>,id:string,enabled:boolean){
  useEffect(()=>{
    const video=ref.current;
    if(!enabled||!video)return;
    let seconds=0,last=video.currentTime,clock=performance.now(),sent=false;
    function reset(){
      last=video!.currentTime;clock=performance.now();
    }
    function sample(){
      if(!video||sent)return;
      const rect=video.getBoundingClientRect();
      const visible=Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0);
      const advance=video.currentTime-last;
      const elapsed=(performance.now()-clock)/1000;
      reset();
      if(document.hidden||video.seeking||video.paused||video.readyState<2||
        !rect.height||visible<rect.height/2||advance<=0||!Number.isFinite(video.duration)||video.duration<=0)return;
      seconds+=Math.min(advance,elapsed*1.2,0.75);
      if(seconds<Math.min(3,video.duration*0.9))return;
      sent=true;
      void call("/"+id+"/view","POST",{guest:guestId()}).catch(()=>{});
    }
    video.addEventListener("timeupdate",sample);
    video.addEventListener("seeking",reset);
    video.addEventListener("playing",reset);
    document.addEventListener("visibilitychange",reset);
    return ()=>{
      video.removeEventListener("timeupdate",sample);
      video.removeEventListener("seeking",reset);
      video.removeEventListener("playing",reset);
      document.removeEventListener("visibilitychange",reset);
    };
  },[enabled,id,ref]);
}
