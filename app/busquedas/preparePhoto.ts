// Leave space for the other form fields under Express's 100 KiB JSON limit.
export async function preparePhoto(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw Error("Elegí una foto JPG, PNG o WebP de hasta 10 MB.");
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode().catch(() => { throw Error("No pudimos leer la foto. Probá con otra."); });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("No pudimos preparar la foto.");
    // Redrawing strips camera metadata, including GPS, and preserves the aspect ratio.
    for (const side of [960, 720, 540, 400, 300]) {
      const scale = Math.min(1, side / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.68, 0.5]) {
        const result = canvas.toDataURL("image/jpeg", quality);
        if (result.startsWith("data:image/jpeg;base64,") && result.length <= 76000) return result;
      }
    }
    throw Error("La foto es demasiado grande. Elegí otra más chica.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
