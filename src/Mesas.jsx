import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { onSnapshot, setDoc, writeBatch, doc, serverTimestamp } from "firebase/firestore";
import { useTenant, useTenantConfig } from "./TenantContext";
import { FONT_DISPLAY, FONT_BODY } from "./Landing";
import { MXN, totalDe, redondear } from "./pedidos";
import { OrderCard } from "./Admin";
import POS from "./POS";
import { sonar } from "./sonidos";

// Mesas: pedir, seguir el estado y dar la cuenta.
// Una cuenta está abierta mientras sus pedidos tengan pagado === false.
const PAGOS = [["efectivo","Efectivo"],["terminal","Terminal"],["transferencia","Transferencia"]];
const mesaDe = (p) => String(p.mesa || "").trim();

export default function Mesas({ pedidos, onCambiarEstado, onCancelar, puedeCobrar, puedeConfigurar, empleado, G }) {
  const { db, configDocRef, colRef, tenantId } = useTenant();
  const [total, setTotal] = useState(12);
  const [mesa, setMesa] = useState(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [cuenta, setCuenta] = useState(false);
  const [aviso, setAviso] = useState("");

  useEffect(() => onSnapshot(configDocRef("general"), s => {
    const n = Number(s.data()?.mesas);
    if (n > 0) setTotal(n);
  }, () => {}), [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const abiertos = pedidos.filter(p => mesaDe(p) && p.pagado === false);
  const activos = pedidos.filter(p => mesaDe(p) && (p.pagado === false || p.estado !== "entregado"));
  const numeros = [...new Set([...Array.from({ length: total }, (_, i) => String(i + 1)), ...activos.map(mesaDe)])];

  const cambiarTotal = async (d) => {
    const n = Math.max(1, Math.min(80, total + d));
    setTotal(n);
    try { await setDoc(configDocRef("general"), { mesas: n }, { merge: true }); }
    catch (e) { setAviso(`No se pudo guardar: ${e.code || e.message}`); }
  };

  const boton = (fondo, color = G.dark) => ({
    padding: "11px 18px", borderRadius: 11, border: `1.5px solid ${G.gold}`, background: fondo, color,
    fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit",
  });
  const caja = { maxWidth: 1200, margin: "0 auto", padding: "18px 16px 60px", fontFamily: FONT_BODY, color: G.dark };

  if (mesa && pidiendo) return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 16px",
        background: G.warmGray, fontFamily: FONT_BODY }}>
        <strong style={{ color: G.dark }}>Pedido para la mesa {mesa}</strong>
        <button style={boton(G.cardBg)} onClick={() => setPidiendo(false)}>Volver a la mesa</button>
      </div>
      <POS G={G} mesero={empleado.nombre} mesaFija={mesa} onPedidoCreado={() => setPidiendo(false)} />
    </div>
  );

  if (mesa) {
    const lista = activos.filter(p => mesaDe(p) === mesa).slice().reverse();
    const porCobrar = abiertos.filter(p => mesaDe(p) === mesa);
    const suma = redondear(porCobrar.reduce((s, p) => s + totalDe(p), 0));
    return (
      <div style={caja}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 16 }}>
          <button style={boton(G.cardBg)} onClick={() => setMesa(null)}>← Mesas</button>
          <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 32, margin: 0, flex: 1 }}>Mesa {mesa}</h2>
          <button id="btn-mesa-pedir" style={boton(G.gold)} onClick={() => setPidiendo(true)}>Agregar pedido</button>
          {porCobrar.length > 0 && (
            <button id="btn-mesa-cuenta" style={boton(G.dark, G.goldLight)} onClick={() => setCuenta(true)}>
              Cuenta · {MXN(suma)}</button>
          )}
        </div>
        {!lista.length && <p style={{ color: G.textSub }}>La mesa no tiene pedidos abiertos.</p>}
        <div style={{ display: "grid", gap: 12, alignItems: "start", gridTemplateColumns: "repeat(auto-fill,minmax(min(360px,100%),1fr))" }}>
          {lista.map(p => <OrderCard key={p.id} pedido={p} onChangeEstado={onCambiarEstado} onCancelar={p.pagado === false ? onCancelar : undefined} G={G} abierto />)}
        </div>
        {cuenta && <Cuenta mesa={mesa} pedidos={porCobrar} suma={suma} G={G} puedeCobrar={puedeCobrar}
          onClose={() => setCuenta(false)}
          onCobrar={async (pago) => {
            const lote = writeBatch(db);
            porCobrar.forEach(p => lote.update(doc(colRef("pedidos"), p.id),
              { pagado: true, pago, cobradoEn: serverTimestamp(), cobradoPor: empleado.nombre }));
            await lote.commit();
            sonar("cobro");
            setCuenta(false); setMesa(null); setAviso(`Mesa ${mesa} cobrada: ${MXN(suma)}`);
          }} />}
      </div>
    );
  }

  return (
    <div style={caja}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <h2 style={{ fontFamily: FONT_DISPLAY, fontSize: 32, margin: 0, flex: 1 }}>Mesas</h2>
        {puedeConfigurar && <>
          <button style={boton(G.cardBg)} onClick={() => cambiarTotal(-1)} aria-label="Quitar mesa">−</button>
          <span style={{ fontSize: 13 }}>{total} mesas</span>
          <button style={boton(G.cardBg)} onClick={() => cambiarTotal(1)} aria-label="Agregar mesa">+</button>
        </>}
      </div>
      {aviso && <p role="status" style={{ color: "#1a7a40", fontWeight: 700 }}>{aviso}</p>}
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))" }}>
        {numeros.map(n => {
          const peds = activos.filter(p => mesaDe(p) === n);
          const listo = peds.some(p => p.estado === "listo");
          const suma = abiertos.filter(p => mesaDe(p) === n).reduce((s, p) => s + totalDe(p), 0);
          const fondo = listo ? "#1e8449" : peds.length ? G.dark : G.cardBg;
          return (
            <button key={n} id={`mesa-${n}`} onClick={() => { setMesa(n); setAviso(""); }} style={{ aspectRatio: "1",
              borderRadius: 20, cursor: "pointer", border: `2px solid ${peds.length ? G.gold : G.divider}`, background: fondo,
              color: peds.length ? "#fff" : G.dark, fontFamily: "inherit", display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center", gap: 2 }}>
              <span style={{ fontFamily: FONT_DISPLAY, fontSize: 42, fontWeight: 700, lineHeight: 1 }}>{n}</span>
              <span style={{ fontSize: 12, fontWeight: 700 }}>{listo ? "Listo para servir" : peds.length ? "Ocupada" : "Libre"}</span>
              {suma > 0 && <span style={{ fontSize: 13 }}>{MXN(suma)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Cuenta({ mesa, pedidos, suma, G, puedeCobrar, onClose, onCobrar }) {
  const { brand } = useTenantConfig();
  const [pago, setPago] = useState("efectivo");
  const [recibido, setRecibido] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const falta = pago === "efectivo" && recibido !== "" && Number(recibido) < suma;
  const articulos = pedidos.flatMap(p => p.articulos || []);

  const cobrar = async () => {
    if (!navigator.onLine) return setError("Sin conexión. No se cobró.");
    setBusy(true); setError("");
    try { await onCobrar(pago); }
    catch (e) { setError(`No se pudo cerrar la cuenta: ${e.code || e.message}`); setBusy(false); }
  };
  const boton = { width: "100%", padding: 13, borderRadius: 11, border: `1.5px solid ${G.gold}`, fontWeight: 700,
    fontSize: 15, cursor: "pointer", fontFamily: "inherit", background: G.cardBg, color: G.dark };

  return createPortal(
    <div className="cuenta-capa" style={{ position: "fixed", inset: 0, zIndex: 700, background: "rgba(10,10,10,.75)",
      overflowY: "auto", padding: 16, fontFamily: FONT_BODY }}>
      <style>{`@media print { body > *:not(.cuenta-capa) { display:none !important; }
        .cuenta-capa { position:static !important; background:none !important; padding:0 !important; }
        .cuenta-no-print { display:none !important; } }`}</style>
      <div role="dialog" aria-label={`Cuenta mesa ${mesa}`} style={{ maxWidth: 380, margin: "0 auto", background: G.offWhite, borderRadius: 18, padding: 20, color: G.dark }}>
        <p style={{ fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 700, textAlign: "center", margin: 0 }}>{brand?.nombre || "Shekinah"}</p>
        <p style={{ textAlign: "center", fontSize: 13, margin: "2px 0 12px" }}>
          Mesa {mesa} · {new Date().toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</p>
        {articulos.map((a, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0", borderBottom: `1px dashed ${G.divider}`, fontSize: 14 }}>
            <span>{a.cantidad || 1}× {a.nombre}</span><span>{MXN(a.subtotal)}</span>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", margin: "12px 0", fontWeight: 700, fontSize: 22 }}>
          <span>Total</span><span>{MXN(suma)}</span></div>
        <div className="cuenta-no-print" style={{ display: "grid", gap: 8 }}>
          <button style={boton} onClick={() => window.print()}>Imprimir cuenta</button>
          {puedeCobrar ? <>
            <div style={{ display: "flex", gap: 6 }}>
              {PAGOS.map(([v, l]) => <button key={v} onClick={() => setPago(v)} aria-pressed={pago === v}
                style={{ ...boton, padding: "9px 4px", fontSize: 12, background: pago === v ? G.gold : G.cardBg }}>{l}</button>)}
            </div>
            {pago === "efectivo" && <>
              <input type="number" min="0" value={recibido} onChange={e => setRecibido(e.target.value)} placeholder="Paga con (vacío = exacto)"
                style={{ padding: 12, borderRadius: 10, border: `1.5px solid ${G.divider}`, fontSize: 16, background: G.cardBg }} />
              {recibido !== "" && <strong style={{ color: falta ? "#c0392b" : "#1a7a40" }}>
                {falta ? `Faltan ${MXN(suma - Number(recibido))}` : `Cambio ${MXN(Number(recibido) - suma)}`}</strong>}
            </>}
            {error && <p role="alert" style={{ color: "#c0392b", margin: 0, fontWeight: 700 }}>{error}</p>}
            <button id="btn-cobrar-mesa" disabled={busy || falta} onClick={cobrar}
              style={{ ...boton, background: falta ? G.warmGray : G.gold }}>{busy ? "Cobrando…" : "Cobrar y cerrar mesa"}</button>
          </> : <p style={{ margin: 0, fontSize: 13, textAlign: "center", color: G.textSub }}>El cobro se registra en caja.</p>}
          <button style={{ ...boton, border: "none" }} onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>, document.body);
}
