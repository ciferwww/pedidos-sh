import { useEffect, useRef, useState } from "react";
import Checador from "./Checador";
import Marca from "./Marca";
import BotonSonido from "./BotonSonido";
import { onSnapshot, query, where, doc, updateDoc } from "firebase/firestore";
import { db, useTenant, useTenantConfig } from "./TenantContext";
import { OrderCard } from "./Admin";
import { FONT_DISPLAY, FONT_BODY } from "./Landing";

// ── KDS (Kitchen Display System) ──────────────────────────────────────
// Vista exclusiva para el rol "cocinero": solo tickets activos (nuevo /
// en_proceso), el más antiguo primero y abierto para leerlo sin tocar.
const ms = (p) => p.creadoEn?.toMillis?.() ?? Date.now();

export default function KDS({ empleado, onLogout, embebido = false }) {
  const [verChecador, setVerChecador] = useState(false);
  const { colRef, tenantId, playNewOrderBeep } = useTenant();
  const { colors: G } = useTenantConfig();
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const vistos = useRef(new Set());

  useEffect(() => {
    // Solo se descargan los tickets activos, no todo el historial
    const q = query(colRef("pedidos"), where("estado", "in", ["nuevo", "en_proceso"]));
    return onSnapshot(q, (snap) => {
      const activos = snap.docs
        .map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }))
        .sort((a, b) => ms(a) - ms(b));
      setPedidos(activos);
      setLoading(false);
      setError("");
    }, (e) => {
      console.error(e);
      setError(`Sin conexión con la base de datos (${e.code || "error"}). Recarga la página.`);
      setLoading(false);
    });
  }, [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Suena una vez por cada ticket que no se había visto
  useEffect(() => {
    const hayNuevo = pedidos.some(p => p.estado === "nuevo" && !vistos.current.has(p.id));
    pedidos.forEach(p => vistos.current.add(p.id));
    if (hayNuevo) playNewOrderBeep?.();
  }, [pedidos]); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarEstado = async (id, estado) => {
    try {
      await updateDoc(doc(db, "tenants", tenantId, "pedidos", id), { estado });
    } catch (e) {
      console.error(e);
      setError("No se pudo cambiar el estado del pedido.");
    }
  };

  const nuevos = pedidos.filter(p => p.estado === "nuevo").length;

  return (
    <div style={{ minHeight: embebido ? "auto" : "100vh", background: G.offWhite, fontFamily: FONT_BODY }}>
      {!embebido && (
      <div style={{ background: G.dark, borderBottom: `3px solid ${G.gold}`, padding: "10px 18px",
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, position: "sticky", top: 0, zIndex: 10 }}>
        <Marca alto={54} />
        <p style={{ color: "#FF8A65", fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 700, margin: 0 }}>Comandas</p>
        <span style={{ color: "#b9b0a0", fontSize: 13 }}>{empleado.nombre}</span>
        {nuevos > 0 && (
          <span style={{ background: "#c0392b", color: "#fff", borderRadius: 8,
            padding: "3px 12px", fontSize: 12, fontWeight: 700 }}>
            {nuevos} NUEVO{nuevos > 1 ? "S" : ""}
          </span>
        )}
        <BotonSonido style={{ marginLeft: "auto" }} />
        <button onClick={() => setVerChecador(true)} style={{ background: G.gold, border: "none",
          borderRadius: 8, color: G.dark, padding: "7px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          Checador
        </button>
        <button id="btn-logout-kds" onClick={onLogout} style={{ background: "none",
          border: "1px solid #34302a", borderRadius: 8, color: "#b9b0a0", padding: "6px 14px",
          fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
          Salir
        </button>
      </div>
      )}
      {verChecador && <Checador G={G} onClose={() => setVerChecador(false)} />}

      {error && <p role="alert" style={{ margin: 16, color: "#c0392b", fontWeight: 700 }}>{error}</p>}
      {loading && <p style={{ textAlign: "center", color: G.textSub, padding: 40 }}>Cargando tickets…</p>}
      {!loading && !error && pedidos.length === 0 && (
        <p style={{ textAlign: "center", color: G.textSub, padding: 60, fontFamily: FONT_DISPLAY, fontSize: 24 }}>
          No hay tickets pendientes</p>
      )}
      <div style={{ padding: 16, display: "grid", gap: 12, alignItems: "start",
        gridTemplateColumns: "repeat(auto-fill,minmax(min(360px,100%),1fr))" }}>
        {pedidos.map(p => (
          <OrderCard key={p.id} pedido={p} onChangeEstado={cambiarEstado} G={G} abierto />
        ))}
      </div>
    </div>
  );
}
