import { Store } from "lucide-react";
import styles from "./StoreAction.module.css";

// Inside the existing link or button so keyboard navigation and click tracking stay intact.
export default function StoreAction(){
  return <span className={styles.action}><Store size={18} aria-hidden="true"/>Entrar a la tienda</span>;
}
