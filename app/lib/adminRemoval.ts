type AdminRequest = (path: string, options?: RequestInit) => Promise<any>;

/** One explicit confirmation for irreversible administrative actions. No automatic retry. */
export async function confirmAdminRemoval(request: AdminRequest, kind: "users" | "businesses", id: string, name: string): Promise<boolean> {
  const Swal = (await import("sweetalert2")).default;
  const business = kind === "businesses";
  const result = await Swal.fire({
    title: business ? "Eliminar negocio" : "Eliminar cuenta",
    text: business
      ? `Vas a eliminar «${name}» y sus productos. La cuenta del titular sigue activa. Los comprobantes de compras completadas se conservan.`
      : `Vas a eliminar la cuenta de «${name}», su negocio y sus publicaciones. No podrá volver a ingresar con esa cuenta.`,
    icon: "warning",
    input: "text",
    inputLabel: "Escribí ELIMINAR para confirmar",
    inputPlaceholder: "ELIMINAR",
    showCancelButton: true,
    cancelButtonText: "Volver",
    confirmButtonText: "Eliminar definitivamente",
    confirmButtonColor: "#b91c1c",
    focusCancel: true,
    inputValidator: value => value.trim() === "ELIMINAR" ? undefined : "Escribí ELIMINAR para confirmar.",
  });
  if (!result.isConfirmed) return false;
  await request(`/${kind}/${id}`, { method: "DELETE", body: JSON.stringify({confirm: true}) });
  return true;
}
