import { useState, useEffect } from "react";
import { getDocs } from "firebase/firestore";
import { useTenant, useTenantConfig } from "./TenantContext";
import { FONT_DISPLAY, FONT_BODY, useLogo, useImgOk } from "./Landing";

// ── AdminLogin ───────────────────────────────────────────────────────
// Nombre + PIN de 4 dígitos. Si coinciden devuelve el empleado vía onLogin.
const normalize = (s) =>
  (s || "").trim().replace(/\s+/g, " ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export default function AdminLogin({ onLogin, G }) {
  const { colRef, unlockAudio } = useTenant();
  const { brand } = useTenantConfig();
  const logo = useImgOk(useLogo());
  const [nombre, setNombre] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [ahora, setAhora] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  const validar = async (codigo) => {
    setChecking(true);
    try {
      const snap = await getDocs(colRef("empleados"));
      if (snap.empty) {
        setError("No hay empleados registrados para este restaurante.");
        setPin(""); setChecking(false);
        return;
      }
      // Se ignoran espacios sobrantes y da igual si el PIN se guardó como número
      const doc = snap.docs.find(d => String(d.data().pin ?? "").trim() === codigo
        && normalize(d.data().nombre) === normalize(nombre));
      if (doc) {
        unlockAudio();
        onLogin({ id: doc.id, ...doc.data() });
        return;
      }
      setError("Nombre o PIN incorrecto");
    } catch (e) {
      console.error("[AdminLogin] error validando PIN:", e);
      setError(`Error con la base de datos: ${e.code || e.message}`);
    }
    setPin("");
    setChecking(false);
  };

  const press = (d) => {
    if (checking || pin.length >= 4) return;
    if (!nombre.trim()) { setError("Escribe tu nombre primero"); return; }
    setError("");
    const nuevo = pin + d;
    setPin(nuevo);
    if (nuevo.length === 4) validar(nuevo);
  };
  const del = () => { if (!checking) { setError(""); setPin(p => p.slice(0, -1)); } };

  // Teclado físico (fuera del campo de nombre)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === "INPUT") return;
      if (/^\d$/.test(e.key)) press(e.key);
      if (e.key === "Backspace") del();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const negocio = brand?.nombre || "Shekinah";

  return (
    <div className="lg">
      <style>{`
        .lg { min-height:100vh; display:grid; grid-template-columns:1.1fr 1fr; font-family:${FONT_BODY}; background:${G.offWhite}; }
        .lg button, .lg input { font-family:inherit; }
        .lg-brand { background:radial-gradient(circle at 30% 20%, ${G.gold}40, transparent 55%), radial-gradient(circle at 80% 90%, ${G.goldBg}55, transparent 55%), ${G.dark};
          color:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:40px; border-right:4px solid ${G.gold}; }
        .lg-brand img { width:min(260px,70%); height:auto; }
        .lg-name { font-family:${FONT_DISPLAY}; font-size:clamp(40px,6vw,68px); font-weight:700; color:${G.goldLight}; margin:0; }
        .lg-clock { font-family:${FONT_DISPLAY}; font-size:48px; font-weight:600; margin:36px 0 0; }
        .lg-date::first-letter { text-transform:uppercase; }
        .lg-main { display:flex; align-items:center; justify-content:center; padding:24px; }
        .lg-form { width:100%; max-width:340px; }
        .lg-input { width:100%; box-sizing:border-box; padding:13px 14px; border-radius:12px; border:1.5px solid ${G.divider}; background:${G.cardBg}; color:${G.dark}; font-size:16px; outline:none; }
        .lg-input:focus { border-color:${G.gold}; box-shadow:0 0 0 3px ${G.gold}33; }
        .lg-key { padding:15px 0; border-radius:14px; border:1.5px solid ${G.divider}; background:${G.cardBg}; color:${G.dark}; font-size:21px; font-weight:600; cursor:pointer; transition:background .15s, transform .1s; }
        .lg-key:hover:not(:disabled) { background:${G.warmGray}; border-color:${G.gold}; }
        .lg-key:active:not(:disabled) { transform:scale(.95); background:${G.gold}; }
        .lg-key:focus-visible { outline:2px solid ${G.gold}; outline-offset:2px; }
        .lg-key:disabled { opacity:.5; cursor:wait; }
        @media (max-width:760px) {
          .lg { grid-template-columns:1fr; grid-template-rows:auto 1fr; }
          .lg-brand { padding:22px; border-right:none; border-bottom:4px solid ${G.gold}; }
          .lg-brand img { width:130px; }
          .lg-clock { display:none; }
        }
      `}</style>

      <div className="lg-brand">
        {logo ? <img src={logo} alt={negocio} /> : <p className="lg-name">{negocio}</p>}
        <p className="lg-clock">{ahora.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}</p>
        <p className="lg-date" style={{ margin: "4px 0 0", color: "#c9c2b4" }}>
          {ahora.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>

      <main className="lg-main">
        <div className="lg-form">
          <h1 style={{ fontFamily: FONT_DISPLAY, fontSize: 36, margin: "0 0 2px", color: G.dark }}>Acceso de personal</h1>
          <p style={{ margin: "0 0 20px", color: G.textSub, fontSize: 14 }}>Escribe tu nombre y marca tu PIN.</p>
          <label htmlFor="login-nombre" style={{ display: "block", fontWeight: 600, fontSize: 14, marginBottom: 6, color: G.dark }}>Nombre</label>
          <input id="login-nombre" className="lg-input" value={nombre} disabled={checking} autoComplete="off"
            onChange={e => { setNombre(e.target.value); setError(""); setPin(""); }}
            onKeyDown={e => e.key === "Enter" && e.target.blur()} placeholder="Tu nombre" />
          <div style={{ display: "flex", justifyContent: "center", gap: 14, margin: "20px 0 8px" }}>
            {[0,1,2,3].map(i => (
              <span key={i} style={{ width: 15, height: 15, borderRadius: "50%",
                border: `2px solid ${error ? "#c0392b" : G.gold}`, background: i < pin.length ? G.gold : "transparent" }} />
            ))}
          </div>
          <p role="alert" style={{ minHeight: 20, textAlign: "center", color: error ? "#c0392b" : G.textSub, fontSize: 13, margin: "0 0 10px" }}>
            {error || (checking ? "Verificando…" : "")}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
            {["1","2","3","4","5","6","7","8","9","C","0","⌫"].map(k => (
              <button key={k} id={`pin-key-${k}`} className="lg-key" disabled={checking}
                aria-label={k === "C" ? "Limpiar" : k === "⌫" ? "Borrar" : k}
                onClick={() => k === "C" ? (setPin(""), setError("")) : k === "⌫" ? del() : press(k)}>{k}</button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
