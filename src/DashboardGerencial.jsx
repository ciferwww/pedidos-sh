import { useEffect, useMemo, useState } from "react";
import { onSnapshot, orderBy, query, where, Timestamp } from "firebase/firestore";
import { useTenant, useTenantConfig } from "./TenantContext";
import { FONT_DISPLAY, FONT_BODY } from "./Landing";
import { MXN, esVenta, totalDe, fechaDe, sinEmoji, inicioDe, moverPeriodo } from "./pedidos";

// ── DashboardGerencial ───────────────────────────────────────────────
// Todo se calcula en vivo y respeta el periodo elegido. Cada periodo se
// compara contra el anterior hasta el mismo punto (hoy a las 3 pm contra
// ayer a las 3 pm). Sin librerías de gráficas.
const PERIODOS = [["dia","Hoy"],["semana","Semana"],["mes","Mes"],["anio","Año"]];
const ANTERIOR = { dia: "ayer", semana: "la semana pasada", mes: "el mes pasado", anio: "el año pasado" };

function agrupar(lista, clave, valor) {
  const m = {};
  lista.forEach(x => { const k = clave(x); m[k] = (m[k] || 0) + valor(x); });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

export default function DashboardGerencial() {
  const { colRef, tenantId } = useTenant();
  const { colors: G } = useTenantConfig();
  const [periodo, setPeriodo] = useState("semana");
  const [pedidos, setPedidos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const inicio = inicioDe(periodo);
  const inicioAnterior = moverPeriodo(periodo, new Date(), -1);

  useEffect(() => {
    setLoading(true); setError("");
    return onSnapshot(
      query(colRef("pedidos"), where("creadoEn", ">=", Timestamp.fromDate(inicioAnterior)), orderBy("creadoEn", "asc")),
      (snap) => {
        setPedidos(snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })));
        setLoading(false);
      },
      () => { setError("No se pudieron cargar las métricas."); setLoading(false); }
    );
  }, [tenantId, periodo, inicioAnterior.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onSnapshot(colRef("productos"), (snap) => {
    setProductos(snap.docs.map(d => d.data()));
  }, () => {}), [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const m = useMemo(() => {
    const ahora = new Date();
    const corte = new Date(Math.min(inicioAnterior.getTime() + (ahora - inicio), inicio.getTime()));
    const ventas = pedidos.filter(p => esVenta(p) && fechaDe(p));
    const actual = ventas.filter(p => fechaDe(p) >= inicio);
    const previo = ventas.filter(p => fechaDe(p) >= inicioAnterior && fechaDe(p) < corte);
    const suma = (l) => l.reduce((s, p) => s + totalDe(p), 0);

    // Tendencia: por hora, por día o por mes según el periodo
    const barras = [];
    if (periodo === "dia") {
      const horas = actual.map(p => fechaDe(p).getHours());
      const desde = Math.min(12, ...horas), hasta = Math.max(23, ...horas);
      for (let h = desde; h <= hasta; h++)
        barras.push({ label: `${h}h`, lista: actual.filter(p => fechaDe(p).getHours() === h) });
    } else if (periodo === "anio") {
      for (let i = 0; i < 12; i++)
        barras.push({ label: new Date(2000, i, 1).toLocaleDateString("es-MX", { month: "short" }),
          lista: actual.filter(p => fechaDe(p).getMonth() === i) });
    } else {
      const fin = moverPeriodo(periodo, ahora, 1);
      for (let d = new Date(inicio); d < fin; d.setDate(d.getDate() + 1)) {
        const dia = d.toDateString();
        barras.push({
          label: periodo === "mes" ? String(d.getDate()) : d.toLocaleDateString("es-MX", { weekday: "short" }),
          lista: actual.filter(p => fechaDe(p).toDateString() === dia),
        });
      }
    }
    barras.forEach(b => { b.total = suma(b.lista); b.n = b.lista.length; });

    const categoriaDe = Object.fromEntries(productos.map(p => [p.name, p.categoria]));
    const articulos = actual.flatMap(p => p.articulos || []);
    const nombre = (a) => sinEmoji(a.nombre);

    return {
      total: suma(actual), n: actual.length, ticket: actual.length ? suma(actual) / actual.length : 0,
      totalPrev: suma(previo), nPrev: previo.length, ticketPrev: previo.length ? suma(previo) / previo.length : 0,
      descuentos: actual.reduce((s, p) => s + (p.descuentoAplicado || 0), 0),
      barras,
      top: agrupar(articulos, nombre, a => a.cantidad || 1).slice(0, 8),
      categorias: agrupar(articulos, a => a.categoria || (a.esPaquete ? "Paquetes" : categoriaDe[nombre(a)] || "Otros"),
        a => a.subtotal || 0),
      canales: agrupar(actual, p => p.origen === "pos" ? "Punto de venta" : p.origen === "whatsapp" ? "WhatsApp" : "Menú digital", totalDe),
      pagos: agrupar(actual, p => p.pago || "otro", totalDe),
      horas: agrupar(actual, p => `${fechaDe(p).getHours()}:00`, () => 1).slice(0, 5),
    };
  }, [pedidos, productos, periodo]); // eslint-disable-line react-hooks/exhaustive-deps

  const card = { background: G.cardBg, borderRadius: 14, padding: "16px 18px", border: `1px solid ${G.divider}`, minWidth: 0 };
  const max = Math.max(1, ...m.barras.map(b => b.total));
  const mejor = m.barras.reduce((a, b) => (b.total > (a?.total || 0) ? b : a), null);

  const Kpi = ({ label, valor, actual, previo }) => {
    const cambio = previo > 0 ? ((actual - previo) / previo) * 100 : null;
    return (
      <div style={card}>
        <p style={{ margin: 0, fontSize: 13, color: G.textSub }}>{label}</p>
        <p style={{ margin: "2px 0", fontFamily: FONT_DISPLAY, fontSize: 34, fontWeight: 700 }}>{valor}</p>
        {previo !== undefined && (
          <p style={{ margin: 0, fontSize: 12, fontWeight: 600,
            color: cambio == null ? G.textSub : cambio >= 0 ? "#1a7a40" : "#c0392b" }}>
            {cambio == null ? "Sin datos para comparar" : `${cambio >= 0 ? "▲" : "▼"} ${Math.abs(cambio).toFixed(0)}% vs. ${ANTERIOR[periodo]}`}
          </p>
        )}
      </div>
    );
  };

  const Lista = ({ titulo, datos, formato = MXN, porcentaje }) => {
    const tope = Math.max(1, ...datos.map(d => d[1]));
    const todo = datos.reduce((s, d) => s + d[1], 0) || 1;
    return (
      <div style={card}>
        <h3 style={{ margin: "0 0 12px", fontFamily: FONT_DISPLAY, fontSize: 22 }}>{titulo}</h3>
        {!datos.length && <p style={{ color: G.textSub, fontSize: 13 }}>Sin ventas en este periodo.</p>}
        {datos.map(([k, v]) => (
          <div key={k} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, marginBottom: 3 }}>
              <span style={{ fontWeight: 600 }}>{k.charAt(0).toUpperCase() + k.slice(1)}</span>
              <span style={{ color: G.textSub, whiteSpace: "nowrap" }}>
                {formato(v)}{porcentaje ? ` · ${((v / todo) * 100).toFixed(0)}%` : ""}</span>
            </div>
            <div style={{ height: 6, borderRadius: 4, background: G.warmGray }}>
              <div style={{ width: `${(v / tope) * 100}%`, height: "100%", background: G.gold, borderRadius: 4 }} />
            </div>
          </div>
        ))}
      </div>
    );
  };

  const rejilla = (min) => ({ display: "grid", gap: 14, marginBottom: 14,
    gridTemplateColumns: `repeat(auto-fit,minmax(min(${min}px,100%),1fr))` });

  return (
    <div style={{ padding: "20px 16px 60px", maxWidth: 1180, margin: "0 auto", fontFamily: FONT_BODY, color: G.dark }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 30 }}>Dashboard Gerencial</h2>
        <div style={{ display: "flex", gap: 6 }}>
          {PERIODOS.map(([k, l]) => (
            <button key={k} onClick={() => setPeriodo(k)} aria-pressed={periodo === k} style={{
              padding: "8px 16px", borderRadius: 22, cursor: "pointer", fontWeight: 600, fontSize: 13, fontFamily: "inherit",
              border: `1.5px solid ${periodo === k ? G.gold : G.divider}`,
              background: periodo === k ? G.gold : G.cardBg, color: G.dark }}>{l}</button>
          ))}
        </div>
      </div>

      {error ? <p role="alert" style={{ color: "#c0392b" }}>{error}</p>
      : loading ? <p style={{ textAlign: "center", color: G.textSub, padding: 60 }}>Cargando métricas…</p>
      : <>
        <div style={rejilla(210)}>
          <Kpi label="Ventas" valor={MXN(m.total)} actual={m.total} previo={m.totalPrev} />
          <Kpi label="Pedidos" valor={m.n} actual={m.n} previo={m.nPrev} />
          <Kpi label="Ticket promedio" valor={MXN(Math.round(m.ticket))} actual={m.ticket} previo={m.ticketPrev} />
          <Kpi label="Descuentos otorgados" valor={MXN(m.descuentos)} />
        </div>

        <div style={{ ...card, marginBottom: 14 }}>
          <h3 style={{ margin: "0 0 2px", fontFamily: FONT_DISPLAY, fontSize: 22 }}>
            Ventas por {periodo === "dia" ? "hora" : periodo === "anio" ? "mes" : "día"}</h3>
          <p style={{ margin: "0 0 12px", fontSize: 13, color: G.textSub }}>
            {mejor ? `Mejor: ${mejor.label} con ${MXN(mejor.total)}` : "Todavía no hay ventas."}</p>
          <div style={{ overflowX: "auto" }}>
            <div style={{ display: "flex", gap: 4, height: 190, alignItems: "flex-end",
              minWidth: m.barras.length * 20, borderBottom: `1px solid ${G.divider}` }}>
              {m.barras.map((b, i) => (
                <div key={i} title={`${b.label}: ${MXN(b.total)} · ${b.n} pedidos`}
                  style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center" }}>
                  {m.barras.length <= 14 && b.total > 0 && <span style={{ fontSize: 10, color: G.textSub }}>{MXN(Math.round(b.total))}</span>}
                  <div style={{ width: "100%", maxWidth: 38, height: (b.total / max) * 160,
                    background: b === mejor ? G.goldBg : G.gold, borderRadius: "5px 5px 0 0" }} />
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 4, minWidth: m.barras.length * 20 }}>
              {m.barras.map((b, i) => <span key={i} style={{ flex: 1, textAlign: "center", fontSize: 10, color: G.textSub }}>{b.label}</span>)}
            </div>
          </div>
        </div>

        <div style={rejilla(380)}>
          <Lista titulo="Productos más vendidos" datos={m.top} formato={v => `${v} vendidos`} />
          <Lista titulo="Ventas por categoría" datos={m.categorias} porcentaje />
        </div>
        <div style={rejilla(280)}>
          <Lista titulo="Por canal" datos={m.canales} porcentaje />
          <Lista titulo="Por método de pago" datos={m.pagos} porcentaje />
          <Lista titulo="Horas con más pedidos" datos={m.horas} formato={v => `${v} pedidos`} />
        </div>
      </>}
    </div>
  );
}
