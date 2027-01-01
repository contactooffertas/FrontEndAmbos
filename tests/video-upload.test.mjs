import {stripTypeScriptTypes} from "node:module";
import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {directVideoMime,MAX_UPLOAD_BYTES,PART_BYTES,shouldRetryUpload} from "../app/videos/uploadFormat.ts";
const mp4=Uint8Array.from([0,0,0,16,102,116,121,112,105,115,111,109,0,0,0,0]);
const webm=Uint8Array.from([26,69,223,163,0,0,0,0]);
test("valid small MP4, MOV, WebM, and upload limits",()=>{
  assert.equal(directVideoMime(mp4,"video/mp4","a.mp4",MAX_UPLOAD_BYTES),"video/mp4");
  assert.equal(directVideoMime(mp4,"","a.MOV",1024),"video/mp4");
  assert.equal(directVideoMime(webm,"video/webm","a.webm",1024),"video/webm");
  assert.equal(directVideoMime(mp4,"video/mp4","a.mp4",MAX_UPLOAD_BYTES+1),null);
  assert.equal(directVideoMime(new Uint8Array(16),"video/mp4","a.mp4",1024),null);
  assert.equal(MAX_UPLOAD_BYTES,5*PART_BYTES);
});
test("only transient network and server failures are retried",()=>{
  assert.equal(shouldRetryUpload(new TypeError("Failed to fetch")),true);
  for(const status of [408,429,500,502,503,504])assert.equal(shouldRetryUpload({status}),true);
  for(const status of [400,401,403,409,413,422])assert.equal(shouldRetryUpload({status}),false);
});
test("compatible video preserves bytes without touching the browser media APIs",async()=>{
  const path=new URL("../app/videos/prepare.ts",import.meta.url);
  const helper=new URL("../app/videos/uploadFormat.ts",import.meta.url);
  const source=(await readFile(path,"utf8")).replace('"./uploadFormat"',JSON.stringify(helper.href));
  const {prepare}=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(source)).toString("base64"));
  const file=new File([mp4,new Uint8Array(4096)],"video.mp4",{type:"video/mp4"});
  const updates=[];
  const result=await prepare(file,p=>updates.push(p),new AbortController().signal);
  assert.deepEqual(new Uint8Array(await result.arrayBuffer()),new Uint8Array(await file.arrayBuffer()));
  assert.deepEqual(updates,[100]);
  const stop=new AbortController();stop.abort();
  await assert.rejects(prepare(file,()=>{},stop.signal),{name:"AbortError"});
});
