import { FONT_DISPLAY, FONT_BODY } from "./Landing";
import { MXN, totalDe, fechaDe, inicioDe } from "./pedidos";

// Vista del cajero: cómo va cada pedido y lo cobrado hoy.
const COLUMNAS = [["nuevo","Nuevos","#e74c3c"],["en_proceso","En preparación","#f39c12"],["listo","Listos","#27ae60"]];

export default function EstadoPedidos({ pedidos, onCambiarEstado, onCancelar, G }) {
  const hoy = inicioDe("dia");
  const corte = {};
  pedidos.forEach(p => {
    const cobrado = p.cobradoEn?.toDate?.() || fechaDe(p);
    if (p.pagado === false || !cobrado || cobrado < hoy) return;
    corte[p.pago || "otro"] = (corte[p.pago || "otro"] || 0) + totalDe(p);
  });
  const total = Object.values(corte).reduce((s, v) => s + v, 0);
  const card = { background: G.cardBg, border: `1px solid ${G.divider}`, borderRadius: 14, padding: "12px 14px" };

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "18px 16px 60px", fontFamily: FONT_BODY, color: G.dark }}>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 30, margin: "0 0 10px" }}>Cobrado hoy: {MXN(total)}</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
        {Object.entries(corte).map(([k, v]) => (
          <div key={k} style={card}><span style={{ fontSize: 12, color: G.textSub }}>{k.charAt(0).toUpperCase() + k.slice(1)}</span>
            <p style={{ margin: 0, fontWeight: 700, fontSize: 18 }}>{MXN(v)}</p></div>
        ))}
        {!total && <p style={{ margin: 0, color: G.textSub, fontSize: 13 }}>Todavía no hay cobros.</p>}
      </div>
      <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit,minmax(min(280px,100%),1fr))", alignItems: "start" }}>
        {COLUMNAS.map(([estado, titulo, color]) => {
          const lista = pedidos.filter(p => p.estado === estado).slice().reverse();
          return (
            <section key={estado} style={{ background: G.warmGray, borderRadius: 16, padding: 12, borderTop: `4px solid ${color}` }}>
              <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>{titulo} ({lista.length})</h3>
              {!lista.length && <p style={{ color: G.textSub, fontSize: 13, margin: 0 }}>Sin pedidos</p>}
              {lista.map(p => (
                <div key={p.id} style={{ ...card, marginBottom: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong>{p.nombre}</strong><strong style={{ color: G.goldBg }}>{MXN(totalDe(p))}</strong>
                  </div>
                  <p style={{ margin: "3px 0 0", fontSize: 12, color: G.textSub }}>
                    #{p.turno} · {(p.articulos || []).map(a => `${a.cantidad || 1}× ${a.nombre}`).join(", ")}</p>
                  {onCancelar && (
                    <button onClick={() => onCancelar(p)} style={{ marginTop: 6, background: "none", border: "none", padding: 0,
                      color: "#a93226", fontSize: 12, textDecoration: "underline", cursor: "pointer" }}>Cancelar pedido</button>
                  )}
                  {estado === "listo" && (
                    <button onClick={() => onCambiarEstado(p.id, "entregado")} style={{ marginTop: 8, width: "100%", padding: 9,
                      border: "none", borderRadius: 9, background: color, color: "#fff", fontWeight: 700, cursor: "pointer" }}>
                      Marcar entregado</button>
                  )}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
