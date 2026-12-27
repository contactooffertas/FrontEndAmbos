"use client";
import {jsPDF} from "jspdf";
import {autoTable} from "jspdf-autotable";
import {useState} from "react";
import {Download,Share2} from "lucide-react";
import styles from "./OrderTicket.module.css";

type Ticket = {
  _id: string; date?:string|null; status?:string|null;
  businessName?: string | null;
  items?: { name: string; price: number; quantity: number }[] | null;
  total?: number | null;
};

const pesos = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" });

export default function OrderTicket({ order, sale }: { order: Ticket; sale?: boolean }) {
  const items = order.items ?? [];
  const amount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const [notice,setNotice]=useState("");
  const date=order.date?new Date(order.date).toLocaleDateString("es-AR",{timeZone:"America/Argentina/Buenos_Aires"}):"";
  const state=({pending:"Pendiente",confirmed:"Confirmado",shipped:"Enviado",delivered:"Entregado",returned:"Devuelto",cancelled:"Cancelado"} as Record<string,string>)[order.status||""]||"";
  async function pdf(share:boolean){
    setNotice("");
    try{
      const d=new jsPDF({compress:true}),fileName="Rosario-Market-"+order._id.slice(-8)+".pdf";
      d.setFillColor(18,41,63).rect(0,0,210,34,"F");
      d.setTextColor(255,255,255).setFont("helvetica","bold").setFontSize(21).text("Rosario Market",14,21);
      d.setFontSize(11).text("COMPROBANTE NO FISCAL",196,20,{align:"right"});
      d.setFillColor(246,113,24).rect(0,34,210,1.5,"F");
      d.setTextColor(18,41,63).setFontSize(15).text(d.splitTextToSize(order.businessName||"Detalle del pedido",180).slice(0,2),14,47);
      d.setFontSize(10).text("Pedido "+order._id+"   "+date+"   "+state,14,63);
      const rows=items.map(i=>[i.name||"Producto",String(i.quantity),pesos.format(i.price),pesos.format(i.price*i.quantity)]);
      if(!rows.length)rows.push(["Sin detalle de artículos","","",""]);
      else if(order.total!=null&&Math.abs(order.total-amount)>.009)rows.push(["Ajuste","","",pesos.format(order.total-amount)]);
      autoTable(d,{startY:70,head:[["Producto","Cant.","Unitario","Importe"]],body:rows,foot:[["Total","","",pesos.format(order.total??amount)]],showFoot:"lastPage",headStyles:{fillColor:[22,51,76]},footStyles:{fillColor:[187,71,9]},columnStyles:{2:{halign:"right"},3:{halign:"right"}},margin:{bottom:25},didDrawPage:()=>{d.setTextColor(52,69,87).setFontSize(10).text("Resumen del pedido. No válido como factura ni constancia de pago.",14,283)}});
      const native=(window as unknown as {RosarioMarketAndroid?:{receipt?:(encoded:string,share:boolean)=>void}}).RosarioMarketAndroid;
      if(native?.receipt){
        const encoded=d.output("datauristring").split(",")[1];
        if(encoded.length>2500000)throw Error("PDF demasiado grande");
        native.receipt(encoded,share);
        setNotice(share?"Elegí la aplicación para enviar el PDF.":"Elegí una carpeta y tocá Guardar.");
        return;
      }
      const file=new File([d.output("blob")],fileName,{type:"application/pdf"});
      if(share&&navigator.share&&navigator.canShare?.({files:[file]})){
        try{await navigator.share({files:[file],title:"Comprobante de Rosario Market"});return}
        catch(e){if((e as Error).name==="AbortError")return}
      }
      const url=URL.createObjectURL(file);
      const a=document.createElement("a");
      a.href=url;a.download=fileName;document.body.appendChild(a);a.click();a.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),60000);
      setNotice(share?"Este navegador no permite compartir archivos. Buscá el PDF en Descargas para enviarlo.":"Descarga solicitada. Revisá Descargas.");
    }catch(e){if((e as Error).name!=="AbortError")setNotice("No se pudo generar el archivo. Volvé a intentar.")}
  }
  return (
    <section className={styles.ticket} aria-label={sale ? "Detalle de venta" : "Detalle de compra"}>
      <header className={styles.head}>
        <strong>Rosario <span>Market</span></strong>
        <small>{sale ? "Venta" : "Compra"} · #{order._id.slice(-8).toUpperCase()}</small>
      </header>
      <small>{[date,state].filter(Boolean).join(" · ")}</small>
      {order.businessName && <div className={styles.store}>{order.businessName}</div>}
      <div className={styles.row}><small>Producto y cantidad</small><small>Importe</small></div>
      {items.map((item, i) => (
        <div key={i} className={styles.row}>
          <div><b>{item.name || "Producto"}</b><small>{item.quantity} × {pesos.format(item.price)}</small></div>
          <b>{pesos.format(item.price * item.quantity)}</b>
        </div>
      ))}
      {!items.length && <p>Detalle de artículos no disponible.</p>}
      {order.total != null && Math.abs(order.total - amount) > 0.009 && items.length > 0 &&
        <div className={styles.row}><span>Ajuste del pedido</span><span>{pesos.format(order.total - amount)}</span></div>}
      <div className={styles.total}><strong>Total</strong><strong>{pesos.format(order.total ?? amount)}</strong></div>
      <small>Resumen del pedido · No válido como factura ni constancia de pago.</small>
      <div className={styles.exportBar}>
        <button type="button" onClick={()=>pdf(false)}><Download size={16}/> Descargar PDF</button>
        <button type="button" onClick={()=>pdf(true)}><Share2 size={16}/> Compartir</button>
      </div><small role="status">{notice}</small>
    </section>
  );
}

