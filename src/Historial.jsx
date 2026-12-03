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
    padding: "8px 16px", borderRadius: 22, cursor: "pointer", fontWeight: 600, fontSize: 13, fontFamily: "inherit",
    border: `1.5px solid ${on ? G.gold : G.divider}`, background: on ? G.gold : "#fff", color: G.dark,
  });
  const card = { background: G.cardBg, border: `1px solid ${G.divider}`, borderRadius: 14 };
  const td = { padding: "9px 12px", textAlign: "left", whiteSpace: "nowrap" };

  return (
    <div style={{ padding: "20px 16px 60px", maxWidth: 1100, margin: "0 auto", fontFamily: FONT_BODY, color: G.dark }}>
      <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 30, margin: "0 0 12px" }}>Historial de pedidos</h2>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {PERIODOS.map(([k, l]) => <button key={k} style={btn(periodo === k)} onClick={() => setPeriodo(k)}>{l}</button>)}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
        <button style={btn()} onClick={() => setRef(moverPeriodo(periodo, ref, -1))}>← Anterior</button>
        <strong style={{ minWidth: 180, textAlign: "center" }}>{mayus(titulo)}</strong>
        <button style={btn()} onClick={() => setRef(fin)} disabled={fin > new Date()}>Siguiente →</button>
        <button style={btn()} onClick={() => setRef(new Date())}>Actual</button>
        <input type="date" aria-label="Ir a fecha" value={claveDia(ref)} max={claveDia(new Date())}
          onChange={e => e.target.value && setRef(new Date(e.target.value + "T12:00:00"))}
          style={{ padding: "7px 10px", borderRadius: 10, border: `1.5px solid ${G.divider}`, fontFamily: "inherit" }} />
        {pedidos.length > 0 && <button id="btn-exportar-csv" style={{ ...btn(true), marginLeft: "auto" }} onClick={exportar}>Exportar CSV</button>}
      </div>

      {loading && <p style={{ color: G.textSub }}>Cargando…</p>}
      {error && <p role="alert" style={{ color: "#c0392b" }}>{error}</p>}
      {!loading && !error && !pedidos.length && <p style={{ color: G.textSub }}>No hay pedidos en este periodo.</p>}

      {pedidos.length > 0 && <>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
          {[["Total vendido", MXN(total)], ["Pedidos", ventas.length],
            ["Ticket promedio", MXN(ventas.length ? total / ventas.length : 0)],
            ...Object.entries(porPago).map(([k, v]) => [mayus(k), MXN(v)])].map(([l, v]) => (
            <div key={l} style={{ ...card, padding: "12px 16px", minWidth: 130 }}>
              <p style={{ margin: 0, fontSize: 12, color: G.textSub }}>{l}</p>
              <p style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 700 }}>{v}</p>
            </div>
          ))}
        </div>

        <div style={{ ...card, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead><tr style={{ background: G.warmGray }}>
              {(periodo === "dia" ? ["Hora","Turno","Cliente","Canal","Pago","Total","Estado"]
                : [periodo === "anio" ? "Mes" : "Día", "Pedidos", "Total"]).map(h => <th key={h} style={td}>{h}</th>)}
            </tr></thead>
            <tbody>
              {periodo === "dia" ? pedidos.map(p => (
                <tr key={p.id} style={{ borderTop: `1px solid ${G.divider}`, opacity: esVenta(p) ? 1 : .5 }}>
                  <td style={td}>{fechaDe(p).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}</td>
                  <td style={td}>{p.turno ? `#${p.turno}` : "—"}</td>
                  <td style={td}>{p.nombre}</td>
                  <td style={td}>{ORIGEN[p.origen] || ORIGEN.web}</td>
                  <td style={td}>{p.pago}</td>
                  <td style={{ ...td, fontWeight: 700 }}>{MXN(totalDe(p))}</td>
                  <td style={td}>{String(p.estado).replace("_", " ")}</td>
                </tr>
              )) : [...grupos.entries()].map(([k, g]) => (
                <tr key={k} style={{ borderTop: `1px solid ${G.divider}`, cursor: "pointer" }}
                  onClick={() => { setPeriodo(periodo === "anio" ? "mes" : "dia"); setRef(g.fecha); }}>
                  <td style={{ ...td, textTransform: "capitalize", textDecoration: "underline" }}>
                    {f(g.fecha, periodo === "anio" ? { month: "long" } : { weekday: "short", day: "numeric", month: "short" })}</td>
                  <td style={td}>{g.pedidos}</td>
                  <td style={{ ...td, fontWeight: 700 }}>{MXN(g.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}
    </div>
  );
}
