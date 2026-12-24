import styles from "./OrderTicket.module.css";

type Ticket = {
  _id: string;
  businessName?: string | null;
  items?: { name: string; price: number; quantity: number }[] | null;
  total?: number | null;
};

const pesos = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" });

export default function OrderTicket({ order, sale }: { order: Ticket; sale?: boolean }) {
  const items = order.items ?? [];
  const amount = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return (
    <section className={styles.ticket} aria-label={sale ? "Detalle de venta" : "Detalle de compra"}>
      <header className={styles.head}>
        <strong>Rosario <span>Market</span></strong>
        <small>{sale ? "Venta" : "Compra"} · #{order._id.slice(-8).toUpperCase()}</small>
      </header>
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
    </section>
  );
}
