// Same limits as the authenticated server upload. Do not transcode compatible
// small files in a WebView: the server already creates the normalized MP4.
export const PART_BYTES=3500000;
export const MAX_UPLOAD_BYTES=5*PART_BYTES;
export function directVideoMime(head:Uint8Array,type:string,name:string,size:number):"video/mp4"|"video/webm"|null{
  if(size<=0||size>MAX_UPLOAD_BYTES)return null;
  const mp4=head.length>=12&&head[4]===102&&head[5]===116&&head[6]===121&&head[7]===112;
  const webm=head.length>=4&&head[0]===0x1a&&head[1]===0x45&&head[2]===0xdf&&head[3]===0xa3;
  const declared=type.toLowerCase().split(";")[0];
  if(mp4&&(declared==="video/mp4"||declared==="video/quicktime"||/\.(mp4|mov|m4v)$/i.test(name)))return "video/mp4";
  if(webm&&(declared==="video/webm"||/\.webm$/i.test(name)))return "video/webm";
  return null;
}

export function shouldRetryUpload(e:unknown):boolean{
  if(e instanceof TypeError)return true;
  const status=(e as {status?:number}|null)?.status;
  return typeof status==="number"&&(status===408||status===429||status>=500);
}
