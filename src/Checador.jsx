import { useEffect, useState } from "react";
import { onSnapshot, query, where, getDocs, addDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { useTenant } from "./TenantContext";
import { FONT_DISPLAY, FONT_BODY } from "./Landing";
import { COMIDA_MIN, TIPOS, estadoActual, minutosEntre } from "./asistencia";
import { camposPeriodo } from "./pedidos";

const hora = (d) => d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

// Checador dentro del punto de venta: PIN, y solo se muestran las marcas válidas.
export default function Checador({ G, onClose }) {
  const { colRef, tenantId } = useTenant();
  const [registros, setRegistros] = useState([]);
  const [listo, setListo] = useState(false);
  const [pin, setPin] = useState("");
  const [empleado, setEmpleado] = useState(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [busy, setBusy] = useState(false);
  const [ahora, setAhora] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const desde = Timestamp.fromDate(new Date(Date.now() - 24 * 3600 * 1000));
    return onSnapshot(
      query(colRef("asistencia"), where("creadoEn", ">=", desde)),
      (snap) => {
        setRegistros(snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })));
        setListo(true);
      },
      () => setError("No se pudo leer la asistencia.")
    );
  }, [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const buscar = async (codigo) => {
    setBusy(true);
    try {
      const snap = await getDocs(colRef("empleados"));
      const iguales = snap.docs.filter(d => String(d.data().pin ?? "").trim() === codigo);
      if (!iguales.length) setError("PIN incorrecto");
      else if (iguales.length > 1) setError("Hay dos empleados con ese PIN. Pide al jefe que lo cambie.");
      else {
        const data = iguales[0].data();
        setEmpleado({ id: iguales[0].id, ...data, nombre: String(data.nombre || "").trim() });
      }
    } catch (e) {
      console.error(e);
      setError(`Error con la base de datos: ${e.code || e.message}`);
    }
    setPin("");
    setBusy(false);
  };

  const teclear = (d) => {
    if (busy || pin.length >= 4) return;
    setError(""); setAviso("");
    const nuevo = pin + d;
    setPin(nuevo);
    if (nuevo.length === 4) buscar(nuevo);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (!empleado && /^\d$/.test(e.key)) teclear(e.key);
      else if (!empleado && e.key === "Backspace") setPin(p => p.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const marcar = async (tipo) => {
    if (busy) return;
    if (!navigator.onLine) { setError("Sin conexión. No se registró nada."); return; }
    setBusy(true);
    try {
      await addDoc(colRef("asistencia"), {
        empleadoId: empleado.id, empleadoNombre: empleado.nombre, tipo,
        creadoEn: serverTimestamp(), semanaKey: camposPeriodo().semanaKey, origen: "pos",
      });
      setAviso(`${empleado.nombre}: ${TIPOS[tipo].toLowerCase()} a las ${hora(new Date())}`);
      setEmpleado(null);
    } catch (e) {
      console.error(e);
      setError("No se pudo registrar.");
    }
    setBusy(false);
  };

  const porEmpleado = {};
  registros.forEach(r => (porEmpleado[r.empleadoId] ||= []).push(r));
  const enComida = Object.values(porEmpleado)
    .map(regs => ({ regs, e: estadoActual(regs, ahora) }))
    .filter(x => x.e.estado === "comida");
  const info = empleado ? estadoActual(porEmpleado[empleado.id] || [], ahora) : null;
  const j = info?.jornada;

  const boton = {
    padding: "14px 0", borderRadius: 12, border: `1.5px solid ${G.divider}`, background: "#fff",
    color: G.dark, fontSize: 18, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 600, background: "rgba(10,10,10,.75)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: FONT_BODY }}>
      <div style={{ background: G.offWhite, borderRadius: 20, width: "100%", maxWidth: 360,
        maxHeight: "92vh", overflowY: "auto" }}>
        <div style={{ background: G.dark, borderBottom: `3px solid ${G.gold}`, padding: "14px 18px",
          display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <p style={{ margin: 0, color: G.goldLight, fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700 }}>
            Checador · {hora(ahora)}</p>
          <button onClick={onClose} aria-label="Cerrar" style={{ background: "none", border: "none",
            color: "#ccc", fontSize: 18, cursor: "pointer" }}>✕</button>
        </div>

        <div style={{ padding: 18 }}>
          {aviso && <p role="status" style={{ background: "#eafaf1", color: "#1a7a40", fontWeight: 700,
            borderRadius: 10, padding: "9px 12px", fontSize: 13, margin: "0 0 12px" }}>{aviso}</p>}
          {error && <p role="alert" style={{ color: "#c0392b", fontWeight: 700, fontSize: 13,
            margin: "0 0 12px" }}>{error}</p>}

          {!empleado ? (
            <>
              <p style={{ textAlign: "center", color: G.textSub, margin: "0 0 10px", fontSize: 13 }}>
                {busy ? "Verificando…" : listo ? "Escribe tu PIN" : "Cargando…"}</p>
              <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 14 }}>
                {[0,1,2,3].map(i => <span key={i} style={{ width: 14, height: 14, borderRadius: "50%",
                  border: `2px solid ${G.gold}`, background: i < pin.length ? G.gold : "transparent" }} />)}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                {["1","2","3","4","5","6","7","8","9","C","0","⌫"].map(k => (
                  <button key={k} disabled={busy || !listo} style={boton}
                    onClick={() => k === "C" ? setPin("") : k === "⌫" ? setPin(p => p.slice(0, -1)) : teclear(k)}>
                    {k}</button>
                ))}
              </div>
              {enComida.length > 0 && (
                <div style={{ marginTop: 16, borderTop: `1px solid ${G.divider}`, paddingTop: 10 }}>
                  <p style={{ margin: "0 0 6px", fontWeight: 700, fontSize: 13, color: G.dark }}>En comida ahora</p>
                  {enComida.map(({ regs, e }) => {
                    const van = minutosEntre(e.jornada.comidaInicio.creadoEn.toDate(), ahora);
                    return (
                      <div key={regs[0].empleadoId} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                        <span style={{ color: G.textSub }}>{regs[0].empleadoNombre}</span>
                        <span style={{ fontWeight: 700, color: van > COMIDA_MIN ? "#c0392b" : G.dark }}>
                          {van} de {COMIDA_MIN} min</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <>
              <p style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 700, color: G.dark }}>
                {empleado.nombre}</p>
              <div style={{ margin: "8px 0 14px", fontSize: 13, color: G.textSub }}>
                {!j && <p style={{ margin: 0 }}>Sin entrada registrada.</p>}
                {j && [["entrada", j.entrada], ["comida_inicio", j.comidaInicio],
                  ["comida_fin", j.comidaFin], ["salida", j.salida]].filter(x => x[1]).map(([t, r]) => (
                  <div key={t} style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{TIPOS[t]}</span><strong>{hora(r.creadoEn.toDate())}</strong>
                  </div>
                ))}
                {info.estado === "comida" && (
                  <p style={{ margin: "8px 0 0", fontWeight: 700, color: G.dark }}>
                    Debes regresar a las {hora(new Date(j.comidaInicio.creadoEn.toDate().getTime() + COMIDA_MIN * 60000))}
                  </p>
                )}
                {j?.excesoComidaMin > 0 && <p style={{ margin: "8px 0 0", color: "#c0392b", fontWeight: 700 }}>
                  Comida excedida por {j.excesoComidaMin} min</p>}
                {info.estado === "terminado" && <p style={{ margin: "8px 0 0" }}>Tu jornada de hoy ya está cerrada.</p>}
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {info.acciones.map((tipo, i) => (
                  <button key={tipo} disabled={busy} onClick={() => marcar(tipo)} style={{ ...boton, fontSize: 15,
                    background: i === 0 ? G.gold : "#fff", borderColor: G.gold }}>
                    {tipo === "comida_inicio" ? `Salir a comer (${COMIDA_MIN} min)` : `Marcar ${TIPOS[tipo].toLowerCase()}`}
                  </button>
                ))}
                <button onClick={() => { setEmpleado(null); setError(""); }}
                  style={{ ...boton, fontSize: 13, background: "transparent" }}>Cambiar de empleado</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
