import { useState } from "react";
import { PAGOS_EN_LINEA, hayCLABE, hayLink } from "./configPagos";

// Datos de transferencia o botón del link de pago, según lo que eligió el cliente.
export default function DatosPago({ pago, total, referencia, G }) {
  const [copiado, setCopiado] = useState(false);
  const t = PAGOS_EN_LINEA.transferencia;
  const caja = { background: G.cardBg, border: `1.5px dashed ${G.goldBg}`, borderRadius: 12, padding: "12px 14px",
    margin: "0 0 12px", textAlign: "left", color: G.dark, fontSize: 13 };

  const copiar = async () => {
    try { await navigator.clipboard.writeText(t.clabe); setCopiado(true); }
    catch { window.prompt("Copia la CLABE:", t.clabe); }
  };

  if (pago === "transferencia" && hayCLABE()) return (
    <div style={caja}>
      <p style={{ margin: 0 }}>{[t.banco, t.titular].filter(Boolean).join(" · ")}</p>
      <p style={{ margin: "4px 0", fontSize: 15.5, fontWeight: 700, wordBreak: "break-all" }}>{t.clabe}</p>
      <p style={{ margin: "0 0 8px" }}>Monto: <strong>${total}</strong>{referencia && <> · Concepto: <strong>{referencia}</strong></>}</p>
      <button type="button" onClick={copiar} style={{ padding: "8px 14px", borderRadius: 9, border: `1.5px solid ${G.gold}`,
        background: "transparent", color: G.dark, fontWeight: 700, cursor: "pointer" }}>{copiado ? "CLABE copiada" : "Copiar CLABE"}</button>
    </div>
  );
  if (pago === "link" && hayLink()) return (
    <div style={caja}>
      <p style={{ margin: "0 0 8px" }}>Paga <strong>${total}</strong>{referencia && <> con la referencia <strong>{referencia}</strong></>} y manda tu comprobante por WhatsApp.</p>
      <a href={PAGOS_EN_LINEA.linkDePago.trim()} target="_blank" rel="noopener noreferrer" style={{ display: "block", textAlign: "center",
        padding: 12, borderRadius: 9, background: G.dark, color: G.goldLight, fontWeight: 700, textDecoration: "none" }}>
        Abrir página de pago</a>
    </div>
  );
  return null;
}
