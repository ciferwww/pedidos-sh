import { useState } from "react";
import { doc, setDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { useTenant, useTenantConfig } from "./TenantContext";
import { FONT_DISPLAY, FONT_BODY } from "./Landing";
import { ESPACIOS, comprimirImagen } from "./imagenes";

// Sube o arrastra una foto sobre cada espacio; aparece sola en la página.
export default function Imagenes() {
  const { colRef, imagenes } = useTenant();
  const { colors: G } = useTenantConfig();
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");

  const subir = async (file, [id, , lado, kb]) => {
    if (!file) return;
    setOcupado(id); setError("");
    try {
      const data = await comprimirImagen(file, lado, kb);
      await setDoc(doc(colRef("imagenes"), id), { data, actualizadoEn: serverTimestamp() });
    } catch (e) {
      console.error(e);
      setError(e.code ? `No se pudo guardar: ${e.code}` : e.message);
    }
    setOcupado("");
  };

  const quitar = async (id) => {
    try { await deleteDoc(doc(colRef("imagenes"), id)); }
    catch (e) { setError(`No se pudo quitar: ${e.code || e.message}`); }
  };

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "20px 16px 60px", fontFamily: FONT_BODY, color: G.dark }}>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 30, margin: "0 0 4px" }}>Imágenes de la página</h2>
      <p style={{ margin: "0 0 16px", fontSize: 13, color: G.textSub }}>
        Toca un espacio para elegir una foto, o arrástrala encima. Las fotos de cada platillo se suben en Menú.
        Las de categoría se usan cuando un platillo no tiene foto, en el menú y en el punto de venta.</p>
      {error && <p role="alert" style={{ color: "#c0392b", fontWeight: 700 }}>{error}</p>}
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill,minmax(min(200px,45%),1fr))" }}>
        {ESPACIOS.map(espacio => {
          const [id, nombre] = espacio;
          const foto = imagenes?.[id];
          return (
            <div key={id} style={{ background: G.cardBg, border: `1px solid ${G.divider}`, borderRadius: 14, overflow: "hidden" }}>
              <label onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); subir(e.dataTransfer.files[0], espacio); }}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", aspectRatio: "4/3", cursor: "pointer",
                  background: foto ? `center/cover url(${foto})` : G.warmGray, color: G.textSub, fontSize: 13, fontWeight: 700 }}>
                {ocupado === id ? <span style={{ background: G.dark, color: "#fff", padding: "6px 12px", borderRadius: 8 }}>Subiendo…</span>
                  : !foto && "Subir foto"}
                <input id={`img-${id}`} type="file" accept="image/*" style={{ display: "none" }} disabled={!!ocupado}
                  onChange={e => { subir(e.target.files[0], espacio); e.target.value = ""; }} />
              </label>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px", gap: 6 }}>
                <strong style={{ fontSize: 13 }}>{nombre}</strong>
                {foto && <button onClick={() => quitar(id)} style={{ background: "none", border: "none", color: "#c0392b",
                  cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Quitar</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
