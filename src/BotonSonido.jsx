import { useState } from "react";
import { sonidoActivo, guardarSonido, sonar } from "./sonidos";

export default function BotonSonido({ style }) {
  const [si, setSi] = useState(sonidoActivo);
  return (
    <button id="btn-sonido" aria-pressed={si} onClick={() => { guardarSonido(!si); setSi(!si); if (!si) sonar("listo"); }}
      style={{ background: "none", border: `1px solid ${si ? "#7be3a0" : "#ff9d8f"}`, borderRadius: 999,
        color: si ? "#b8f0cb" : "#ffb4a8", padding: "8px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer",
        fontFamily: "inherit", ...style }}>
      {si ? "Sonido activo" : "Sonido apagado"}
    </button>
  );
}
