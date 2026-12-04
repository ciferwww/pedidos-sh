import { useState, useEffect } from "react";
import { useTenantConfig } from "./TenantContext";
import Credenciales from "./Credenciales";
import { FONT_DISPLAY, FONT_BODY, useLogo, useImgOk } from "./Landing";

// ── AdminLogin ───────────────────────────────────────────────────────
// Nombre, apellido y contraseña. Devuelve el empleado vía onLogin.
export default function AdminLogin({ onLogin, G }) {
  const { brand } = useTenantConfig();
  const logo = useImgOk(useLogo());
  const [ahora, setAhora] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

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
          <p style={{ margin: "0 0 20px", color: G.textSub, fontSize: 14 }}>Entra con tu nombre, apellido y contraseña.</p>
          <Credenciales onOk={onLogin} />
        </div>
      </main>
    </div>
  );
}
