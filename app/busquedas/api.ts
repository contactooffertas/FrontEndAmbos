export async function wanted<T>(path:string, body?:object):Promise<T> {
  const token=localStorage.getItem("marketplace_token");
  if (!token) throw new Error("Iniciá sesión para continuar.");
  const response=await fetch("https://new-backend-lovat.vercel.app/api/wanted"+path,{
    method:body?"POST":"GET",cache:"no-store",
    headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},
    body:body?JSON.stringify(body):undefined
  });
  const value=await response.json().catch(()=>null);
  if (!response.ok || !value) throw new Error(value?.message || "No pudimos conectar. Volvé a intentar.");
  return value;
}
