import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Marca from "./Marca";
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
    const t = setInterval(() => setAhora(new Date()), 1000);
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

  const ORO = G.goldLight;
  const COLOR = { entrada: "#2ecc71", comida_inicio: "#f5a623", comida_fin: "#4aa3ff", salida: "#ff6b5e" };
  // Anillo de la comida: se llena conforme pasan los 30 minutos
  const van = j?.comidaInicio && !j.comidaFin ? minutosEntre(j.comidaInicio.creadoEn.toDate(), ahora) : null;
  const R = 52, LARGO = 2 * Math.PI * R;
  const iniciales = (n) => String(n || "").split(" ").filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join("");

  return createPortal(
    <div className="chk" role="dialog" aria-label="Checador">
      <style>{`
        .chk { position:fixed; inset:0; z-index:650; overflow-y:auto; padding:16px; display:flex; font-family:${FONT_BODY}; color:#fff;
          background:radial-gradient(circle at 20% 10%, ${G.gold}55, transparent 45%), radial-gradient(circle at 85% 90%, ${G.goldBg}88, transparent 50%), rgba(8,7,6,.96);
          animation:chkIn .25s ease; }
        .chk button { font-family:inherit; cursor:pointer; }
        .chk-card { width:100%; max-width:390px; margin:auto; text-align:center; }
        .chk-reloj { font-family:${FONT_DISPLAY}; font-size:68px; font-weight:700; line-height:1; margin:10px 0 2px; font-variant-numeric:tabular-nums;
          background:linear-gradient(135deg,${G.gold},${ORO},${G.gold}); -webkit-background-clip:text; background-clip:text; color:transparent; }
        .chk-reloj small { font-size:28px; }
        .chk-tecla { height:68px; border-radius:50%; width:68px; margin:0 auto; border:1.5px solid ${ORO}66; background:rgba(255,255,255,.06);
          color:#fff; font-size:25px; font-weight:600; transition:transform .12s, background .2s, box-shadow .2s; }
        .chk-tecla:hover:not(:disabled) { background:${ORO}33; box-shadow:0 0 22px ${ORO}55; }
        .chk-tecla:active:not(:disabled) { transform:scale(.9); background:${ORO}; color:#111; }
        .chk-tecla:disabled { opacity:.4; }
        .chk-punto { width:16px; height:16px; border-radius:50%; border:2px solid ${ORO}; transition:background .15s, transform .15s; }
        .chk-punto.on { background:${ORO}; transform:scale(1.25); box-shadow:0 0 12px ${ORO}; }
        .chk-accion { width:100%; padding:19px; border:none; border-radius:16px; font-size:18px; font-weight:700; color:#10100e; transition:transform .2s, filter .2s; }
        .chk-accion:hover:not(:disabled) { transform:translateY(-3px); filter:brightness(1.1); }
        @keyframes chkIn { from{opacity:0} to{opacity:1} }
        @media (prefers-reduced-motion: reduce) { .chk, .chk * { animation:none !important; transition:none !important; } }
      `}</style>
      <div className="chk-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Marca alto={46} />
          <button onClick={onClose} aria-label="Cerrar" style={{ width: 42, height: 42, borderRadius: "50%",
            border: `1px solid ${ORO}66`, background: "none", color: "#fff", fontSize: 18 }}>✕</button>
        </div>
        <p className="chk-reloj">{hora(ahora)}</p>
        <p style={{ margin: "0 0 18px", color: "#d9d0bf" }}>
          {ahora.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}</p>

        {aviso && <p role="status" style={{ background: "#2ecc71", color: "#08210f", fontWeight: 700,
          borderRadius: 14, padding: "12px 14px", margin: "0 0 14px" }}>{aviso}</p>}
        {error && <p role="alert" style={{ color: "#ff8a7a", fontWeight: 700, margin: "0 0 12px" }}>{error}</p>}

        {!empleado ? (
          <>
            <p style={{ margin: "0 0 12px", letterSpacing: 2, fontSize: 13, color: ORO }}>
              {busy ? "VERIFICANDO…" : listo ? "ESCRIBE TU PIN" : "CARGANDO…"}</p>
            <div style={{ display: "flex", justifyContent: "center", gap: 16, marginBottom: 20 }}>
              {[0,1,2,3].map(i => <span key={i} className={`chk-punto ${i < pin.length ? "on" : ""}`} />)}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, maxWidth: 280, margin: "0 auto" }}>
              {["1","2","3","4","5","6","7","8","9","C","0","⌫"].map(k => (
                <button key={k} className="chk-tecla" disabled={busy || !listo}
                  onClick={() => k === "C" ? setPin("") : k === "⌫" ? setPin(p => p.slice(0, -1)) : teclear(k)}>{k}</button>
              ))}
            </div>
            {enComida.length > 0 && (
              <div style={{ marginTop: 22, textAlign: "left", background: "rgba(255,255,255,.07)", borderRadius: 16, padding: "12px 16px" }}>
                <p style={{ margin: "0 0 8px", fontWeight: 700, color: ORO }}>En comida ahora</p>
                {enComida.map(({ regs, e }) => {
                  const m = minutosEntre(e.jornada.comidaInicio.creadoEn.toDate(), ahora);
                  const c = m > COMIDA_MIN ? "#ff6b5e" : "#f5a623";
                  return (
                    <div key={regs[0].empleadoId} style={{ marginBottom: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                        <span>{regs[0].empleadoNombre}</span>
                        <strong style={{ color: c }}>{m} de {COMIDA_MIN} min</strong>
                      </div>
                      <div style={{ height: 6, borderRadius: 4, background: "rgba(255,255,255,.12)" }}>
                        <div style={{ width: `${Math.min(100, m / COMIDA_MIN * 100)}%`, height: "100%", borderRadius: 4, background: c }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            <div style={{ width: 74, height: 74, borderRadius: "50%", margin: "0 auto 8px", display: "flex", alignItems: "center",
              justifyContent: "center", background: `linear-gradient(135deg,${G.gold},${ORO})`, color: "#111", fontSize: 26, fontWeight: 700 }}>
              {iniciales(empleado.nombre)}</div>
            <p style={{ margin: "0 0 12px", fontFamily: FONT_DISPLAY, fontSize: 32, fontWeight: 700 }}>{empleado.nombre}</p>

            {van !== null && (
              <svg width="130" height="130" viewBox="0 0 130 130" aria-label={`${van} de ${COMIDA_MIN} minutos de comida`}>
                <circle cx="65" cy="65" r={R} fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="11" />
                <circle cx="65" cy="65" r={R} fill="none" strokeWidth="11" strokeLinecap="round"
                  stroke={van > COMIDA_MIN ? "#ff6b5e" : "#f5a623"} strokeDasharray={LARGO}
                  strokeDashoffset={LARGO * (1 - Math.min(1, van / COMIDA_MIN))} transform="rotate(-90 65 65)" />
                <text x="65" y="68" textAnchor="middle" fill="#fff" fontSize="30" fontWeight="700">{van}</text>
                <text x="65" y="88" textAnchor="middle" fill="#d9d0bf" fontSize="12">min</text>
              </svg>
            )}

            <div style={{ margin: "8px 0 16px", background: "rgba(255,255,255,.07)", borderRadius: 16, padding: "12px 16px" }}>
              {!j && <p style={{ margin: 0, color: "#d9d0bf" }}>Sin entrada registrada.</p>}
              {j && [["entrada", j.entrada], ["comida_inicio", j.comidaInicio],
                ["comida_fin", j.comidaFin], ["salida", j.salida]].filter(x => x[1]).map(([t, r]) => (
                <div key={t} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0" }}>
                  <span><span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: COLOR[t], marginRight: 8 }} />{TIPOS[t]}</span>
                  <strong>{hora(r.creadoEn.toDate())}</strong>
                </div>
              ))}
              {info.estado === "comida" && <p style={{ margin: "10px 0 0", fontWeight: 700, color: ORO }}>
                Debes regresar a las {hora(new Date(j.comidaInicio.creadoEn.toDate().getTime() + COMIDA_MIN * 60000))}</p>}
              {j?.excesoComidaMin > 0 && <p style={{ margin: "10px 0 0", color: "#ff8a7a", fontWeight: 700 }}>
                Comida excedida por {j.excesoComidaMin} min</p>}
              {info.estado === "terminado" && <p style={{ margin: "10px 0 0" }}>Tu jornada de hoy ya está cerrada.</p>}
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              {info.acciones.map(tipo => (
                <button key={tipo} className="chk-accion" disabled={busy} onClick={() => marcar(tipo)} style={{ background: COLOR[tipo] }}>
                  {tipo === "comida_inicio" ? `Salir a comer (${COMIDA_MIN} min)` : `Marcar ${TIPOS[tipo].toLowerCase()}`}
                </button>
              ))}
              <button onClick={() => { setEmpleado(null); setError(""); }} style={{ background: "none", border: "none",
                color: "#d9d0bf", padding: 10, textDecoration: "underline" }}>Cambiar de empleado</button>
            </div>
          </>
        )}
      </div>
    </div>, document.body);
}
