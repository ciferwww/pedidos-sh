import { useState, useEffect, useMemo } from "react";
import {
  onSnapshot, doc, setDoc, addDoc, updateDoc, deleteDoc,
  query, orderBy, where, getDocs, serverTimestamp, Timestamp, getDoc, deleteField,
} from "firebase/firestore";
import { db, useTenant, useTenantConfig } from "./TenantContext";
import { COMIDA_MIN, TIPOS, jornadasDe } from "./asistencia";
import { FONT_DISPLAY, FONT_BODY } from "./Landing";
import { etiquetaRol } from "./roles";
import { MIN_CLAVE, crearClave, normalizar, nombreCompleto } from "./accesos";

// ── Constantes ────────────────────────────────────────────────────────
const ROLES_DISPONIBLES = ["cajero", "cocinero", "jefe_cocina", "mesero", "contadora", "repartidor", "limpieza", "jefe"];
const DIAS_ABREV = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"];
const HORAS_SEMANA_BASE = 48; // 6 días trabajados + día de descanso
const TARIFA_HORA_EXTRA_BASE = 50; // $50 MXN base por hora extra
const TOLERANCIA_PUNTUALIDAD_MIN = 5;

const ROL_BADGE = {
  jefe:       { bg: "#fdf5e4", color: "#8a5a2b" },
  cajero:     { bg: "#eef4ff", color: "#1d5fa7" },
  cocinero:   { bg: "#fdecea", color: "#b03a2e" },
  mesero:     { bg: "#eafaf1", color: "#1e8449" },
  jefe_cocina:{ bg: "#fef0e0", color: "#a0522d" },
  contadora:  { bg: "#efe8fb", color: "#5b3a9b" },
  repartidor: { bg: "#f4ecf7", color: "#6c3483" },
  limpieza:   { bg: "#f2f3f4", color: "#566573" },
};

function minutosDeHora(hhmm = "08:00") {
  const [h, m] = String(hhmm).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function iniciales(nombre = "") {
  const p = String(nombre).trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "?";
  return (p[0][0] + (p[1]?.[0] || "")).toUpperCase();
}

// Devuelve el lunes de la semana de la fecha dada
function lunesDe(d = new Date()) {
  const x = new Date(d);
  const dia = x.getDay() === 0 ? 6 : x.getDay() - 1;
  x.setDate(x.getDate() - dia);
  x.setHours(0, 0, 0, 0);
  return x;
}

function fmt(d) {
  return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtHora(d) {
  return d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
}

function semanaKey(lunes) {
  return lunes.toISOString().slice(0, 10); // "YYYY-MM-DD"
}

const MXN = (n) => `$${(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ── Componentes compartidos ───────────────────────────────────────────
function Avatar({ G, nombre, size = 36 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%", flexShrink: 0,
      background: G.dark, color: G.goldLight, border: `1.5px solid ${G.gold}`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: Math.round(size * 0.44),
      letterSpacing: .5,
    }}>
      {iniciales(nombre)}
    </div>
  );
}

function RolBadge({ rol }) {
  const s = ROL_BADGE[rol] || { bg: "#f2f3f4", color: "#555" };
  return (
    <span style={{
      display: "inline-block", background: s.bg, color: s.color,
      borderRadius: 999, padding: "2px 9px", fontSize: 10.5, fontWeight: 800,
      letterSpacing: .3,
    }}>{etiquetaRol(rol)}</span>
  );
}

function Label({ G, children }) {
  return (
    <p style={{ color: G.textSub, fontSize: 10.5, fontWeight: 800, letterSpacing: .8, margin: "0 0 6px", textTransform: "uppercase" }}>
      {children}
    </p>
  );
}

function Input({ G, className = "", ...props }) {
  return (
    <input
      {...props}
      className={`nom-input ${className}`}
      style={{
        width: "100%", boxSizing: "border-box", padding: "10px 12px",
        borderRadius: 10, border: `1.5px solid ${G.divider}`,
        fontSize: 13.5, fontFamily: "inherit", background: G.cardBg,
        color: G.dark, outline: "none", ...props.style,
      }}
    />
  );
}

function Card({ G, children, style, className = "", ...props }) {
  return (
    <div {...props} className={`nom-card ${className}`} style={{
      background: G.cardBg, borderRadius: 16, padding: "18px 20px",
      border: `1px solid ${G.divider}`, boxShadow: "0 4px 18px rgba(10,10,10,.04)", ...style,
    }}>
      {children}
    </div>
  );
}

function Btn({ G, variant = "primary", children, style, className = "", ...props }) {
  const base = {
    padding: "10px 18px", borderRadius: 10, border: "none",
    fontWeight: 800, fontSize: 13, cursor: props.disabled ? "not-allowed" : "pointer",
    fontFamily: "inherit", opacity: props.disabled ? .6 : 1,
  };
  const variants = {
    primary: { background: `linear-gradient(135deg, ${G.gold}, ${G.goldLight})`, color: G.dark, boxShadow: `0 4px 14px ${G.gold}44` },
    danger:  { background: "#c0392b", color: "#fff" },
    ghost:   { background: G.cardBg, border: `1.5px solid ${G.divider}`, color: G.dark },
    green:   { background: "#27ae60", color: "#fff", boxShadow: "0 4px 14px rgba(39,174,96,.3)" },
  };
  return <button className={`nom-btn ${className}`} style={{ ...base, ...variants[variant], ...style }} {...props}>{children}</button>;
}

function KpiBox({ G, label, value, sub, accent }) {
  return (
    <div className="nom-kpi" style={{
      background: G.cardBg, borderRadius: 14, padding: "14px 16px",
      border: `1px solid ${G.divider}`, borderTop: `3px solid ${accent || G.gold}`,
      boxShadow: "0 4px 14px rgba(10,10,10,.04)",
    }}>
      <p style={{ margin: 0, fontSize: 10.5, fontWeight: 800, color: G.textSub, letterSpacing: .7, textTransform: "uppercase" }}>
        {label}
      </p>
      <p style={{ margin: "5px 0 2px", fontFamily: FONT_DISPLAY, fontSize: 28, fontWeight: 700, color: G.dark, lineHeight: 1.05 }}>
        {value}
      </p>
      {sub && <p style={{ margin: 0, fontSize: 11.5, color: G.textSub }}>{sub}</p>}
    </div>
  );
}

// ── Vista principal ───────────────────────────────────────────────────
// sinEmpleados: la contadora no puede cambiar puestos ni PIN
export default function NominaPanel({ sinEmpleados = false }) {
  const { colRef, tenantId } = useTenant();
  const { colors: G } = useTenantConfig();

  const [subTab, setSubTab] = useState(sinEmpleados ? "nomina" : "empleados"); // empleados | asistencia | adelantos | nomina
  const [empleados, setEmpleados] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(
      query(colRef("empleados"), orderBy("nombre")),
      snap => {
        setEmpleados(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      () => setLoading(false)
    );
    return unsub;
  }, [tenantId]); // eslint-disable-line

  const SUB_TABS = [
    { key: "empleados",  label: "Empleados",  badge: empleados.length },
    { key: "asistencia", label: "Asistencia" },
    { key: "adelantos",  label: "Adelantos" },
    { key: "nomina",     label: "Nómina" },
  ].filter(t => !(sinEmpleados && t.key === "empleados"));

  const nominaBaseSemanal = useMemo(
    () => empleados.reduce((s, e) => s + (Number(e.sueldoBase) || 0), 0),
    [empleados]
  );

  const nomCss = `
    .nom-root { font-family:${FONT_BODY}; color:${G.dark}; padding:20px 18px 80px; max-width:1220px; margin:0 auto; }
    .nom-fade { animation:nomFade .28s cubic-bezier(.2,.7,.2,1) both; }
    .nom-btn { transition:transform .18s, filter .18s, box-shadow .18s; }
    .nom-btn:hover:not(:disabled) { transform:translateY(-1px); filter:brightness(1.04); }
    .nom-btn:active:not(:disabled) { transform:scale(.97); }
    .nom-input { transition:border-color .2s, box-shadow .2s; }
    .nom-input:focus { border-color:${G.gold} !important; box-shadow:0 0 0 3px ${G.gold}2e !important; }
    .nom-emp-card { transition:transform .22s, border-color .22s, box-shadow .22s; }
    .nom-emp-card:hover { transform:translateY(-2px); border-color:${G.gold} !important; box-shadow:0 10px 26px rgba(10,10,10,.08) !important; }
    .nom-kpi { transition:transform .2s, box-shadow .2s; }
    .nom-kpi:hover { transform:translateY(-2px); box-shadow:0 10px 24px rgba(10,10,10,.08); }
    .nom-row { transition:background .15s; }
    .nom-row:hover { background:${G.offWhite} !important; }
    .nom-grid-2 { display:grid; grid-template-columns:1fr 1.4fr; gap:18px; align-items:start; }
    .nom-grid-adel { display:grid; grid-template-columns:1fr 1.55fr; gap:18px; align-items:start; }
    @keyframes nomFade { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:none} }
    @media (max-width:860px) {
      .nom-grid-2, .nom-grid-adel { grid-template-columns:1fr; }
    }
  `;

  if (loading) return <p style={{ padding: 48, color: G.textSub, textAlign: "center", fontFamily: FONT_BODY }}>Cargando módulo de nómina…</p>;

  return (
    <div className="nom-root">
      <style>{nomCss}</style>

      {/* Encabezado ejecutivo + sub-navegación */}
      <div style={{
        background: G.dark, borderRadius: 18, padding: "18px 20px", marginBottom: 20,
        borderBottom: `3px solid ${G.gold}`, position: "relative", overflow: "hidden",
        boxShadow: "0 12px 30px rgba(10,10,10,.16)",
      }}>
        <div style={{
          position: "absolute", width: 240, height: 240, borderRadius: "50%",
          background: "rgba(226,188,126,.14)", filter: "blur(55px)", top: -110, right: -50, pointerEvents: "none",
        }} />

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14, position: "relative" }}>
          <div>
            <h2 style={{ color: G.goldLight, fontFamily: FONT_DISPLAY, margin: 0, fontSize: 30, fontWeight: 700, lineHeight: 1.05 }}>
              Personal y Nómina
            </h2>
            <p style={{ color: "#c4baa5", fontSize: 12.5, margin: "4px 0 0" }}>
              {empleados.length} {empleados.length === 1 ? "empleado activo" : "empleados activos"} · Base semanal {MXN(nominaBaseSemanal)}
            </p>
          </div>

          {/* Sub-tabs */}
          <div style={{
            display: "flex", gap: 4, flexWrap: "wrap",
            background: "rgba(255,255,255,.08)", borderRadius: 12, padding: 4,
            border: "1px solid rgba(255,255,255,.14)",
          }}>
            {SUB_TABS.map(t => {
              const on = subTab === t.key;
              return (
                <button key={t.key} onClick={() => setSubTab(t.key)} style={{
                  padding: "8px 16px", borderRadius: 9, border: "none", cursor: "pointer",
                  fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", transition: "all .18s",
                  background: on ? G.gold : "transparent",
                  color: on ? G.dark : "#ece8df",
                  display: "inline-flex", alignItems: "center", gap: 6,
                }}>
                  {t.label}
                  {t.badge != null && (
                    <span style={{
                      background: on ? "rgba(10,10,10,.14)" : "rgba(255,255,255,.14)",
                      color: on ? G.dark : G.goldLight,
                      borderRadius: 999, padding: "1px 7px", fontSize: 10.5, fontWeight: 800,
                    }}>{t.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div key={subTab} className="nom-fade">
        {subTab === "empleados"  && <TabEmpleados G={G} colRef={colRef} tenantId={tenantId} empleados={empleados} />}
        {subTab === "asistencia" && <TabAsistencia G={G} colRef={colRef} tenantId={tenantId} empleados={empleados} />}
        {subTab === "adelantos"  && <TabAdelantos G={G} colRef={colRef} tenantId={tenantId} empleados={empleados} />}
        {subTab === "nomina"     && <TabNomina G={G} colRef={colRef} tenantId={tenantId} empleados={empleados} />}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// TAB: EMPLEADOS
// ══════════════════════════════════════════════════════════════════════
function TabEmpleados({ G, colRef, tenantId, empleados }) {
  const [selected, setSelected] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [rolFiltro, setRolFiltro] = useState("todos");

  const filtrados = empleados.filter(e => {
    const matchRol = rolFiltro === "todos" || e.rol === rolFiltro;
    const q = busqueda.trim().toLowerCase();
    const matchQ = !q || nombreCompleto(e).toLowerCase().includes(q) || (e.rol || "").toLowerCase().includes(q);
    return matchRol && matchQ;
  });

  const mostrarPanel = Boolean(selected || showForm);

  return (
    <div className={mostrarPanel ? "nom-grid-2" : ""}>
      {/* Lista */}
      <div>
        <Card G={G} style={{ padding: "14px 16px", marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
            <Input
              G={G}
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder="Buscar empleado por nombre o puesto…"
              style={{ flex: "1 1 200px", width: "auto", background: G.offWhite }}
            />
            <Btn G={G} onClick={() => { setSelected(null); setShowForm(true); }}>+ Nuevo empleado</Btn>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {["todos", ...ROLES_DISPONIBLES].map(r => (
              <button key={r} onClick={() => setRolFiltro(r)} style={{
                padding: "5px 12px", borderRadius: 999, cursor: "pointer", fontSize: 11.5, fontWeight: 700,
                transition: "all .15s", fontFamily: "inherit",
                border: `1.5px solid ${rolFiltro === r ? G.gold : G.divider}`,
                background: rolFiltro === r ? G.gold : G.cardBg,
                color: rolFiltro === r ? G.dark : G.textSub,
              }}>{r === "todos" ? "Todos" : etiquetaRol(r)}</button>
            ))}
          </div>
        </Card>

        {empleados.length === 0 && !showForm && (
          <Card G={G} style={{ textAlign: "center", padding: 48 }}>
            <p style={{ color: G.dark, fontFamily: FONT_DISPLAY, fontSize: 24, margin: "0 0 6px" }}>Sin empleados todavía</p>
            <p style={{ color: G.textSub, fontSize: 13, margin: 0 }}>Agrega a tu equipo para llevar asistencia, adelantos y nómina.</p>
          </Card>
        )}

        {empleados.length > 0 && filtrados.length === 0 && (
          <Card G={G} style={{ textAlign: "center", padding: 34 }}>
            <p style={{ color: G.textSub, margin: 0 }}>No hay empleados que coincidan con tu filtro.</p>
          </Card>
        )}

        <div style={{
          display: "grid",
          gridTemplateColumns: mostrarPanel ? "1fr" : "repeat(auto-fill, minmax(min(320px, 100%), 1fr))",
          gap: 10,
        }}>
          {filtrados.map(e => {
            const bonPun = e.bonoPuntualidad ?? e.bonoAsistencia ?? 0;
            const bonPro = e.bonoProduccion ?? e.bonoProductividad ?? 0;
            const isSel = selected?.id === e.id;
            return (
              <Card G={G} key={e.id} className="nom-emp-card" style={{
                padding: "15px 17px", cursor: "pointer",
                border: `1.5px solid ${isSel ? G.gold : G.divider}`,
                background: isSel ? "#fffdf6" : G.cardBg,
              }} onClick={() => { setSelected(e); setShowForm(false); }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <Avatar G={G} nombre={e.nombre} size={42} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontWeight: 800, color: G.dark, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {nombreCompleto(e)}
                    </p>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginTop: 4 }}>
                      <RolBadge rol={e.rol} />
                      <span style={{ fontSize: 11, color: G.textSub }}>
                        {e.horaEntrada || "08:00"} – {e.horaSalida || "17:00"}
                      </span>
                    </div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <p style={{ margin: 0, color: G.goldBg, fontWeight: 700, fontSize: 22, fontFamily: FONT_DISPLAY, lineHeight: 1 }}>
                      {MXN(e.sueldoBase || 0)}
                    </p>
                    <p style={{ margin: "3px 0 0", color: G.textSub, fontSize: 10 }}>base / semana</p>
                  </div>
                </div>

                <div style={{
                  display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12, paddingTop: 10,
                  borderTop: `1px solid ${G.divider}88`, alignItems: "center",
                }}>
                  {e.diasDescanso?.length > 0 && (
                    <span style={{ background: G.warmGray, color: G.dark, borderRadius: 7, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                      Descanso: {(e.diasDescanso || []).map(d => DIAS_ABREV[d]).join(", ")}
                    </span>
                  )}
                  {bonPun > 0 && (
                    <span style={{ background: "#eafaf1", color: "#1e8449", borderRadius: 7, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                      Puntualidad {MXN(bonPun)}
                    </span>
                  )}
                  {bonPro > 0 && (
                    <span style={{ background: "#eef4ff", color: "#1d5fa7", borderRadius: 7, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>
                      Producción {MXN(bonPro)}
                    </span>
                  )}
                  <span style={{ marginLeft: "auto", color: G.textSub, fontSize: 11, fontWeight: 700 }}>Editar →</span>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Panel lateral crear / editar */}
      {mostrarPanel && (
        <div>
          <EmpleadoForm
            G={G} colRef={colRef} tenantId={tenantId}
            key={selected?.id || "nuevo"}
            empleado={selected}
            empleados={empleados}
            onDone={() => { setSelected(null); setShowForm(false); }}
          />
        </div>
      )}
    </div>
  );
}

function EmpleadoForm({ G, colRef, tenantId, empleado, empleados, onDone }) {
  const [nombre, setNombre]         = useState(empleado?.nombre || "");
  const [apellido, setApellido]     = useState(empleado?.apellido || "");
  const [clave, setClave]           = useState("");
  const [verClave, setVerClave]     = useState(false);
  const [rol, setRol]               = useState(empleado?.rol || "cajero");
  const [sueldoBase, setSueldo]     = useState(String(empleado?.sueldoBase || ""));
  const [horaEntrada, setHE]        = useState(empleado?.horaEntrada || "08:00");
  const [horaSalida, setHS]         = useState(empleado?.horaSalida || "17:00");
  const [diasDescanso, setDD]       = useState(empleado?.diasDescanso || [6]);
  const [bonoPuntualidad, setBonPun] = useState(String(empleado?.bonoPuntualidad ?? empleado?.bonoAsistencia ?? ""));
  const [bonoProduccion, setBonPro]   = useState(String(empleado?.bonoProduccion ?? empleado?.bonoProductividad ?? ""));
  const [saving, setSaving]         = useState(false);
  const [deleting, setDeleting]     = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const toggleDescanso = (idx) => {
    setDD(prev => prev.includes(idx) ? prev.filter(d => d !== idx) : [...prev, idx]);
  };

  const guardar = async () => {
    if (!nombre.trim()) { alert("El nombre es obligatorio."); return; }
    if (!apellido.trim()) { alert("El apellido es obligatorio."); return; }
    if (!empleado?.id && !clave) { alert("Escribe una contraseña."); return; }
    if (clave && clave.length < MIN_CLAVE) { alert(`La contraseña necesita al menos ${MIN_CLAVE} caracteres.`); return; }
    const completo = normalizar(`${nombre} ${apellido}`);
    if (empleados.some(x => x.id !== empleado?.id && normalizar(nombreCompleto(x)) === completo)) {
      alert("Ya hay un empleado con ese nombre y apellido."); return;
    }
    if (!sueldoBase || isNaN(parseFloat(sueldoBase))) { alert("Ingresa el sueldo base."); return; }
    setSaving(true);
    const bonPunVal = parseFloat(bonoPuntualidad) || 0;
    const bonProVal = parseFloat(bonoProduccion) || 0;
    const data = {
      nombre: nombre.trim(), apellido: apellido.trim(),
      ...(clave ? crearClave(clave) : {}),
      rol, sueldoBase: parseFloat(sueldoBase),
      horaEntrada, horaSalida, diasDescanso,
      bonoPuntualidad: bonPunVal,
      bonoProduccion: bonProVal,
      bonoAsistencia: bonPunVal,
      bonoProductividad: bonProVal,
      actualizadoEn: serverTimestamp(),
    };
    try {
      if (empleado?.id) {
        await updateDoc(doc(db, "tenants", tenantId, "empleados", empleado.id), clave ? { ...data, pin: deleteField() } : data);
      } else {
        await addDoc(colRef("empleados"), { ...data, creadoEn: serverTimestamp() });
      }
      onDone();
    } catch (e) {
      console.error(e);
      alert("Error al guardar. Verifica la conexión.");
    }
    setSaving(false);
  };

  const eliminar = async () => {
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "tenants", tenantId, "empleados", empleado.id));
      onDone();
    } catch (e) { console.error(e); alert("Error al eliminar."); }
    setDeleting(false);
  };

  return (
    <Card G={G} style={{ padding: 0, overflow: "hidden", border: `1.5px solid ${G.gold}88` }}>
      <div style={{
        background: G.dark, padding: "14px 18px", borderBottom: `2px solid ${G.gold}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {empleado && <Avatar G={G} nombre={empleado.nombre} size={34} />}
          <div>
            <p style={{ margin: 0, color: G.goldLight, fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, lineHeight: 1 }}>
              {empleado ? "Editar empleado" : "Nuevo empleado"}
            </p>
            <p style={{ margin: "3px 0 0", color: "#c4baa5", fontSize: 11 }}>
              Configura puesto, horario, descanso y bonos semanales
            </p>
          </div>
        </div>
        <button onClick={onDone} aria-label="Cerrar" style={{
          background: "rgba(255,255,255,.1)", border: "none", color: "#ece8df",
          width: 30, height: 30, borderRadius: "50%", cursor: "pointer", fontSize: 14,
        }}>✕</button>
      </div>

      <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <Label G={G}>Nombre</Label>
            <Input G={G} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Nombre del empleado" />
          </div>
          <div>
            <Label G={G}>Apellido</Label>
            <Input G={G} value={apellido} onChange={e => setApellido(e.target.value)} placeholder="Apellido" />
          </div>
        </div>

        <div>
          <Label G={G}>{empleado?.passHash ? "Cambiar contraseña (vacío = se conserva)" : "Contraseña"}</Label>
          <div style={{ display: "flex", gap: 8 }}>
            <Input G={G} type={verClave ? "text" : "password"} value={clave} autoComplete="new-password"
              onChange={e => setClave(e.target.value)} placeholder={`Mínimo ${MIN_CLAVE} caracteres`} />
            <button type="button" onClick={() => setVerClave(v => !v)} style={{ background: G.warmGray, border: "none",
              borderRadius: 8, cursor: "pointer", color: G.dark, fontSize: 12, fontWeight: 700, padding: "0 12px" }}>
              {verClave ? "Ocultar" : "Ver"}</button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <Label G={G}>Puesto / Rol</Label>
            <select value={rol} onChange={e => setRol(e.target.value)} className="nom-input" style={{
              width: "100%", padding: "10px 12px", borderRadius: 10,
              border: `1.5px solid ${G.divider}`, fontSize: 13.5, background: G.cardBg,
              color: G.dark, fontFamily: "inherit", outline: "none", textTransform: "capitalize",
            }}>
              {ROLES_DISPONIBLES.map(r => <option key={r} value={r}>{etiquetaRol(r)}</option>)}
            </select>
          </div>
          <div>
            <Label G={G}>Salario base / semana ($)</Label>
            <Input G={G} type="number" min="0" value={sueldoBase} onChange={e => setSueldo(e.target.value)} placeholder="Ej. 1500" />
          </div>
        </div>

        <div style={{ background: G.offWhite, borderRadius: 12, padding: 14, border: `1px solid ${G.divider}` }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <div>
              <Label G={G}>Hora entrada</Label>
              <Input G={G} type="time" value={horaEntrada} onChange={e => setHE(e.target.value)} />
            </div>
            <div>
              <Label G={G}>Hora salida</Label>
              <Input G={G} type="time" value={horaSalida} onChange={e => setHS(e.target.value)} />
            </div>
          </div>
          <div>
            <Label G={G}>Día(s) de descanso</Label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
              {DIAS_ABREV.map((d, i) => {
                const on = diasDescanso.includes(i);
                return (
                  <button type="button" key={i} onClick={() => toggleDescanso(i)} style={{
                    padding: "6px 12px", borderRadius: 999, cursor: "pointer", fontSize: 12, fontWeight: 700,
                    border: `1.5px solid ${on ? G.gold : G.divider}`,
                    background: on ? G.gold : G.cardBg,
                    color: on ? G.dark : G.textSub, transition: "all .15s",
                  }}>{d}</button>
                );
              })}
            </div>
          </div>
        </div>

        <div style={{ background: "#fffdf5", borderRadius: 12, padding: 14, border: `1px solid ${G.gold}66` }}>
          <p style={{ color: G.dark, fontWeight: 800, fontSize: 12.5, margin: "0 0 10px" }}>
            Bonos semanales (se suman en nómina)
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <Label G={G}>Bono de puntualidad ($)</Label>
              <Input G={G} type="number" min="0" value={bonoPuntualidad} onChange={e => setBonPun(e.target.value)} placeholder="Ej. 200" />
              <p style={{ color: G.textSub, fontSize: 10.5, margin: "5px 0 0" }}>Se sugiere si no tuvo faltas ni retardos.</p>
            </div>
            <div>
              <Label G={G}>Bono de producción ($)</Label>
              <Input G={G} type="number" min="0" value={bonoProduccion} onChange={e => setBonPro(e.target.value)} placeholder="Ej. 150" />
              <p style={{ color: G.textSub, fontSize: 10.5, margin: "5px 0 0" }}>Se aprueba manualmente en cierre.</p>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 4 }}>
          {empleado?.id && (
            confirmDel ? (
              <>
                <Btn G={G} variant="danger" onClick={eliminar} disabled={deleting}>
                  {deleting ? "Eliminando…" : "Confirmar baja"}
                </Btn>
                <Btn G={G} variant="ghost" onClick={() => setConfirmDel(false)}>Cancelar</Btn>
              </>
            ) : (
              <Btn G={G} variant="ghost" onClick={() => setConfirmDel(true)} style={{ color: "#c0392b", borderColor: "#e74c3c55" }}>
                Eliminar
              </Btn>
            )
          )}
          <Btn G={G} variant="ghost" onClick={onDone} style={{ marginLeft: "auto" }}>Cancelar</Btn>
          <Btn G={G} onClick={guardar} disabled={saving}>{saving ? "Guardando…" : "Guardar empleado"}</Btn>
        </div>
      </div>
    </Card>
  );
}

// ══════════════════════════════════════════════════════════════════════
// TAB: ASISTENCIA
// ══════════════════════════════════════════════════════════════════════
function TabAsistencia({ G, colRef, tenantId, empleados }) {
  const [semana, setSemana] = useState(lunesDe());
  const [registros, setRegistros] = useState([]);
  const [loadingR, setLoadingR] = useState(true);
  const [registrando, setRegistrando] = useState({});
  const [editando, setEditando] = useState(null);

  const iniciarEdicion = (reg) => {
    const d = reg.creadoEn.toDate();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    setEditando({ id: reg.id, valor: `${hh}:${mm}` });
  };

  const guardarEdicion = async () => {
    if (!editando) return;
    const reg = registros.find(r => r.id === editando.id);
    if (!reg) { setEditando(null); return; }
    const [hh, mm] = editando.valor.split(":").map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) { setEditando(null); return; }
    const nueva = reg.creadoEn.toDate();
    nueva.setHours(hh, mm, 0, 0);
    try {
      await updateDoc(doc(db, "tenants", tenantId, "asistencia", editando.id), {
        creadoEn: Timestamp.fromDate(nueva),
      });
    } catch (e) { console.error(e); alert("Error al actualizar la hora."); }
    setEditando(null);
  };

  const lunes = lunesDe(semana);
  const domingo = new Date(lunes); domingo.setDate(domingo.getDate() + 6); domingo.setHours(23, 59, 59, 999);
  const sKey = semanaKey(lunes);

  useEffect(() => {
    setLoadingR(true);
    const q = query(
      colRef("asistencia"),
      where("creadoEn", ">=", Timestamp.fromDate(lunes)),
      where("creadoEn", "<=", Timestamp.fromDate(new Date(domingo.getTime() + 12 * 3600 * 1000)))
    );
    const unsub = onSnapshot(q, snap => {
      setRegistros(snap.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })));
      setLoadingR(false);
    }, () => setLoadingR(false));
    return unsub;
  }, [sKey, tenantId]); // eslint-disable-line

  const pivot = useMemo(() => {
    const p = {};
    const diaDe = (d) => (d.getDay() + 6) % 7;
    empleados.forEach(e => {
      const regs = registros.filter(r => r.empleadoId === e.id);
      p[e.id] = {};
      jornadasDe(regs).filter(j => j.inicio >= lunes && j.inicio <= domingo)
        .forEach(j => { (p[e.id][diaDe(j.inicio)] ||= {}).jornada = j; });
      regs.filter(r => r.tipo === "falta" && r.creadoEn.toDate() <= domingo)
        .forEach(r => { (p[e.id][diaDe(r.creadoEn.toDate())] ||= {}).falta = r; });
    });
    return p;
  }, [registros, empleados, sKey]); // eslint-disable-line

  const resumenSemana = useMemo(() => {
    let jornadasCount = 0, faltasCount = 0, excesosComida = 0;
    Object.values(pivot).forEach(dias => {
      Object.values(dias).forEach(cell => {
        if (cell.jornada) {
          jornadasCount += 1;
          if (cell.jornada.excesoComidaMin > 0) excesosComida += 1;
        }
        if (cell.falta) faltasCount += 1;
      });
    });
    return { jornadasCount, faltasCount, excesosComida };
  }, [pivot]);

  const navSemana = (delta) => {
    const s = new Date(semana);
    s.setDate(s.getDate() + delta * 7);
    setSemana(s);
  };

  const registrarAsistencia = async (empleado, tipo) => {
    const key = `${empleado.id}-${tipo}`;
    setRegistrando(p => ({ ...p, [key]: true }));
    try {
      await addDoc(colRef("asistencia"), {
        empleadoId: empleado.id,
        empleadoNombre: nombreCompleto(empleado),
        tipo,
        creadoEn: serverTimestamp(),
        semanaKey: sKey,
      });
    } catch (e) { console.error(e); alert("Error al registrar."); }
    setRegistrando(p => ({ ...p, [key]: false }));
  };

  const eliminarRegistro = async (id) => {
    try { await deleteDoc(doc(db, "tenants", tenantId, "asistencia", id)); }
    catch (e) { console.error(e); }
  };

  const hoyIdx = (() => { const d = new Date().getDay(); return d === 0 ? 6 : d - 1; })();
  const esEstaSemana = semanaKey(lunesDe()) === sKey;

  const CHIP_TIPO = {
    entrada:       { tag: "Ent", bg: "#eafaf1", color: "#1e8449" },
    comida_inicio: { tag: "Com", bg: "#fff8e8", color: "#9a5b07" },
    comida_fin:    { tag: "Reg", bg: "#eef4ff", color: "#1d5fa7" },
    salida:        { tag: "Sal", bg: "#f4ecf7", color: "#6c3483" },
  };

  return (
    <div>
      {/* Barra semana + KPIs */}
      <Card G={G} style={{
        marginBottom: 16, padding: "14px 18px",
        display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Btn G={G} variant="ghost" onClick={() => navSemana(-1)}>← Anterior</Btn>
          <div style={{ textAlign: "center", padding: "0 6px" }}>
            <p style={{ margin: 0, fontWeight: 800, color: G.dark, fontSize: 15 }}>
              {fmt(lunes)} — {fmt(domingo)}
            </p>
            {esEstaSemana && (
              <span style={{ background: G.gold, color: G.dark, borderRadius: 999, padding: "1px 9px", fontSize: 10, fontWeight: 800 }}>
                SEMANA ACTUAL
              </span>
            )}
          </div>
          <Btn G={G} variant="ghost" onClick={() => navSemana(1)}>Siguiente →</Btn>
          {!esEstaSemana && <Btn G={G} onClick={() => setSemana(lunesDe())}>Hoy</Btn>}
        </div>

        <p style={{ color: G.textSub, fontSize: 12, margin: 0 }}>
          Comida permitida: <strong>{COMIDA_MIN} min</strong> · Toca cualquier horario para editar o borrar
        </p>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12, marginBottom: 16 }}>
        <KpiBox G={G} label="Jornadas registradas" value={resumenSemana.jornadasCount} accent="#27ae60" sub="Turnos en la semana" />
        <KpiBox G={G} label="Faltas marcadas" value={resumenSemana.faltasCount} accent="#c0392b" sub="Inasistencias registradas" />
        <KpiBox G={G} label="Excesos de comida" value={resumenSemana.excesosComida} accent="#f39c12" sub={`Más de ${COMIDA_MIN} min`} />
      </div>

      {loadingR && <p style={{ color: G.textSub, textAlign: "center", padding: 30 }}>Cargando registros…</p>}

      {!loadingR && empleados.length > 0 && (
        <Card G={G} style={{ padding: 0, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 840 }}>
            <thead>
              <tr style={{ background: G.warmGray }}>
                <th style={{ padding: "12px 14px", textAlign: "left", color: G.textSub, fontWeight: 800, fontSize: 11, letterSpacing: .5, width: 190 }}>
                  EMPLEADO
                </th>
                {DIAS_ABREV.map((d, i) => (
                  <th key={i} style={{
                    padding: "10px 8px", textAlign: "center",
                    color: i === hoyIdx && esEstaSemana ? G.goldBg : G.textSub,
                    fontWeight: 800, fontSize: 11,
                    background: i === hoyIdx && esEstaSemana ? `${G.gold}22` : "transparent",
                  }}>
                    {d}
                    <br />
                    <span style={{ fontWeight: 500, fontSize: 10.5 }}>
                      {(() => { const x = new Date(lunes); x.setDate(x.getDate() + i); return x.getDate(); })()}
                    </span>
                  </th>
                ))}
                {esEstaSemana && <th style={{ padding: "10px 12px", color: G.textSub, fontSize: 11, fontWeight: 800 }}>MARCAR HOY</th>}
              </tr>
            </thead>
            <tbody>
              {empleados.map((emp, ei) => (
                <tr key={emp.id} className="nom-row" style={{ borderTop: `1px solid ${G.divider}`, background: ei % 2 === 0 ? G.cardBg : G.offWhite }}>
                  <td style={{ padding: "12px 14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                      <Avatar G={G} nombre={emp.nombre} size={32} />
                      <div>
                        <p style={{ margin: 0, fontWeight: 700, color: G.dark, fontSize: 13.5 }}>{nombreCompleto(emp)}</p>
                        <RolBadge rol={emp.rol} />
                      </div>
                    </div>
                  </td>
                  {[0, 1, 2, 3, 4, 5, 6].map(dIdx => {
                    const { jornada: j, falta } = pivot[emp.id]?.[dIdx] || {};
                    const esDescanso = (emp.diasDescanso || []).includes(dIdx);
                    const esHoy = dIdx === hoyIdx && esEstaSemana;
                    const marcas = j ? [["entrada", j.entrada], ["comida_inicio", j.comidaInicio],
                      ["comida_fin", j.comidaFin], ["salida", j.salida]].filter(x => x[1]) : [];

                    return (
                      <td key={dIdx} style={{ padding: "10px 5px", textAlign: "center", verticalAlign: "top",
                        background: esHoy ? `${G.gold}10` : "transparent" }}>
                        {falta && (
                          <div style={{ marginBottom: 4 }}>
                            <span style={{ background: "#fdecea", color: "#c0392b", border: "1px solid #e74c3c55", borderRadius: 999, padding: "2px 9px", fontSize: 11, fontWeight: 800 }}>
                              Falta
                            </span>
                            <button onClick={() => eliminarRegistro(falta.id)} style={{
                              display: "block", margin: "4px auto 0", background: "none", border: "none",
                              color: G.textSub, fontSize: 10.5, cursor: "pointer", textDecoration: "underline",
                            }}>quitar</button>
                          </div>
                        )}
                        {marcas.map(([tipo, r]) => editando?.id === r.id ? (
                          <div key={tipo} style={{
                            background: G.cardBg, border: `1.5px solid ${G.gold}`, borderRadius: 10,
                            padding: 6, marginBottom: 4, boxShadow: "0 6px 16px rgba(0,0,0,.1)",
                          }}>
                            <input type="time" value={editando.valor} aria-label={TIPOS[tipo]}
                              onChange={e => setEditando(p => ({ ...p, valor: e.target.value }))}
                              style={{ width: 88, padding: "3px 5px", borderRadius: 6, border: `1px solid ${G.divider}`, fontSize: 11.5, marginBottom: 4 }} />
                            <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
                              <button onClick={guardarEdicion} style={{ fontSize: 10.5, fontWeight: 800, cursor: "pointer", background: G.gold, color: G.dark, border: "none", borderRadius: 5, padding: "2px 7px" }}>OK</button>
                              <button onClick={() => { eliminarRegistro(r.id); setEditando(null); }} style={{ fontSize: 10.5, fontWeight: 700, cursor: "pointer", background: "#fdecea", color: "#c0392b", border: "none", borderRadius: 5, padding: "2px 6px" }}>Borrar</button>
                              <button onClick={() => setEditando(null)} style={{ fontSize: 10.5, cursor: "pointer", background: G.warmGray, border: "none", borderRadius: 5, padding: "2px 6px" }}>✕</button>
                            </div>
                          </div>
                        ) : (
                          <button key={tipo} onClick={() => iniciarEdicion(r)} title={`Editar: ${TIPOS[tipo]}`} style={{
                            display: "block", width: "100%", maxWidth: 88, margin: "0 auto 3px",
                            background: CHIP_TIPO[tipo].bg, color: CHIP_TIPO[tipo].color,
                            border: "none", borderRadius: 7, padding: "3px 6px", cursor: "pointer",
                            fontSize: 10.5, fontWeight: 700, whiteSpace: "nowrap",
                          }}>
                            {CHIP_TIPO[tipo].tag} {fmtHora(r.creadoEn.toDate())}
                          </button>
                        ))}
                        {j?.excesoComidaMin > 0 && (
                          <span style={{ display: "inline-block", marginTop: 2, background: "#fdecea", color: "#c0392b", borderRadius: 6, padding: "1px 6px", fontSize: 10, fontWeight: 800 }}>
                            +{j.excesoComidaMin}m comida
                          </span>
                        )}
                        {!j && !falta && (
                          <span style={{
                            display: "inline-block", fontSize: 10.5, padding: "2px 8px", borderRadius: 999,
                            background: esDescanso ? G.warmGray : "transparent",
                            color: esDescanso ? G.textSub : "#b8b0a2", fontWeight: esDescanso ? 700 : 400,
                          }}>{esDescanso ? "Descanso" : "—"}</span>
                        )}
                      </td>
                    );
                  })}

                  {esEstaSemana && (
                    <td style={{ padding: "10px 10px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, minWidth: 144 }}>
                        {[
                          ["entrada", "Entrada", "#eafaf1", "#1e8449"],
                          ["salida", "Salida", "#f4ecf7", "#6c3483"],
                          ["comida_inicio", "Comida", "#fff8e8", "#9a5b07"],
                          ["comida_fin", "Regreso", "#eef4ff", "#1d5fa7"],
                        ].map(([t, lbl, bg, col]) => (
                          <button key={t} onClick={() => registrarAsistencia(emp, t)}
                            disabled={registrando[`${emp.id}-${t}`]}
                            className="nom-btn"
                            style={{ padding: "5px 6px", borderRadius: 7, border: "none", cursor: "pointer", background: bg, color: col, fontWeight: 800, fontSize: 11 }}>
                            {lbl}
                          </button>
                        ))}
                        <button
                          onClick={() => registrarAsistencia(emp, "falta")}
                          disabled={registrando[`${emp.id}-falta`]}
                          className="nom-btn"
                          style={{ gridColumn: "1 / -1", padding: "5px 6px", borderRadius: 7, border: "none", cursor: "pointer",
                            background: "#fdecea", color: "#c0392b", fontWeight: 800, fontSize: 11 }}>
                          Marcar falta
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {empleados.length === 0 && (
        <Card G={G} style={{ textAlign: "center", padding: 44 }}>
          <p style={{ color: G.textSub, margin: 0 }}>Agrega empleados primero en la pestaña "Empleados".</p>
        </Card>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// TAB: ADELANTOS
// ══════════════════════════════════════════════════════════════════════
function TabAdelantos({ G, colRef, tenantId, empleados }) {
  const [empId, setEmpId] = useState("");
  const [monto, setMonto] = useState("");
  const [nota, setNota] = useState("");
  const [saving, setSaving] = useState(false);
  const [adelantos, setAdelantos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtroPendiente, setFiltroPendiente] = useState(true);

  useEffect(() => {
    const q = query(colRef("adelantos"), orderBy("creadoEn", "desc"));
    const unsub = onSnapshot(q, snap => {
      setAdelantos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [tenantId]); // eslint-disable-line

  const registrar = async () => {
    if (!empId) { alert("Selecciona un empleado."); return; }
    if (!monto || isNaN(parseFloat(monto)) || parseFloat(monto) <= 0) { alert("Ingresa un monto válido."); return; }
    setSaving(true);
    const emp = empleados.find(e => e.id === empId);
    try {
      await addDoc(colRef("adelantos"), {
        empleadoId: empId,
        empleadoNombre: emp?.nombre || "",
        monto: parseFloat(monto),
        nota: nota.trim(),
        descontado: false,
        creadoEn: serverTimestamp(),
      });
      setMonto(""); setNota(""); setEmpId("");
    } catch (e) { console.error(e); alert("Error al registrar."); }
    setSaving(false);
  };

  const marcarDescontado = async (id) => {
    try { await updateDoc(doc(db, "tenants", tenantId, "adelantos", id), { descontado: true, descontadoEn: serverTimestamp() }); }
    catch (e) { console.error(e); }
  };

  const eliminar = async (id) => {
    try { await deleteDoc(doc(db, "tenants", tenantId, "adelantos", id)); }
    catch (e) { console.error(e); }
  };

  const filtrados = filtroPendiente ? adelantos.filter(a => !a.descontado) : adelantos;

  const { totalesPendientes, sumaPendiente, cantPendiente, sumaDescontado } = useMemo(() => {
    const t = {};
    let sp = 0, cp = 0, sd = 0;
    adelantos.forEach(a => {
      if (!a.descontado) {
        t[a.empleadoId] = (t[a.empleadoId] || 0) + (a.monto || 0);
        sp += a.monto || 0;
        cp += 1;
      } else {
        sd += a.monto || 0;
      }
    });
    return { totalesPendientes: t, sumaPendiente: sp, cantPendiente: cp, sumaDescontado: sd };
  }, [adelantos]);

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12, marginBottom: 16 }}>
        <KpiBox G={G} label="Pendiente por descontar" value={MXN(sumaPendiente)} accent="#c0392b" sub={`${cantPendiente} adelanto${cantPendiente === 1 ? "" : "s"} activo${cantPendiente === 1 ? "" : "s"}`} />
        <KpiBox G={G} label="Empleados con saldo" value={Object.keys(totalesPendientes).length} accent={G.gold} sub="Se descuentan en el cierre" />
        <KpiBox G={G} label="Ya descontado" value={MXN(sumaDescontado)} accent="#27ae60" sub="Histórico liquidado" />
      </div>

      <div className="nom-grid-adel">
        {/* Formulario + resumen */}
        <div>
          <Card G={G} style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ background: G.dark, padding: "12px 16px", borderBottom: `2px solid ${G.gold}` }}>
              <p style={{ margin: 0, color: G.goldLight, fontFamily: FONT_DISPLAY, fontSize: 21, fontWeight: 700 }}>
                Registrar adelanto
              </p>
            </div>
            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <Label G={G}>Empleado</Label>
                <select value={empId} onChange={e => setEmpId(e.target.value)} className="nom-input" style={{
                  width: "100%", padding: "10px 12px", borderRadius: 10,
                  border: `1.5px solid ${G.divider}`, fontSize: 13.5, background: G.cardBg,
                  color: G.dark, fontFamily: "inherit", outline: "none",
                }}>
                  <option value="">Selecciona un empleado…</option>
                  {empleados.map(e => (
                    <option key={e.id} value={e.id}>{nombreCompleto(e)}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label G={G}>Monto ($)</Label>
                <Input G={G} type="number" min="0" value={monto} onChange={e => setMonto(e.target.value)} placeholder="Ej. 500" />
              </div>
              <div>
                <Label G={G}>Nota (opcional)</Label>
                <Input G={G} value={nota} onChange={e => setNota(e.target.value)} placeholder="Motivo del adelanto…" />
              </div>
              <Btn G={G} onClick={registrar} disabled={saving}>{saving ? "Registrando…" : "Registrar adelanto"}</Btn>
            </div>
          </Card>

          {Object.keys(totalesPendientes).length > 0 && (
            <Card G={G} style={{ marginTop: 14 }}>
              <p style={{ color: G.dark, fontWeight: 800, fontSize: 13.5, margin: "0 0 10px" }}>Resumen pendiente por empleado</p>
              {Object.entries(totalesPendientes).map(([id, total]) => {
                const emp = empleados.find(e => e.id === id);
                return (
                  <div key={id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${G.divider}77` }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Avatar G={G} nombre={emp?.nombre || id} size={28} />
                      <span style={{ color: G.dark, fontSize: 13, fontWeight: 700 }}>{emp?.nombre || id}</span>
                    </div>
                    <span style={{ color: "#c0392b", fontWeight: 700, fontSize: 18, fontFamily: FONT_DISPLAY }}>{MXN(total)}</span>
                  </div>
                );
              })}
            </Card>
          )}
        </div>

        {/* Historial */}
        <div>
          <Card G={G} style={{ padding: "12px 16px", marginBottom: 12, display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ color: G.dark, fontWeight: 800, fontSize: 14, flex: 1 }}>Movimientos</span>
            <div style={{ display: "flex", gap: 4, background: G.warmGray, padding: 3, borderRadius: 10 }}>
              {[
                [true, "Pendientes"],
                [false, "Todos"],
              ].map(([val, lbl]) => (
                <button key={lbl} onClick={() => setFiltroPendiente(val)} style={{
                  padding: "6px 13px", borderRadius: 8, border: "none", cursor: "pointer",
                  background: filtroPendiente === val ? G.gold : "transparent",
                  color: filtroPendiente === val ? G.dark : G.textSub,
                  fontSize: 12, fontWeight: 700, transition: "all .15s",
                }}>{lbl}</button>
              ))}
            </div>
          </Card>

          {loading && <p style={{ color: G.textSub, textAlign: "center", padding: 30 }}>Cargando…</p>}
          {!loading && filtrados.length === 0 && (
            <Card G={G} style={{ textAlign: "center", padding: 38 }}>
              <p style={{ color: G.textSub, margin: 0 }}>Sin adelantos {filtroPendiente ? "pendientes" : "registrados"}.</p>
            </Card>
          )}
          {filtrados.map(a => (
            <Card G={G} key={a.id} className="nom-emp-card" style={{ marginBottom: 10, padding: "14px 16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                  <Avatar G={G} nombre={a.empleadoNombre} size={36} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                      <p style={{ margin: 0, fontWeight: 800, color: G.dark, fontSize: 14 }}>{a.empleadoNombre}</p>
                      <span style={{
                        background: a.descontado ? "#eafaf1" : "#fdecea",
                        color: a.descontado ? "#1e8449" : "#c0392b",
                        borderRadius: 999, padding: "1px 8px", fontSize: 10.5, fontWeight: 800,
                      }}>{a.descontado ? "Descontado" : "Pendiente"}</span>
                    </div>
                    {a.nota && <p style={{ margin: "3px 0 0", color: G.textSub, fontSize: 12, fontStyle: "italic" }}>{a.nota}</p>}
                    <p style={{ margin: "3px 0 0", color: G.textSub, fontSize: 11 }}>
                      {a.creadoEn?.toDate ? fmt(a.creadoEn.toDate()) : "—"}
                    </p>
                  </div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <p style={{ margin: 0, color: a.descontado ? G.textSub : "#c0392b", fontWeight: 700, fontSize: 22, fontFamily: FONT_DISPLAY }}>
                    {MXN(a.monto)}
                  </p>
                  {!a.descontado && (
                    <div style={{ display: "flex", gap: 5, marginTop: 6, justifyContent: "flex-end" }}>
                      <button onClick={() => marcarDescontado(a.id)} className="nom-btn" style={{
                        padding: "4px 10px", borderRadius: 7, border: "none",
                        background: "#eafaf1", color: "#1e8449", fontWeight: 800, fontSize: 11, cursor: "pointer",
                      }}>Marcar descontado</button>
                      <button onClick={() => eliminar(a.id)} aria-label="Eliminar" className="nom-btn" style={{
                        padding: "4px 8px", borderRadius: 7, border: "none",
                        background: "#fdecea", color: "#c0392b", fontSize: 11, fontWeight: 800, cursor: "pointer",
                      }}>✕</button>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// TAB: NÓMINA (Calculador semanal)
// ══════════════════════════════════════════════════════════════════════
function TabNomina({ G, colRef, tenantId, empleados }) {
  const [semana, setSemana] = useState(lunesDe());
  const [asistencias, setAsistencias] = useState([]);
  const [adelantos, setAdelantos] = useState([]);
  const [nominaGuardada, setNominaGuardada] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState(false);

  const [bonosAprobados, setBonosAprobados] = useState({});
  const [bonosExtra, setBonosExtra] = useState({});
  const [montoHoraExtra, setMontoHoraExtra] = useState(String(TARIFA_HORA_EXTRA_BASE));

  const lunes = lunesDe(semana);
  const domingo = new Date(lunes); domingo.setDate(domingo.getDate() + 6); domingo.setHours(23, 59, 59, 999);
  const sKey = semanaKey(lunes);

  useEffect(() => {
    setLoadingData(true);
    setNominaGuardada(null);

    const qA = query(
      colRef("asistencia"),
      where("creadoEn", ">=", Timestamp.fromDate(lunes)),
      where("creadoEn", "<=", Timestamp.fromDate(new Date(domingo.getTime() + 12 * 3600 * 1000)))
    );
    const qAd = query(colRef("adelantos"), where("descontado", "==", false));

    Promise.all([
      getDocs(qA),
      getDocs(qAd),
      getDoc(doc(db, "tenants", tenantId, "nominas", sKey)),
    ]).then(([snapA, snapAd, nomSnap]) => {
      setAsistencias(snapA.docs.map(d => ({ id: d.id, ...d.data() })));
      setAdelantos(snapAd.docs.map(d => ({ id: d.id, ...d.data() })));

      if (nomSnap.exists()) {
        const saved = nomSnap.data();
        setNominaGuardada(saved);
        setMontoHoraExtra(String(saved.montoHoraExtra ?? TARIFA_HORA_EXTRA_BASE));
        const bonA = {}, bonE = {};
        (saved.lineas || []).forEach(l => {
          bonA[l.empleadoId] = {
            puntualidad: l.bonoPuntualidadAplicado ?? l.bonoAsistenciaAplicado ?? false,
            produccion: l.bonoProduccionAplicado ?? l.bonoProductividadAplicado ?? false,
          };
          bonE[l.empleadoId] = l.bonoExtra || 0;
        });
        setBonosAprobados(bonA);
        setBonosExtra(bonE);
      } else {
        setMontoHoraExtra(String(TARIFA_HORA_EXTRA_BASE));
        const bonA = {}, bonE = {};
        const rawAsist = snapA.docs.map(d => ({ id: d.id, ...d.data() }));
        empleados.forEach(e => {
          const regsEmp = rawAsist.filter(r => r.empleadoId === e.id);
          const jornadas = jornadasDe(regsEmp).filter(j => j.inicio >= lunes && j.inicio <= domingo);
          const faltas = regsEmp.filter(r => r.tipo === "falta" && r.creadoEn?.toDate() <= domingo).length;
          const horaEntMin = minutosDeHora(e.horaEntrada || "08:00");
          const retardos = jornadas.filter(j =>
            (j.inicio.getHours() * 60 + j.inicio.getMinutes()) > horaEntMin + TOLERANCIA_PUNTUALIDAD_MIN
          ).length;
          const bonPun = e.bonoPuntualidad ?? e.bonoAsistencia ?? 0;
          bonA[e.id] = {
            puntualidad: faltas === 0 && retardos === 0 && bonPun > 0,
            produccion: false,
          };
          bonE[e.id] = 0;
        });
        setBonosAprobados(bonA);
        setBonosExtra(bonE);
      }

      setLoadingData(false);
    }).catch(err => { console.error(err); setLoadingData(false); });
  }, [sKey, tenantId]); // eslint-disable-line

  const tarifaHoraExtra = Math.max(0, parseFloat(montoHoraExtra) || 0);

  // Salario base (6 días trabajados + día de descanso = 48 horas)
  // + Bono puntualidad + Bono producción + Horas extra (>48h × tarifa) − Adelantos
  const lineas = useMemo(() => {
    return empleados.map(emp => {
      const regsEmp = asistencias.filter(r => r.empleadoId === emp.id);
      const jornadas = jornadasDe(regsEmp).filter(j => j.inicio >= lunes && j.inicio <= domingo);
      const faltas = regsEmp.filter(r => r.tipo === "falta" && r.creadoEn?.toDate() <= domingo).length;
      const horaEntMin = minutosDeHora(emp.horaEntrada || "08:00");
      const retardos = jornadas.filter(j =>
        (j.inicio.getHours() * 60 + j.inicio.getMinutes()) > horaEntMin + TOLERANCIA_PUNTUALIDAD_MIN
      ).length;

      const diasEsperados = Math.max(1, 7 - (emp.diasDescanso || []).length);
      const diasAsistidos = new Set(jornadas.map(j => j.inicio.toDateString())).size;
      const horasTrabajadasExact = jornadas.reduce((s, j) => s + j.trabajadoMin, 0) / 60;
      const horasExtraExact = Math.max(0, horasTrabajadasExact - HORAS_SEMANA_BASE);
      const pagoHorasExtra = parseFloat((horasExtraExact * tarifaHoraExtra).toFixed(2));
      const excesoComidaMin = jornadas.reduce((s, j) => s + j.excesoComidaMin, 0);
      const sinSalida = jornadas.filter(j => !j.salida).length;

      const sueldoBase = emp.sueldoBase || 0;
      const diasDescontados = Math.min(faltas, diasEsperados);
      const salarioBaseCalculado = parseFloat(
        ((sueldoBase * (diasEsperados - diasDescontados)) / diasEsperados).toFixed(2)
      );

      const bonPun = emp.bonoPuntualidad ?? emp.bonoAsistencia ?? 0;
      const bonPro = emp.bonoProduccion ?? emp.bonoProductividad ?? 0;
      const bonos = bonosAprobados[emp.id] || {};
      const bonoPuntualidadAplicado = bonos.puntualidad ?? (faltas === 0 && retardos === 0 && bonPun > 0);
      const bonoProduccionAplicado = bonos.produccion ?? false;
      const bonoExtra = parseFloat(bonosExtra[emp.id] || 0);

      const adelantosEmp = adelantos.filter(a => a.empleadoId === emp.id);
      const totalAdelantos = adelantosEmp.reduce((s, a) => s + a.monto, 0);

      const totalBonos = (bonoPuntualidadAplicado ? bonPun : 0) + (bonoProduccionAplicado ? bonPro : 0) + bonoExtra;
      const totalNeto = Math.max(0, salarioBaseCalculado + pagoHorasExtra + totalBonos - totalAdelantos);

      return {
        empleadoId: emp.id,
        nombre: nombreCompleto(emp),
        rol: emp.rol,
        sueldoBase,
        diasEsperados,
        diasAsistidos,
        faltas,
        retardos,
        horasTrabajadas: parseFloat(horasTrabajadasExact.toFixed(1)),
        horasExtra: parseFloat(horasExtraExact.toFixed(2)),
        tarifaHoraExtra,
        pagoHorasExtra,
        excesoComidaMin,
        sinSalida,
        salarioBaseCalculado,
        sueldoProporcional: salarioBaseCalculado,
        bonoPuntualidadBase: bonPun,
        bonoProduccionBase: bonPro,
        bonoPuntualidadAplicado,
        bonoProduccionAplicado,
        bonoAsistenciaBase: bonPun,
        bonoProductividadBase: bonPro,
        bonoAsistenciaAplicado: bonoPuntualidadAplicado,
        bonoProductividadAplicado: bonoProduccionAplicado,
        bonoExtra,
        totalBonos: parseFloat(totalBonos.toFixed(2)),
        adelantosEmp: adelantosEmp.map(a => ({ id: a.id, monto: a.monto, nota: a.nota })),
        totalAdelantos: parseFloat(totalAdelantos.toFixed(2)),
        totalNeto: parseFloat(totalNeto.toFixed(2)),
      };
    });
  }, [empleados, asistencias, adelantos, bonosAprobados, bonosExtra, tarifaHoraExtra, sKey]); // eslint-disable-line

  const filas = nominaGuardada?.lineas || lineas;
  const totalNomina = filas.reduce((s, l) => s + l.totalNeto, 0);
  const totalesResumen = useMemo(() => filas.reduce((acc, l) => ({
    base: acc.base + (l.salarioBaseCalculado ?? l.sueldoProporcional ?? 0),
    extraHrs: acc.extraHrs + (l.horasExtra || 0),
    extraPago: acc.extraPago + (l.pagoHorasExtra || 0),
    bonos: acc.bonos + (l.totalBonos || 0),
    adelantos: acc.adelantos + (l.totalAdelantos || 0),
  }), { base: 0, extraHrs: 0, extraPago: 0, bonos: 0, adelantos: 0 }), [filas]);

  const guardarNomina = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, "tenants", tenantId, "nominas", sKey), {
        semanaKey: sKey,
        lunes: Timestamp.fromDate(lunes),
        domingo: Timestamp.fromDate(domingo),
        montoHoraExtra: tarifaHoraExtra,
        horasBaseSemana: HORAS_SEMANA_BASE,
        lineas,
        totalNomina: parseFloat(totalNomina.toFixed(2)),
        creadoEn: serverTimestamp(),
        estado: "cerrada",
      });
      await Promise.all(
        lineas.flatMap(l => l.adelantosEmp.map(a =>
          updateDoc(doc(db, "tenants", tenantId, "adelantos", a.id), {
            descontado: true, descontadoEn: serverTimestamp(), nomina: sKey,
          })
        ))
      );
      setNominaGuardada({ lineas, totalNomina, montoHoraExtra: tarifaHoraExtra, estado: "cerrada" });
    } catch (e) { console.error(e); alert("Error al guardar la nómina."); }
    setSaving(false);
  };

  const navSemana = (delta) => {
    const s = new Date(semana); s.setDate(s.getDate() + delta * 7); setSemana(s);
  };
  const esSabado = new Date().getDay() === 6;

  return (
    <div>
      {/* Barra de semana */}
      <Card G={G} style={{
        marginBottom: 16, padding: "14px 18px",
        display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <Btn G={G} variant="ghost" onClick={() => navSemana(-1)}>← Anterior</Btn>
          <div style={{ textAlign: "center", padding: "0 6px" }}>
            <p style={{ margin: 0, fontWeight: 800, color: G.dark, fontSize: 15 }}>
              Semana del {fmt(lunes)} al {fmt(domingo)}
            </p>
            <div style={{ display: "flex", gap: 6, justifyContent: "center", marginTop: 3 }}>
              {nominaGuardada ? (
                <span style={{ background: "#eafaf1", color: "#1e8449", borderRadius: 999, padding: "1px 10px", fontSize: 10.5, fontWeight: 800 }}>
                  NÓMINA CERRADA
                </span>
              ) : (
                <span style={{ background: "#fff8e8", color: "#9a5b07", borderRadius: 999, padding: "1px 10px", fontSize: 10.5, fontWeight: 800 }}>
                  BORRADOR EDITABLE
                </span>
              )}
              {!nominaGuardada && esSabado && semanaKey(lunesDe()) === sKey && (
                <span style={{ background: G.gold, color: G.dark, borderRadius: 999, padding: "1px 10px", fontSize: 10.5, fontWeight: 800 }}>
                  CIERRE DE SEMANA
                </span>
              )}
            </div>
          </div>
          <Btn G={G} variant="ghost" onClick={() => navSemana(1)}>Siguiente →</Btn>
        </div>

        {/* Control de tarifa hora extra */}
        <div style={{
          display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
          background: G.offWhite, padding: "8px 14px", borderRadius: 12, border: `1px solid ${G.divider}`,
        }}>
          <div>
            <Label G={G}>Monto por hora extra ($)</Label>
            {!nominaGuardada ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Input
                  G={G}
                  type="number"
                  min="0"
                  step="1"
                  value={montoHoraExtra}
                  onChange={e => setMontoHoraExtra(e.target.value)}
                  placeholder={String(TARIFA_HORA_EXTRA_BASE)}
                  style={{ width: 96, padding: "6px 10px", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 19 }}
                />
                <span style={{ fontSize: 11.5, color: G.textSub }}>
                  Base: {MXN(TARIFA_HORA_EXTRA_BASE)} / hr
                </span>
                {tarifaHoraExtra !== TARIFA_HORA_EXTRA_BASE && (
                  <button type="button" onClick={() => setMontoHoraExtra(String(TARIFA_HORA_EXTRA_BASE))}
                    style={{ background: "none", border: "none", color: G.goldBg, fontSize: 11, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}>
                    Usar $50
                  </button>
                )}
              </div>
            ) : (
              <p style={{ margin: 0, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 22, color: G.goldBg }}>
                {MXN(nominaGuardada.montoHoraExtra ?? TARIFA_HORA_EXTRA_BASE)} / hr
              </p>
            )}
          </div>
        </div>
      </Card>

      {loadingData && <p style={{ color: G.textSub, textAlign: "center", padding: 40 }}>Calculando nómina…</p>}

      {!loadingData && (
        <>
          {/* KPIs resumen */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12, marginBottom: 16 }}>
            <KpiBox G={G} label="Total neto a pagar" value={MXN(totalNomina)} accent={G.gold} sub={`${filas.length} colaboradores`} />
            <KpiBox G={G} label="Salarios base" value={MXN(totalesResumen.base)} accent="#5a4a2a" sub={`Jornada base ${HORAS_SEMANA_BASE}h`} />
            <KpiBox G={G} label={`Horas extra (>${HORAS_SEMANA_BASE}h)`} value={MXN(totalesResumen.extraPago)} accent="#27ae60"
              sub={`${parseFloat(totalesResumen.extraHrs.toFixed(2))}h acumuladas`} />
            <KpiBox G={G} label="Bonos − Adelantos" value={MXN(totalesResumen.bonos - totalesResumen.adelantos)} accent="#2980b9"
              sub={`Bonos ${MXN(totalesResumen.bonos)} · Desc. ${MXN(totalesResumen.adelantos)}`} />
          </div>

          {/* Nota de regla */}
          {!nominaGuardada && (
            <div style={{
              background: G.offWhite, border: `1px solid ${G.gold}88`, borderRadius: 12,
              padding: "10px 14px", marginBottom: 14, fontSize: 12.5, color: G.textSub,
            }}>
              <strong style={{ color: G.dark }}>Cálculo semanal:</strong> 6 días trabajados + día de descanso = {HORAS_SEMANA_BASE}h base.
              Toda hora adicional cuenta como hora extra. Revisa o ajusta puntualidad, producción y monto por hora extra antes de cerrar.
            </div>
          )}

          {/* Tabla de nómina */}
          <Card G={G} style={{ padding: 0, overflowX: "auto", marginBottom: 16 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 990 }}>
              <thead>
                <tr style={{ background: G.warmGray }}>
                  {["Empleado", "Asistencia", `Horas (${HORAS_SEMANA_BASE}h)`, "Salario base", "Horas extra",
                    "B. Puntualidad", "B. Producción", "B. Extra", "Adelantos", "TOTAL NETO"].map(h => (
                    <th key={h} style={{ padding: "11px 11px", textAlign: "left", color: G.textSub, fontWeight: 800, fontSize: 10.5, letterSpacing: .4, textTransform: "uppercase" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((l, i) => {
                  const salarioMostrado = l.salarioBaseCalculado ?? l.sueldoProporcional ?? 0;
                  const bonPunBase = l.bonoPuntualidadBase ?? l.bonoAsistenciaBase ?? 0;
                  const bonPunApp = l.bonoPuntualidadAplicado ?? l.bonoAsistenciaAplicado ?? false;
                  const bonProBase = l.bonoProduccionBase ?? l.bonoProductividadBase ?? 0;
                  const bonProApp = l.bonoProduccionAplicado ?? l.bonoProductividadAplicado ?? false;
                  const horasExtraVal = l.horasExtra ?? 0;
                  const pagoExtraVal = l.pagoHorasExtra ?? 0;
                  const tarifaMostrada = l.tarifaHoraExtra ?? nominaGuardada?.montoHoraExtra ?? tarifaHoraExtra;

                  return (
                    <tr key={l.empleadoId} className="nom-row" style={{ borderTop: `1px solid ${G.divider}`, background: i % 2 === 0 ? G.cardBg : G.offWhite }}>
                      <td style={{ padding: "11px 12px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                          <Avatar G={G} nombre={l.nombre} size={32} />
                          <div>
                            <p style={{ margin: 0, fontWeight: 800, color: G.dark, fontSize: 13.5 }}>{l.nombre}</p>
                            <RolBadge rol={l.rol} />
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "10px 10px" }}>
                        <span style={{
                          background: l.faltas === 0 ? "#eafaf1" : "#fdecea",
                          color: l.faltas === 0 ? "#1e8449" : "#c0392b",
                          borderRadius: 999, padding: "2px 9px", fontWeight: 800, fontSize: 11.5, display: "inline-block",
                        }}>
                          {l.diasAsistidos}/{l.diasEsperados}d{l.faltas > 0 ? ` (${l.faltas}F)` : ""}
                        </span>
                        {(l.retardos || 0) > 0 && (
                          <div style={{ color: "#b9770e", fontSize: 10.5, fontWeight: 700, marginTop: 3 }}>
                            {l.retardos} retardo{l.retardos > 1 ? "s" : ""}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "10px 10px", color: G.textSub }}>
                        <span style={{ fontWeight: 800, color: horasExtraVal > 0 ? G.dark : G.textSub }}>{l.horasTrabajadas}h</span>
                        {horasExtraVal > 0 && (
                          <div style={{
                            display: "inline-block", marginLeft: 5, background: "#eafaf1", color: "#1e8449",
                            borderRadius: 6, padding: "1px 6px", fontSize: 10.5, fontWeight: 800,
                          }}>+{horasExtraVal}h</div>
                        )}
                        {l.excesoComidaMin > 0 && <div style={{ color: "#c0392b", fontSize: 10 }}>+{l.excesoComidaMin}m comida</div>}
                        {l.sinSalida > 0 && <div style={{ color: "#c0392b", fontSize: 10 }}>{l.sinSalida} sin salida</div>}
                      </td>
                      <td style={{ padding: "10px 10px", color: G.dark, fontWeight: 700, fontFamily: FONT_DISPLAY, fontSize: 18 }}>
                        {MXN(salarioMostrado)}
                        {l.faltas > 0 && (
                          <div style={{ fontSize: 10, color: "#c0392b", fontFamily: FONT_BODY, fontWeight: 600 }}>
                            Base: {MXN(l.sueldoBase)}
                          </div>
                        )}
                      </td>

                      {/* Horas extra */}
                      <td style={{ padding: "10px 10px" }}>
                        {horasExtraVal > 0 ? (
                          <div>
                            <span style={{ color: "#1e8449", fontWeight: 700, fontSize: 18, fontFamily: FONT_DISPLAY }}>
                              {MXN(pagoExtraVal)}
                            </span>
                            <div style={{ fontSize: 10.5, color: G.textSub }}>
                              {horasExtraVal}h × {MXN(tarifaMostrada)}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: "#bbb", fontSize: 12 }}>—</span>
                        )}
                      </td>

                      {/* Bono puntualidad */}
                      <td style={{ padding: "10px 10px" }}>
                        {bonPunBase > 0 && !nominaGuardada && (
                          <button
                            onClick={() => setBonosAprobados(p => ({
                              ...p,
                              [l.empleadoId]: { ...p[l.empleadoId], puntualidad: !bonPunApp },
                            }))}
                            className="nom-btn"
                            style={{
                              padding: "5px 10px", borderRadius: 8, cursor: "pointer",
                              border: `1px solid ${bonPunApp ? "#27ae6055" : G.divider}`,
                              background: bonPunApp ? "#eafaf1" : "#f7f6f4",
                              color: bonPunApp ? "#1e8449" : "#999",
                              fontWeight: 800, fontSize: 11.5, whiteSpace: "nowrap",
                            }}>
                            {bonPunApp ? `Sí · ${MXN(bonPunBase)}` : `No · ${MXN(bonPunBase)}`}
                          </button>
                        )}
                        {nominaGuardada && bonPunBase > 0 && (
                          <span style={{ color: bonPunApp ? "#1e8449" : "#aaa", fontWeight: 700, fontSize: 12.5 }}>
                            {bonPunApp ? MXN(bonPunBase) : "—"}
                          </span>
                        )}
                        {bonPunBase === 0 && <span style={{ color: "#bbb", fontSize: 12 }}>—</span>}
                      </td>

                      {/* Bono producción */}
                      <td style={{ padding: "10px 10px" }}>
                        {bonProBase > 0 && !nominaGuardada && (
                          <button
                            onClick={() => setBonosAprobados(p => ({
                              ...p,
                              [l.empleadoId]: { ...p[l.empleadoId], produccion: !bonProApp },
                            }))}
                            className="nom-btn"
                            style={{
                              padding: "5px 10px", borderRadius: 8, cursor: "pointer",
                              border: `1px solid ${bonProApp ? "#2980b955" : G.divider}`,
                              background: bonProApp ? "#eef4ff" : "#f7f6f4",
                              color: bonProApp ? "#1d5fa7" : "#999",
                              fontWeight: 800, fontSize: 11.5, whiteSpace: "nowrap",
                            }}>
                            {bonProApp ? `Sí · ${MXN(bonProBase)}` : `No · ${MXN(bonProBase)}`}
                          </button>
                        )}
                        {nominaGuardada && bonProBase > 0 && (
                          <span style={{ color: bonProApp ? "#1d5fa7" : "#aaa", fontWeight: 700, fontSize: 12.5 }}>
                            {bonProApp ? MXN(bonProBase) : "—"}
                          </span>
                        )}
                        {bonProBase === 0 && <span style={{ color: "#bbb", fontSize: 12 }}>—</span>}
                      </td>

                      {/* Bono extra manual */}
                      <td style={{ padding: "10px 10px" }}>
                        {!nominaGuardada ? (
                          <Input
                            G={G}
                            type="number"
                            min="0"
                            value={bonosExtra[l.empleadoId] || ""}
                            onChange={e => setBonosExtra(p => ({ ...p, [l.empleadoId]: parseFloat(e.target.value) || 0 }))}
                            placeholder="0"
                            style={{ width: 76, padding: "5px 8px", fontSize: 12.5, fontWeight: 700 }}
                          />
                        ) : (
                          <span style={{ color: l.bonoExtra > 0 ? "#6c3483" : "#bbb", fontWeight: 700, fontSize: 12.5 }}>
                            {l.bonoExtra > 0 ? MXN(l.bonoExtra) : "—"}
                          </span>
                        )}
                      </td>

                      {/* Adelantos */}
                      <td style={{ padding: "10px 10px" }}>
                        {l.totalAdelantos > 0 ? (
                          <span style={{ color: "#c0392b", fontWeight: 800, fontSize: 13 }}>
                            −{MXN(l.totalAdelantos)}
                            <br />
                            <span style={{ fontSize: 10, fontWeight: 500, color: G.textSub }}>
                              {l.adelantosEmp.length} adelanto{l.adelantosEmp.length > 1 ? "s" : ""}
                            </span>
                          </span>
                        ) : (
                          <span style={{ color: "#bbb", fontSize: 12 }}>—</span>
                        )}
                      </td>

                      {/* Total neto */}
                      <td style={{ padding: "10px 14px" }}>
                        <p style={{ margin: 0, color: G.goldBg, fontWeight: 700, fontSize: 22, fontFamily: FONT_DISPLAY }}>
                          {MXN(l.totalNeto)}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: G.warmGray, borderTop: `2px solid ${G.divider}` }}>
                  <td colSpan={9} style={{ padding: "13px 14px", fontWeight: 800, color: G.dark, fontSize: 13, letterSpacing: .4 }}>
                    TOTAL A PAGAR ESTA SEMANA
                  </td>
                  <td style={{ padding: "13px 14px", color: G.goldBg, fontWeight: 700, fontSize: 24, fontFamily: FONT_DISPLAY }}>
                    {MXN(totalNomina)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </Card>

          {/* Acciones */}
          <Card G={G} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between", padding: "14px 18px" }}>
            {!nominaGuardada ? (
              <>
                <p style={{ color: G.textSub, fontSize: 12.5, margin: 0 }}>
                  Al cerrar la nómina, los adelantos pendientes incluidos se marcarán automáticamente como descontados.
                </p>
                <Btn G={G} variant="green" onClick={guardarNomina} disabled={saving} style={{ padding: "12px 26px", fontSize: 14 }}>
                  {saving ? "Cerrando nómina…" : "Cerrar y guardar nómina"}
                </Btn>
              </>
            ) : (
              <>
                <p style={{ color: "#1e8449", fontSize: 13.5, fontWeight: 800, margin: 0 }}>
                  Nómina cerrada y archivada. Vista de solo lectura.
                </p>
                <Btn G={G} variant="green"
                  onClick={() => exportarCSV(filas, lunes, domingo, totalNomina, nominaGuardada.montoHoraExtra ?? TARIFA_HORA_EXTRA_BASE)}>
                  Exportar CSV
                </Btn>
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function exportarCSV(lineas, lunes, domingo, totalNomina, tarifaHoraExtra = TARIFA_HORA_EXTRA_BASE) {
  const rows = [
    ["NÓMINA SEMANAL"],
    [`Semana:`, `${fmt(lunes)} — ${fmt(domingo)}`],
    [`Tarifa hora extra (>${HORAS_SEMANA_BASE}h):`, tarifaHoraExtra.toFixed(2)],
    [],
    ["Empleado", "Rol", "Días esperados", "Días asistidos", "Faltas", "Horas trabajadas", "Horas extra (>48h)",
     "Salario base", "Pago horas extra", "Bono puntualidad", "Bono producción", "Bono extra", "Adelantos descontados", "Total neto"],
    ...lineas.map(l => {
      const salario = l.salarioBaseCalculado ?? l.sueldoProporcional ?? 0;
      const bonPunApp = l.bonoPuntualidadAplicado ?? l.bonoAsistenciaAplicado ?? false;
      const bonPunBase = l.bonoPuntualidadBase ?? l.bonoAsistenciaBase ?? 0;
      const bonProApp = l.bonoProduccionAplicado ?? l.bonoProductividadAplicado ?? false;
      const bonProBase = l.bonoProduccionBase ?? l.bonoProductividadBase ?? 0;
      return [
        l.nombre, l.rol, l.diasEsperados, l.diasAsistidos, l.faltas || 0, l.horasTrabajadas,
        (l.horasExtra || 0).toFixed(2),
        salario.toFixed(2),
        (l.pagoHorasExtra || 0).toFixed(2),
        bonPunApp ? bonPunBase.toFixed(2) : "0.00",
        bonProApp ? bonProBase.toFixed(2) : "0.00",
        (l.bonoExtra || 0).toFixed(2),
        l.totalAdelantos.toFixed(2),
        l.totalNeto.toFixed(2),
      ];
    }),
    [],
    ["TOTAL", "", "", "", "", "", "", "", "", "", "", "", "", totalNomina.toFixed(2)],
  ];
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url;
  a.download = `nomina-${semanaKey(lunes)}.csv`; a.click();
  URL.revokeObjectURL(url);
}
