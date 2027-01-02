"use client";
import MarketImage from "./MarketImage";
// app/componentes/ProductModal.tsx

import { useEffect, useRef, useState } from "react";
import { X, Upload, ImageIcon, Tag, MapPin } from "lucide-react";
import { type Product } from "../lib/productService";
import { useMarketCategories } from "../hooks/useMarketCategories";
import CategoryIcon from "./cateroryicon";
import { containsForbiddenContent } from "../lib/contentPolicy";
import "../styles/productoModal.css";

type ProductForm = {
  name: string;
  price: string;
  discount: string;
  category: string;
  description: string;
  stock: string;
  deliveryRadius: string; // ✅ ahora es parte del estado controlado
};

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (formData: FormData) => Promise<void>;
  initial?: Product | null;
  loading?: boolean;
  allowedCategorySlugs?: string[];
};

export default function ProductModal({
  open,
  onClose,
  onSubmit,
  initial,
  loading,
  allowedCategorySlugs,
}: Props) {
  const { categories, loading: categoriesLoading } = useMarketCategories();
  const allowedCategories = allowedCategorySlugs === undefined
    ? categories
    : categories.filter((category) => allowedCategorySlugs.includes(category.slug));
  const [form, setForm] = useState<ProductForm>({
    name: "",
    price: "",
    discount: "0",
    category: "",
    description: "",
    stock: "10",
    deliveryRadius: "0", // ✅ default: sin límite
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize only when opening a different product, never on background refreshes.
  const initialized = useRef<string | null>(null);
  const imageReader = useRef<FileReader | null>(null);
  useEffect(() => {
    if (!open) { initialized.current = null; imageReader.current?.abort(); return; }
    const key = initial?._id || "new";
    if (initialized.current === key) return;
    initialized.current = key;
    imageReader.current?.abort();
    if (initial) {
      setForm({
        name: initial.name,
        price: String(initial.price),
        discount: String(initial.discount ?? 0),
        category: initial.category || "",
        description: initial.description || "",
        stock: String(initial.stock),
        deliveryRadius: String(initial.deliveryRadius ?? 0), // ✅ carga el valor real al editar
      });
      setImagePreview(
        initial.image || initial.imageUrl || initial.photo ||
        initial.thumbnail || initial.images?.find(Boolean) || null
      );
    } else {
      setForm({
        name: "",
        price: "",
        discount: "0",
        category: "",
        description: "",
        stock: "10",
        deliveryRadius: "0",
      });
      setImagePreview(null);
    }
    setImageFile(null);
  }, [initial, open]);

  const firstCategory = allowedCategories[0]?.slug;
  useEffect(() => {
    if (open && firstCategory) setForm(previous => previous.category ? previous : {...previous, category: firstCategory});
  }, [open, firstCategory, initial?._id]);
  const validCategory = allowedCategories.some(category => category.slug === form.category);
  useEffect(() => () => imageReader.current?.abort(), []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    imageReader.current?.abort();
    const reader = new FileReader();
    imageReader.current = reader;
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const discountNum = Math.min(100, Math.max(0, Number(form.discount) || 0));
  const priceNum = parseFloat(form.price) || 0;
  const finalPrice =
    priceNum > 0 && discountNum > 0
      ? (priceNum * (1 - discountNum / 100)).toFixed(2)
      : null;

  const radiusNum = Number(form.deliveryRadius);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!initial && !imageFile) {
      const Swal = (await import("sweetalert2")).default;
      await Swal.fire({
        icon: "warning",
        title: "Agregá una imagen",
        text: "Seleccioná la foto que querés mostrar para este producto.",
        confirmButtonColor: "#f97316",
      });
      return;
    }

    if (containsForbiddenContent(form.name, form.description)) {
      const Swal = (await import("sweetalert2")).default;
      await Swal.fire({
        icon: "error",
        title: "Contenido no permitido",
        text: "El nombre o la descripción contienen palabras o expresiones no permitidas.",
        confirmButtonColor: "#f97316",
      });
      return;
    }

    if (!validCategory) {
      const Swal = (await import("sweetalert2")).default;
      await Swal.fire({
        icon: "warning",
        title: "Configurá el rubro del negocio",
        text: "Antes de publicar, elegí al menos un rubro en la configuración de tu negocio.",
        confirmButtonColor: "#f97316",
      });
      return;
    }

    const fd = new FormData();
    fd.append("name", form.name);
    fd.append("price", form.price);
    fd.append("discount", String(discountNum));
    fd.append("category", form.category);
    fd.append("description", form.description);
    fd.append("stock", form.stock);
    fd.append("deliveryRadius", form.deliveryRadius);
    if (imageFile) fd.append("image", imageFile);
    await onSubmit(fd);
  };

  if (!open) return null;

  return (
    <div className="mp-modal-overlay" onClick={() => { if (!loading) onClose(); }}>
      <div className="mp-modal" role="dialog" aria-modal="true" aria-labelledby="mp-dialog-title" onClick={(e) => e.stopPropagation()}>
        <div className="mp-modal-header">
          <h2 id="mp-dialog-title">{initial ? "Editar producto" : "Nuevo producto"}</h2>
          <button type="button" aria-label="Cerrar" disabled={loading} className="mp-modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mp-modal-form">
          <div className="mp-modal-fields">
          {/* Image Upload */}
          <div
            className="mp-image-upload"
            onClick={() => fileInputRef.current?.click()}
          >
            {imagePreview ? (
              <MarketImage framing="contain"
                src={imagePreview}
                alt="preview"
                className="mp-image-preview"
              />
            ) : (
              <div className="mp-image-placeholder">
                <ImageIcon size={32} strokeWidth={1.5} />
                <span>Subir imagen</span>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: "none" }}
              onChange={handleImageChange}
            />
            <div className="mp-image-upload-overlay">
              <Upload size={20} />
              <span>Cambiar imagen</span>
            </div>
          </div>

          {/* Nombre */}
          <div className="mp-field">
            <label className="mp-label">Nombre del producto *</label>
            <input
              type="text"
              placeholder="Ej: Laptop Gamer RTX 4060"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="mp-input"
              required
            />
          </div>

          {/* Precio + Stock */}
          <div className="mp-field-row">
            <div className="mp-field">
              <label className="mp-label">Precio ($) *</label>
              <input
                type="number"
                placeholder="999.99"
                value={form.price}
                onChange={(e) =>
                  setForm((p) => ({ ...p, price: e.target.value }))
                }
                className="mp-input"
                required
                min="0"
                step="0.01"
              />
            </div>
            <div className="mp-field">
              <label className="mp-label">Stock</label>
              <input
                type="number"
                placeholder="10"
                value={form.stock}
                onChange={(e) =>
                  setForm((p) => ({ ...p, stock: e.target.value }))
                }
                className="mp-input"
                min="0"
              />
            </div>
          </div>

          {/* Descuento */}
          <div className="mp-field">
            <label className="mp-label">
              <Tag size={13} style={{ display: "inline", marginRight: 4 }} />
              Descuento (%)
            </label>
            <div className="mp-discount-wrap">
              <input
                type="range"
                min="0"
                max="80"
                step="5"
                value={form.discount}
                onChange={(e) =>
                  setForm((p) => ({ ...p, discount: e.target.value }))
                }
                className="mp-range"
              />
              <div className="mp-discount-info">
                <span className="mp-discount-badge">{discountNum}% OFF</span>
                {finalPrice && priceNum > 0 ? (
                  <span className="mp-discount-final">
                    Precio final: <strong>${finalPrice}</strong>
                    <s className="mp-discount-original">
                      ${priceNum.toFixed(2)}
                    </s>
                  </span>
                ) : (
                  <span className="mp-discount-none">Sin descuento</span>
                )}
              </div>
            </div>
          </div>

          {/* ✅ Radio de cobertura — ahora controlado con value= */}
          <div className="mp-field">
            <label className="mp-label">
              <MapPin size={13} style={{ display: "inline", marginRight: 4 }} />
              Radio de visibilidad
            </label>
            <select
              value={form.deliveryRadius}
              onChange={(e) =>
                setForm((p) => ({ ...p, deliveryRadius: e.target.value }))
              }
              className="mp-input mp-select"
            >
              <option value="0">🌍 Sin límite — Venta nacional</option>
              <option value="5"> 5 km — Muy local (kiosco, comida)</option>
              <option value="10"> 10 km — Local / barrio</option>
              <option value="20"> 20 km — Ciudad y alrededores</option>
              <option value="50"> 50 km — Regional</option>
            </select>

            {/* ✅ Preview visual del radio seleccionado */}
            <div style={{
              marginTop: "0.5rem",
              padding: "0.5rem 0.75rem",
              borderRadius: "8px",
              background: radiusNum === 0 ? "#f0fdf4" : "#fff7ed",
              border: `1px solid ${radiusNum === 0 ? "#86efac" : "#fed7aa"}`,
              fontSize: "0.78rem",
              color: radiusNum === 0 ? "#15803d" : "#c2410c",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}>
              <MapPin size={12} />
              {radiusNum === 0
                ? "Este producto será visible para todos los compradores sin importar su ubicación."
                : `Solo compradores dentro de ${radiusNum} km de tu negocio verán este producto.`}
            </div>
          </div>

          {/* Categoría — misma forma de selección que el negocio */}
          <div className="mp-field">
            <label className="mp-label">Categoría</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
              {allowedCategories.map((category) => {
                const active = form.category === category.slug;
                return (
                  <button
                    key={category.slug}
                    type="button"
                    onClick={() => setForm((previous) => ({ ...previous, category: category.slug }))}
                    aria-pressed={active}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.35rem",
                      padding: "0.42rem 0.75rem",
                      borderRadius: 20,
                      border: `1.5px solid ${active ? "#f97316" : "rgba(100,116,139,0.35)"}`,
                      background: active ? "rgba(249,115,22,0.12)" : "transparent",
                      color: active ? "#ea580c" : "inherit",
                      fontSize: "0.78rem",
                      fontWeight: active ? 700 : 600,
                      cursor: "pointer",
                    }}
                  >
                    <CategoryIcon name={category.iconName} size={13} />
                    {category.name}
                  </button>
                );
              })}
            </div>
            {categoriesLoading && <small role="status">Cargando categorías…</small>}
            {!categoriesLoading && !validCategory && <small role="status" className="mp-field-hint">Elegí una categoría disponible de tu negocio para guardar. Los otros datos se conservan.</small>}
            {allowedCategorySlugs === undefined ? (
              <small className="mp-field-hint">Como supermercado, podés publicar productos en cualquier categoría.</small>
            ) : (
              <small className="mp-field-hint">Solo podés usar los rubros configurados para tu negocio.</small>
            )}
          </div>

          {/* Descripción */}
          <div className="mp-field">
            <label className="mp-label">Descripción</label>
            <textarea
              placeholder="Breve descripción del producto..."
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              className="mp-input mp-textarea"
              rows={3}
            />
          </div>

          </div>
          <div className="mp-modal-footer">
            <button
              type="button"
              className="mp-btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              Cancelar
            </button>
            <button type="submit" className="mp-btn-submit" disabled={loading || !validCategory || categoriesLoading}>
              {loading
                ? "Guardando..."
                : initial
                  ? "💾 Guardar cambios"
                  : "➕ Agregar producto"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
