import Swal from "sweetalert2";

export async function marketConfirm(title:string, text:string, action:string, destructive=false) {
  const result = await Swal.fire({
    titleText:title, text, icon:destructive?"warning":"question",
    showCancelButton:true, cancelButtonText:"Cancelar", confirmButtonText:action,
    focusCancel:destructive, focusConfirm:!destructive, reverseButtons:true,
    customClass:{popup:"rmConfirm", confirmButton:destructive?"rmDanger":""}
  });
  return result.isConfirmed;
}
