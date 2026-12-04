// Fotos subidas desde el panel. Se reducen en el navegador y se guardan como
// texto en Firestore (no requiere Firebase Storage ni el plan de pago).
export function comprimirImagen(file, maxLado = 560, maxKB = 60) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith("image/")) return reject(new Error("Ese archivo no es una imagen."));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("No se pudo leer la imagen. Usa JPG o PNG.")); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      let lado = maxLado, calidad = 0.82, data = "";
      for (let intento = 0; intento < 8; intento++) {
        const escala = Math.min(1, lado / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * escala));
        c.height = Math.max(1, Math.round(img.height * escala));
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#0A0A0A";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        data = c.toDataURL("image/jpeg", calidad);
        if (data.length * 0.75 <= maxKB * 1024) break;
        calidad = Math.max(0.5, calidad - 0.1);
        lado = Math.round(lado * 0.85);
      }
      resolve(data);
    };
    img.src = url;
  });
}

// Espacios de la página principal: [id, nombre, lado máximo, KB máximos]
export const ESPACIOS = [
  ["hero", "Portada", 1600, 220],
  ["nosotros", "Quiénes somos", 1000, 140],
  ...Array.from({ length: 8 }, (_, i) => [`galeria-${i + 1}`, `Galería ${i + 1}`, 800, 90]),
  ...["Botanas","Sushi","Platillos","Entradas","Hamburguesas","Paquetes","Bebidas"]
    .map(c => [`cat-${c.toLowerCase()}`, `Categoría ${c}`, 640, 60]),
];
