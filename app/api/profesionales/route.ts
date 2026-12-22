// Respaldo solo para consultas públicas. Nunca reenvía credenciales.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  if (id !== null && !/^[a-f0-9]{24}$/i.test(id)) return new Response(null,{status:400});
  const target = new URL("https://new-backend-lovat.vercel.app/api/services" + (id ? "/" + id : ""));
  if (!id) for (const key of ["q","trade","zone","area","gender","minRating"]) {
    target.searchParams.set(key,params.get(key)||"");
  }
  try {
    const result = await fetch(target,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(7500)});
    return Response.json(await result.json(),{status:result.status,headers:{"Cache-Control":"no-store"}});
  } catch {
    return new Response(null,{status:502});
  }
}
