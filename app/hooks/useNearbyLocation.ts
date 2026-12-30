"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {getLocationPreference,locationAutoDecision,LOCATION_PREFERENCE_EVENT,setLocationPreference} from "../lib/locationPreference";

type Status="idle"|"loading"|"ok"|"denied"|"error";
type State={status:Status;lat:number|null;lng:number|null};
export function useNearbyLocation(nativeLegacyOptIn=false) {
  const [state,setState]=useState<State>({status:"loading",lat:null,lng:null});
  const requestRef=useRef<()=>void>(()=>{});
  const legacyRef=useRef(nativeLegacyOptIn);
  legacyRef.current=nativeLegacyOptIn;
  const reconcileRef=useRef<()=>void>(()=>{});
  useEffect(()=>{
    let mounted=true, watchId:number|null=null, permission:PermissionStatus|undefined, pending=false;
    let epoch=0,manualAttempt=false;
    const native=/RosarioMarketAndroid\//i.test(navigator.userAgent);
    const geo=navigator.geolocation;
    const visible=()=>document.visibilityState!=="hidden";
    const stop=()=>{epoch++;if(watchId!==null)geo?.clearWatch(watchId);watchId=null;};
    const clear=(status:Status)=>{manualAttempt=false;stop();if(mounted)setState({status,lat:null,lng:null});};
    const start=()=>{
      if(!mounted||!visible()||watchId!==null)return;
      if(!geo){clear("error");return;}
      const run=++epoch;
      setState(s=>s.status==="ok"?s:{status:"loading",lat:null,lng:null});
      try{
        watchId=geo.watchPosition(pos=>{
          if(!mounted||epoch!==run)return;
          manualAttempt=false;setLocationPreference("granted");
          setState({status:"ok",lat:pos.coords.latitude,lng:pos.coords.longitude});
        },err=>{
          if(!mounted||epoch!==run)return;
          if(err.code===1){setLocationPreference("denied");clear("denied");}
          else clear("error");
        },{enableHighAccuracy:true,maximumAge:10000,timeout:15000});
      }catch{clear("error");}
    };
    const onPermissionChange=()=>{
      if(permission?.state==="denied"&&getLocationPreference()!=="off")setLocationPreference("denied");
      void reconcile();
    };
    const reconcile=async()=>{
      if(!mounted||pending||!visible())return;
      if(!geo){clear("error");return;}
      pending=true;
      try{
        if(!permission){
          try {
            const result=await navigator.permissions?.query({name:"geolocation"});
            if(!mounted)return;
            permission=result;
            permission?.addEventListener?.("change",onPermissionChange);
          }catch{}
        }
        if(!mounted||!visible())return;
        const decision=locationAutoDecision(permission?.state??"unknown",getLocationPreference(),native,legacyRef.current);
        if(decision==="start")start();
        else if(manualAttempt&&watchId!==null&&permission?.state!=="denied")return;
        else if(decision==="denied"){if(permission?.state==="denied")setLocationPreference("denied");clear("denied");}
        else clear("idle");
      }finally{pending=false;}
    };
    const onVisible=()=>{
      if(!visible()){manualAttempt=false;stop();}
      else void reconcile();
    };
    requestRef.current=()=>{
      if(!mounted)return;
      // The click is always allowed to make a fresh OS/browser request.
      // Do not store consent until the browser actually returns a position.
      stop();manualAttempt=true;start();
    };
    reconcileRef.current=()=>void reconcile();
    void reconcile();
    window.addEventListener("focus",onVisible);
    window.addEventListener("pageshow",onVisible);
    window.addEventListener("online",onVisible);
    const onPreference=()=>{if(getLocationPreference()==="off")clear("idle");else onVisible();};
    window.addEventListener(LOCATION_PREFERENCE_EVENT,onPreference);
    document.addEventListener("visibilitychange",onVisible);
    const retry=window.setInterval(()=>{if(watchId===null)void reconcile();},20000);
    return()=>{
      mounted=false;stop();permission?.removeEventListener?.("change",onPermissionChange);
      window.removeEventListener("focus",onVisible);window.removeEventListener("pageshow",onVisible);
      window.removeEventListener("online",onVisible);window.removeEventListener(LOCATION_PREFERENCE_EVENT,onPreference);
      document.removeEventListener("visibilitychange",onVisible);window.clearInterval(retry);
    };
  },[]);
  useEffect(()=>{if(nativeLegacyOptIn)reconcileRef.current();},[nativeLegacyOptIn]);
  const request=useCallback(()=>requestRef.current(),[]);
  return {...state,request};
}
