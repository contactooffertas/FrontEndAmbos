import { imageContentRect } from "../../lib/imageFraming";

export async function storeCard(name:string,logo?:string){
  const picture=async(src:string)=>{
    const img=new Image();
    img.crossOrigin="anonymous";
    img.referrerPolicy="no-referrer";
    img.src=src;
    await img.decode();
    return img;
  };
  const fallback="/assets/navbarbolsa.png";
  const img=await picture(logo||fallback).catch(()=>picture(fallback));
  const canvas=document.createElement("canvas");
  canvas.width=960;canvas.height=800;
  const ctx=canvas.getContext("2d");
  if(!ctx)throw Error("Sin soporte de imagen");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,960,800);
  ctx.fillStyle="#152e46";ctx.fillRect(0,0,960,16);
  ctx.fillStyle="#fa7317";ctx.fillRect(0,0,280,16);
  const rect=imageContentRect(img)||{x:0,y:0,width:img.naturalWidth,height:img.naturalHeight};
  const scale=446/Math.max(rect.width,rect.height);
  const w=rect.width*scale,h=rect.height*scale;
  ctx.drawImage(img,rect.x,rect.y,rect.width,rect.height,(960-w)/2,270-h/2,w,h);
  ctx.textAlign="center";ctx.fillStyle="#152e46";
  ctx.font="bold 56px sans-serif";ctx.fillText(name,480,587,880);
  ctx.fillStyle="#152e46";ctx.fillRect(0,642,960,158);
  ctx.font="bold 44px Georgia,serif";ctx.fillStyle="#fff";ctx.fillText("Rosario",391,716);
  ctx.fillStyle="#ff832c";ctx.fillText("Market",562,716);
  ctx.font="27px sans-serif";ctx.fillStyle="#fff";ctx.fillText("www.rosariomarket.com.ar",480,762);
  const jpeg=canvas.toDataURL("image/jpeg",0.87).split(",")[1];
  const bytes=Uint8Array.from(atob(jpeg),c=>c.charCodeAt(0));
  return {jpeg,file:new File([bytes],"rosario-market.jpg",{type:"image/jpeg"})};
}
