export async function removeHistory(api: string, token: string | null | undefined, id: string, side: "buyer" | "seller") {
  const Swal = (await import("sweetalert2")).default;
  const kind = side === "buyer" ? "compra" : "venta";
  const answer = await Swal.fire({
    title: "¿Quitar esta " + kind + "?",
    text: "El pedido #" + id.slice(-8).toUpperCase() + " dejará de aparecer en tu historial. La otra parte conservará su copia. Esto no cancela el pedido ni modifica el pago.",
    showCancelButton: true, cancelButtonText: "Cancelar", confirmButtonText: "Quitar de mi historial",
    confirmButtonColor: "#b84209", focusCancel: true, showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        if (!token) throw new Error();
        const res = await fetch(api + "/orders/" + encodeURIComponent(id) + "?side=" + side, {
          method: "DELETE", headers: { Authorization: "Bearer " + token }
        });
        if (res.ok) return true;
        Swal.showValidationMessage(res.status === 409
          ? "Esperá a que se resuelva el pedido, el pago o el reintegro pendiente."
          : "No se pudo quitar el pedido. Revisá tu sesión y volvé a intentar.");
      } catch {
        Swal.showValidationMessage("Revisá tu conexión y tu sesión antes de volver a intentar.");
      }
      return false;
    }
  });
  return answer.isConfirmed && answer.value === true;
}
