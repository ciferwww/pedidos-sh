import { useEffect, useState } from "react";
import { query, where, orderBy, onSnapshot, Timestamp } from "firebase/firestore";
import { useTenant, useTenantConfig } from "./TenantContext";
import { FONT_DISPLAY, FONT_BODY } from "./Landing";
import { MXN, esVenta, totalDe, fechaDe, claveDia, inicioDe, moverPeriodo } from "./pedidos";

// Historial de pedidos guardados, por día, semana, mes o año.
const PERIODOS = [["dia","Día"],["semana","Semana"],["mes","Mes"],["anio","Año"]];
const f = (d, o) => d.toLocaleDateString("es-MX", o);
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ORIGEN = { pos: "Punto de venta", whatsapp: "WhatsApp", web: "Menú digital" };

export default function Historial() {
  const { colRef, tenantId } = useTenant();
  const { colors: G } = useTenantConfig();
  const [periodo, setPeriodo] = useState("dia");
  const [ref, setRef] = useState(new Date());
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const ini = inicioDe(periodo, ref);
  const fin = moverPeriodo(periodo, ref, 1);

  useEffect(() => {
    setLoading(true); setError(""); setPedidos([]);
    return onSnapshot(
      query(colRef("pedidos"),
        where("creadoEn", ">=", Timestamp.fromDate(ini)),
        where("creadoEn", "<", Timestamp.fromDate(fin)),
        orderBy("creadoEn", "asc")),
      (snap) => {
        setPedidos(snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })));
        setLoading(false);
      },
      () => { setError("No se pudo cargar el historial."); setLoading(false); }
    );
  }, [tenantId, periodo, ini.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  const ventas = pedidos.filter(esVenta);
  const total = ventas.reduce((s, p) => s + totalDe(p), 0);
  const porPago = {};
  ventas.forEach(p => { porPago[p.pago || "otro"] = (porPago[p.pago || "otro"] || 0) + totalDe(p); });

  // Resumen: por día (semana y mes) o por mes (año)
  const grupos = new Map();
  ventas.forEach(p => {
    const d = fechaDe(p);
    const k = periodo === "anio" ? claveDia(d).slice(0, 7) : claveDia(d);
    const g = grupos.get(k) || { fecha: d, pedidos: 0, total: 0 };
    g.pedidos += 1; g.total += totalDe(p);
    grupos.set(k, g);
  });

  const titulo = {
    dia:    f(ini, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    semana: `${f(ini, { day: "numeric", month: "short" })} al ${f(new Date(fin - 1), { day: "numeric", month: "short", year: "numeric" })}`,
    mes:    f(ini, { month: "long", year: "numeric" }),
    anio:   String(ini.getFullYear()),
  }[periodo];

  const exportar = () => {
    const rows = [
      ["HISTORIAL DE PEDIDOS"], ["Periodo", titulo], ["Pedidos vendidos", ventas.length], ["Total", total.toFixed(2)],
      ...Object.entries(porPago).map(([k, v]) => [k, v.toFixed(2)]), [],
      ["Fecha","Hora","Turno","Cliente","Canal","Pago","Artículos","Subtotal","Descuento","Total","Estado"],
      ...pedidos.map(p => {
        const d = fechaDe(p);
        return [claveDia(d), d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }),
          p.turno || "", p.nombre, ORIGEN[p.origen] || ORIGEN.web, p.pago,
          (p.articulos || []).map(a => `${a.cantidad || 1}x ${a.nombre}`).join("; "),
          p.subtotal ?? totalDe(p), p.descuentoAplicado || 0, totalDe(p).toFixed(2), p.estado];
      }),
    ];
    // Las celdas que empiezan con = + - @ se neutralizan para que Excel no las ejecute
    const celda = (c) => {
      let s = String(c ?? "");
      if (typeof c === "string" && /^[=+\-@]/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const blob = new Blob(["\uFEFF" + rows.map(r => r.map(celda).join(",")).join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pedidos-${periodo}-${claveDia(ini)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const btn = (on) => ({
    padding: "8px 16px", borderRadius: 22, cursor: "pointer", fontWeight: 700, fontSize: 12.5, fontFamily: "inherit",
    border: `1.5px solid ${on ? G.gold : G.divider}`, background: on ? G.gold : G.cardBg, color: G.dark,
    transition: "all .18s",
  });
  const card = { background: G.cardBg, border: `1px solid ${G.divider}`, borderRadius: 16, boxShadow: "0 4px 16px rgba(10,10,10,.04)" };
  const td = { padding: "11px 14px", textAlign: "left", whiteSpace: "nowrap" };
  const EST_BADGE = {
    nuevo:      { bg: "#fdecea", color: "#c0392b", label: "Nuevo" },
    en_proceso: { bg: "#fef9e7", color: "#b9770e", label: "En proceso" },
    listo:      { bg: "#eafaf1", color: "#1e8449", label: "Listo" },
    entregado:  { bg: "#f2f3f4", color: "#5d6d7e", label: "Entregado" },
    cancelado:  { bg: "#fdecea", color: "#922b21", label: "Cancelado" },
  };

  return (
    <div style={{ padding: "20px 18px 60px", maxWidth: 1180, margin: "0 auto", fontFamily: FONT_BODY, color: G.dark }}>
      <style>{`
        .hist-row:hover { background: ${G.offWhite} !important; }
        .hist-kpi { transition: transform .2s, box-shadow .2s; }
        .hist-kpi:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(10,10,10,.08); }
      `}</style>

      {/* Cabecera */}
      <div style={{
        background: G.dark, borderRadius: 18, padding: "18px 20px", marginBottom: 16,
        borderBottom: `3px solid ${G.gold}`, display: "flex", flexWrap: "wrap",
        alignItems: "center", justifyContent: "space-between", gap: 14,
        boxShadow: "0 12px 30px rgba(10,10,10,.16)",
      }}>
        <div>
          <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 30, margin: 0, color: G.goldLight, lineHeight: 1.05 }}>
            Historial de pedidos
          </h2>
          <p style={{ margin: "4px 0 0", color: "#c4baa5", fontSize: 12.5 }}>
            {mayus(titulo)}
          </p>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 4, background: "rgba(255,255,255,.08)", padding: 4, borderRadius: 12, border: "1px solid rgba(255,255,255,.14)" }}>
            {PERIODOS.map(([k, l]) => (
              <button key={k} onClick={() => setPeriodo(k)} style={{
                padding: "7px 14px", borderRadius: 9, border: "none", cursor: "pointer",
                fontSize: 12, fontWeight: 700, fontFamily: "inherit", transition: "all .18s",
                background: periodo === k ? G.gold : "transparent",
                color: periodo === k ? G.dark : "#ece8df",
              }}>{l}</button>
            ))}
          </div>
          {pedidos.length > 0 && (
            <button id="btn-exportar-csv" style={{
              padding: "9px 16px", borderRadius: 11, border: "none", cursor: "pointer",
              background: "#27ae60", color: "#fff", fontWeight: 800, fontSize: 12.5, fontFamily: "inherit",
            }} onClick={exportar}>Exportar CSV</button>
          )}
        </div>
      </div>

      {/* Navegación de fechas */}
      <div style={{
        ...card, padding: "12px 16px", marginBottom: 16,
        display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap",
      }}>
        <button style={btn()} onClick={() => setRef(moverPeriodo(periodo, ref, -1))}>← Anterior</button>
        <strong style={{ minWidth: 190, textAlign: "center", fontSize: 14 }}>{mayus(titulo)}</strong>
        <button style={btn()} onClick={() => setRef(fin)} disabled={fin > new Date()}>Siguiente →</button>
        <button style={btn()} onClick={() => setRef(new Date())}>Actual</button>
        <input type="date" aria-label="Ir a fecha" value={claveDia(ref)} max={claveDia(new Date())}
          onChange={e => e.target.value && setRef(new Date(e.target.value + "T12:00:00"))}
          style={{ marginLeft: "auto", padding: "7px 12px", borderRadius: 10, border: `1.5px solid ${G.divider}`, fontFamily: "inherit", background: G.offWhite, color: G.dark }} />
      </div>

      {loading && <p style={{ color: G.textSub, textAlign: "center", padding: 30 }}>Cargando historial…</p>}
      {error && <p role="alert" style={{ color: "#c0392b" }}>{error}</p>}
      {!loading && !error && !pedidos.length && (
        <div style={{ ...card, textAlign: "center", padding: 48 }}>
          <p style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 24, color: G.dark }}>Sin registros</p>
          <p style={{ margin: "4px 0 0", color: G.textSub, fontSize: 13 }}>No hay pedidos en este periodo.</p>
        </div>
      )}

      {pedidos.length > 0 && <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12, marginBottom: 16 }}>
          {[["Total vendido", MXN(total)], ["Pedidos", ventas.length],
            ["Ticket promedio", MXN(ventas.length ? total / ventas.length : 0)],
            ...Object.entries(porPago).map(([k, v]) => [mayus(k), MXN(v)])].map(([l, v]) => (
            <div key={l} className="hist-kpi" style={{ ...card, padding: "14px 16px", borderTop: `3px solid ${G.gold}` }}>
              <p style={{ margin: 0, fontSize: 11, fontWeight: 800, color: G.textSub, textTransform: "uppercase", letterSpacing: .6 }}>{l}</p>
              <p style={{ margin: "4px 0 0", fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 700, color: G.dark, lineHeight: 1.05 }}>{v}</p>
            </div>
          ))}
        </div>

        <div style={{ ...card, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ background: G.warmGray }}>
              {(periodo === "dia" ? ["Hora","Turno","Cliente","Canal","Pago","Total","Estado"]
                : [periodo === "anio" ? "Mes" : "Día", "Pedidos", "Total"]).map(h => (
                <th key={h} style={{ ...td, fontSize: 11, fontWeight: 800, color: G.textSub, textTransform: "uppercase", letterSpacing: .5 }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {periodo === "dia" ? pedidos.map((p, idx) => {
                const st = EST_BADGE[p.estado] || { bg: G.warmGray, color: G.textSub, label: String(p.estado || "").replace("_", " ") };
                return (
                <tr key={p.id} className="hist-row" style={{ borderTop: `1px solid ${G.divider}`, background: idx % 2 === 0 ? G.cardBg : G.offWhite, opacity: esVenta(p) ? 1 : .55 }}>
                  <td style={td}>{fechaDe(p).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}</td>
                  <td style={td}>
                    {p.turno ? (
                      <span style={{ background: G.dark, color: G.goldLight, borderRadius: 7, padding: "2px 8px", fontSize: 11, fontWeight: 800 }}>
                        #{p.turno}
                      </span>
                    ) : "—"}
                  </td>
                  <td style={{ ...td, fontWeight: 700 }}>{p.nombre}</td>
                  <td style={td}>
                    <span style={{ background: G.warmGray, color: G.dark, borderRadius: 999, padding: "2px 9px", fontSize: 11, fontWeight: 700 }}>
                      {ORIGEN[p.origen] || ORIGEN.web}
                    </span>
                  </td>
                  <td style={{ ...td, textTransform: "capitalize" }}>{p.pago}</td>
                  <td style={{ ...td, fontWeight: 800, color: G.goldBg }}>{MXN(totalDe(p))}</td>
                  <td style={td}>
                    <span style={{ background: st.bg, color: st.color, borderRadius: 999, padding: "2px 10px", fontSize: 11, fontWeight: 800 }}>
                      {st.label}
                    </span>
                  </td>
                </tr>
                );
              }) : [...grupos.entries()].map(([k, g], idx) => (
                <tr key={k} className="hist-row" style={{ borderTop: `1px solid ${G.divider}`, background: idx % 2 === 0 ? G.cardBg : G.offWhite, cursor: "pointer" }}
                  onClick={() => { setPeriodo(periodo === "anio" ? "mes" : "dia"); setRef(g.fecha); }}>
                  <td style={{ ...td, textTransform: "capitalize", fontWeight: 700, color: G.goldBg, textDecoration: "underline" }}>
                    {f(g.fecha, periodo === "anio" ? { month: "long" } : { weekday: "short", day: "numeric", month: "short" })}</td>
                  <td style={td}>{g.pedidos}</td>
                  <td style={{ ...td, fontWeight: 800, color: G.dark }}>{MXN(g.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}
    </div>
  );
}
