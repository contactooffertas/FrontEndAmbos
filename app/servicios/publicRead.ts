export async function publicRead(query: URLSearchParams, parent: AbortSignal) {
  const id=query.get("id");
  if (id!==null && !/^[a-f0-9]{24}$/i.test(id)) throw Error("not-found");
  const direct="https://new-backend-lovat.vercel.app/api/services"+(id?"/"+id:"?"+query);
  for(const url of [direct,"/api/profesionales?"+query]){
    if(parent.aborted) throw Error("cancelled");
    const controller=new AbortController();
    const stop=()=>controller.abort();
    parent.addEventListener("abort",stop,{once:true});
    const timer=setTimeout(stop,url===direct?6500:9500);
    try {
      const response=await fetch(url,{cache:"no-store",signal:controller.signal});
      if(id && response.status===404) throw Error("not-found");
      if(!response.ok) continue;
      const result=await response.json();
      if(id ? result?.profile?._id===id : Array.isArray(result?.profiles)) return result;
    } catch (error) {
      if(error instanceof Error && error.message==="not-found") throw error;
    } finally {
      clearTimeout(timer);
      parent.removeEventListener("abort",stop);
    }
  }
  throw Error("unavailable");
}
