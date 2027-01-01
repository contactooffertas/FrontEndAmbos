import {directVideoMime,MAX_UPLOAD_BYTES} from "./uploadFormat";
const cancelled=()=>new DOMException("Preparación cancelada por vos.","AbortError");
function check(signal:AbortSignal){if(signal.aborted)throw cancelled();}
function waitVisible(signal:AbortSignal){
  check(signal);
  if(!document.hidden)return Promise.resolve();
  return new Promise<void>((resolve,reject)=>{
    const clean=()=>{document.removeEventListener("visibilitychange",visible);signal.removeEventListener("abort",abort)};
    const visible=()=>{if(!document.hidden){clean();resolve()}};
    const abort=()=>{clean();reject(cancelled())};
    document.addEventListener("visibilitychange",visible);signal.addEventListener("abort",abort,{once:true});
    visible();if(signal.aborted)abort();
  });
}
async function compatible(file:File,signal:AbortSignal){
  const head=new Uint8Array(await file.slice(0,16).arrayBuffer());
  check(signal);
  const mime=directVideoMime(head,file.type,file.name,file.size);
  return mime?new File([file],mime==="video/mp4"?"clip.mp4":"clip.webm",{type:mime}):null;
}
// A file is only sent when the owner presses Publicar. A compatible small file
// goes directly to the server, which pads/trims and normalizes it. Larger or
// incompatible files are reduced locally to remain within the upload limit.
export async function prepare(file:File,progress:(n:number)=>void,signal:AbortSignal){
  if(!file.type.startsWith("video/")&&!/\.(mp4|webm|mov|m4v)$/i.test(file.name))throw Error("Elegí un video MP4, MOV o WebM.");
  check(signal);
  const direct=file.size<=MAX_UPLOAD_BYTES?await compatible(file,signal):null;
  if(direct){progress(100);return direct;}
  if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error("Este archivo necesita compresión. Elegí un MP4 o WebM de hasta 17,5 MB o usá un navegador actualizado.");
  const types=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/webm;codecs=vp8,opus","video/mp4","video/webm"].filter(x=>MediaRecorder.isTypeSupported(x));
  if(!types.length)throw Error("Este dispositivo no admite la compresión de video. Probá un MP4 de hasta 17,5 MB.");
  if(document.hidden)await waitVisible(signal);
  const src=URL.createObjectURL(file),v=document.createElement("video");
  v.playsInline=true;v.preload="auto";
  const canvas=document.createElement("canvas");canvas.width=540;canvas.height=960;
  const ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx){URL.revokeObjectURL(src);throw Error("No se pudo preparar la imagen del video.");}
  let sound:AudioContext|undefined,stream:MediaStream|undefined,rec:MediaRecorder|undefined;
  let timer=0,deadline=0;
  try{
    sound=new AudioContext();
    const ready=sound.resume();ready.catch(()=>{});
    const input=sound.createMediaElementSource(v),output=sound.createMediaStreamDestination();input.connect(output);
    await new Promise<void>((ok,bad)=>{
      const clean=()=>{clearTimeout(deadline);signal.removeEventListener("abort",abort);v.onloadeddata=null;v.onerror=null};
      const abort=()=>{clean();bad(cancelled())};
      deadline=window.setTimeout(()=>{clean();bad(Error("No se pudo abrir el video a tiempo. Podés volver a prepararlo."))},20000);
      signal.addEventListener("abort",abort,{once:true});
      v.onloadeddata=()=>{clean();ok()};
      v.onerror=()=>{clean();bad(Error("No se pudo leer el archivo. Probá con MP4 H.264."))};
      v.src=src;v.load();if(signal.aborted)abort();
    });
    await waitVisible(signal);
    await new Promise<void>((ok,bad)=>{
      const clean=()=>{clearTimeout(deadline);signal.removeEventListener("abort",abort)};
      const abort=()=>{clean();bad(cancelled())};
      deadline=window.setTimeout(()=>{clean();bad(Error("El dispositivo bloqueó el audio. Tocá Preparar de nuevo o elegí un MP4 de hasta 17,5 MB."))},5000);
      signal.addEventListener("abort",abort,{once:true});ready.then(()=>{clean();ok()},()=>{clean();bad(Error("No se pudo habilitar el audio."))});
      if(signal.aborted)abort();
    });
    const w=v.videoWidth,h=v.videoHeight;
    if(!w||!h||!Number.isFinite(v.duration)||v.duration<=0)throw Error("No se pudo leer la duración o la imagen del video.");
    const duration=Math.min(89.8,v.duration),fit=Math.min(540/w,960/h),fill=Math.max(540/w,960/h)*1.12;
    const draw=()=>{
      if(fit<fill/1.14){ctx.filter="blur(22px)";ctx.drawImage(v,(540-w*fill)/2,(960-h*fill)/2,w*fill,h*fill);ctx.filter="none";ctx.fillStyle="rgba(10,29,49,.6)";ctx.fillRect(0,0,540,960);}
      else{ctx.fillStyle="#142e46";ctx.fillRect(0,0,540,960)}
      ctx.drawImage(v,(540-w*fit)/2,(960-h*fit)/2,w*fit,h*fit);
    };
    draw();stream=canvas.captureStream(24);for(const track of output.stream.getAudioTracks())stream.addTrack(track);
    for(const mimeType of types){
      try{rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:1050000,audioBitsPerSecond:80000});break}catch{rec=undefined}
    }
    if(!rec)throw Error("No se pudo iniciar la compresión. Probá un MP4 más liviano.");
    const recorder=rec,parts:Blob[]=[];
    return await new Promise<File>((ok,bad)=>{
      let settled=false,started=false,pausedForVisibility=false,finishing=false,starting=false;
      let lastTime=0,lastProgress=performance.now();
      const cleanup=()=>{clearInterval(timer);document.removeEventListener("visibilitychange",visibility);signal.removeEventListener("abort",abort)};
      const fail=(error:Error)=>{if(settled)return;settled=true;cleanup();if(recorder.state!=="inactive")try{recorder.stop()}catch{};bad(error)};
      const abort=()=>fail(cancelled());
      const stop=()=>{if(finishing||settled)return;finishing=true;if(recorder.state!=="inactive")try{recorder.stop()}catch{fail(Error("No se pudo finalizar la compresión."))}else fail(Error("No se pudo iniciar la compresión."))};
      const play=async()=>{
        if(settled||finishing||document.hidden||starting)return;
        starting=true;
        try{
          await v.play();
          if(settled||finishing||document.hidden){v.pause();return}
          if(!started){recorder.start(500);started=true;}else if(recorder.state==="paused")recorder.resume();
          pausedForVisibility=false;lastProgress=performance.now();
        }catch{if(!document.hidden)fail(Error("El dispositivo no pudo reproducir el archivo para comprimirlo. Tocá Preparar de nuevo o elegí un MP4 más liviano."))}finally{starting=false}
      };
      const visibility=()=>{
        if(settled||finishing)return;
        if(document.hidden){pausedForVisibility=true;v.pause();if(recorder.state==="recording")recorder.pause();}
        else if(pausedForVisibility||!started)void play();
      };
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
      recorder.onerror=()=>fail(Error("No se pudo comprimir el video. Probá un MP4 H.264 más liviano."));
      v.onerror=()=>fail(Error("No se pudo leer el video durante la compresión."));
      v.onended=stop;
      recorder.onstop=()=>{
        if(settled)return;settled=true;cleanup();
        const type=recorder.mimeType.split(";")[0],result=new File(parts,type==="video/mp4"?"clip.mp4":"clip.webm",{type});
        if(!result.size||result.size>MAX_UPLOAD_BYTES)bad(Error("El video quedó demasiado pesado. Probá con un archivo de menor resolución."));
        else{progress(100);ok(result)}
      };
      document.addEventListener("visibilitychange",visibility);signal.addEventListener("abort",abort,{once:true});
      if(signal.aborted){abort();return}
      timer=window.setInterval(()=>{
        if(settled||finishing||document.hidden||pausedForVisibility||!started)return;
        try{draw()}catch{fail(Error("No se pudo preparar un cuadro del video."));return}
        if(v.currentTime>lastTime){lastTime=v.currentTime;lastProgress=performance.now()}
        else if(performance.now()-lastProgress>20000){fail(Error("El video dejó de avanzar. Podés volver a prepararlo."));return}
        progress(Math.min(99,Math.round(v.currentTime/duration*100)));
        if(v.currentTime>=duration)stop();
      },42);
      visibility();
    });
  }finally{
    clearInterval(timer);clearTimeout(deadline);
    if(rec&&rec.state!=="inactive")try{rec.stop()}catch{}
    v.pause();v.removeAttribute("src");v.load();
    stream?.getTracks().forEach(t=>t.stop());void sound?.close().catch(()=>{});URL.revokeObjectURL(src);
  }
}
