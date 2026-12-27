// Procesamiento local. El archivo original nunca se envía.
export async function prepare(file:File,progress:(n:number)=>void,signal:AbortSignal){
  if(!file.type.startsWith("video/")&&!/\.(mp4|webm|mov|m4v)$/i.test(file.name))throw Error("Elegí un video.");
  if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error("Para preparar el video usá Chrome actualizado.");
  const mime=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/webm;codecs=vp8,opus","video/mp4","video/webm"].find(x=>MediaRecorder.isTypeSupported(x));
  if(!mime)throw Error("El dispositivo no puede convertir este video.");
  const src=URL.createObjectURL(file),v=document.createElement("video");
  v.playsInline=true;v.preload="auto";
  const canvas=document.createElement("canvas");canvas.width=540;canvas.height=960;
  const ctx=canvas.getContext("2d",{alpha:false})!;
  let sound:AudioContext|undefined, stream:MediaStream|undefined,rec:MediaRecorder|undefined;
  let timer=0,deadline=0;
  try{
    sound=new AudioContext();
    const ready=sound.resume();
    const input=sound.createMediaElementSource(v),output=sound.createMediaStreamDestination();
    input.connect(output);
    await new Promise<void>((ok,bad)=>{
      deadline=window.setTimeout(()=>bad(Error("El video tardó demasiado en abrir.")),15000);
      v.onloadeddata=()=>ok();v.onerror=()=>bad(Error("No se pudo abrir. Probá un archivo MP4."));
      v.src=src;v.load();
    });
    clearTimeout(deadline);
    if(signal.aborted)throw Error("Cancelado");
    await Promise.race([ready,new Promise<never>((_,reject)=>{deadline=window.setTimeout(()=>reject(Error("Volvé a elegir el archivo para habilitar el audio.")),5000)})]);clearTimeout(deadline);
    const w=v.videoWidth,h=v.videoHeight;
    if(!w||!h)throw Error("El archivo no tiene imagen.");
    const duration=Math.min(89.8,v.duration||90);
    const fit=Math.min(540/w,960/h),fill=Math.max(540/w,960/h)*1.12;
    const draw=()=>{
      if(fit<fill/1.14){
        ctx.filter="blur(22px)";
        ctx.drawImage(v,(540-w*fill)/2,(960-h*fill)/2,w*fill,h*fill);
        ctx.filter="none";ctx.fillStyle="rgba(10,29,49,.6)";ctx.fillRect(0,0,540,960);
      }else{ctx.fillStyle="#142e46";ctx.fillRect(0,0,540,960)}
      ctx.drawImage(v,(540-w*fit)/2,(960-h*fit)/2,w*fit,h*fit);
    };
    draw();stream=canvas.captureStream(24);
    for(const track of output.stream.getAudioTracks())stream.addTrack(track);
    for(const type of [mime,"video/webm;codecs=vp8,opus","video/webm","video/mp4"]){
      try{rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:1050000,audioBitsPerSecond:80000});rec.start(500);break}catch{rec=undefined}
    }
    if(!rec)throw Error("Este dispositivo no puede convertir el archivo. Probá con MP4 H.264.");
    const recorder=rec;
    const parts:Blob[]=[];
    return await new Promise<File>((ok,bad)=>{
      const stop=()=>{if(recorder.state!=="inactive")recorder.stop()};
      const abort=()=>{bad(Error("Preparación cancelada. Intentá de nuevo sin salir de la pantalla."));stop()};
      const visibility=()=>{if(document.hidden)abort()};
      document.addEventListener("visibilitychange",visibility);
      signal.addEventListener("abort",abort,{once:true});
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
      recorder.onerror=abort;v.onerror=abort;v.onended=stop;
      recorder.onstop=()=>{
        document.removeEventListener("visibilitychange",visibility);
        signal.removeEventListener("abort",abort);
        const type=recorder.mimeType.split(";")[0];
        const result=new File(parts,type==="video/mp4"?"clip.mp4":"clip.webm",{type});
        if(!result.size||result.size>17500000)bad(Error("No se pudo ajustar el tamaño. Probá un video más corto."));
        else ok(result);
      };
      
      deadline=window.setTimeout(stop,89900);
      v.play().catch(abort);
      timer=window.setInterval(()=>{
        draw();progress(Math.min(99,Math.round(v.currentTime/duration*100)));
        if(v.currentTime>=duration)stop();
      },42);
    });
  }finally{
    clearInterval(timer);clearTimeout(deadline);
    if(rec?.state==="recording")rec.stop();
    v.pause();v.removeAttribute("src");v.load();
    stream?.getTracks().forEach(t=>t.stop());void sound?.close();URL.revokeObjectURL(src);
  }
}

