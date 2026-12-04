import { useTenantConfig } from "./TenantContext";
import { FONT_DISPLAY, FONT_BODY } from "./Landing";

// Espacio reservado: todavía no guarda nada.
export default function Inventario() {
  const { colors: G } = useTenantConfig();
  return (
    <div style={{ maxWidth: 640, margin: "40px auto", padding: "40px 24px", textAlign: "center", fontFamily: FONT_BODY,
      background: G.cardBg, border: `2px dashed ${G.divider}`, borderRadius: 18 }}>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 32, margin: "0 0 6px", color: G.dark }}>Inventario</h2>
      <p style={{ margin: 0, color: G.textSub }}>Próximamente: existencias, mermas y compras.</p>
    </div>
  );
}
