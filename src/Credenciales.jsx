import { useState } from "react";
import { getDocs, doc, updateDoc, deleteField } from "firebase/firestore";
import { useTenant, useTenantConfig } from "./TenantContext";
import { FONT_BODY } from "./Landing";
import { MIN_CLAVE, buscarEmpleado, crearClave, normalizar, esperaDe, registrarIntento } from "./accesos";
import { sonar, desbloquear } from "./sonidos";

// Formulario de nombre, apellido y contraseña (entrada al panel y checador).
// validar(empleado) puede devolver un texto para rechazarlo.
export default function Credenciales({ onOk, validar, boton = "Entrar", oscuro = false, prefijo = "login" }) {
  const { db, tenantId, colRef } = useTenant();
  const { colors: G } = useTenantConfig();
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [clave, setClave] = useState("");
  const [ver, setVer] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [nuevo, setNuevo] = useState(null); // empleado antiguo que debe crear contraseña
  const [clave1, setClave1] = useState("");
  const [clave2, setClave2] = useState("");

  const fallar = (msg) => { setError(msg); setClave(""); setBusy(false); sonar("error"); };

  const entrar = async (e) => {
    e.preventDefault();
    if (busy) return;
    desbloquear();
    if (!nombre.trim() || !apellido.trim() || !clave) return setError("Llena los tres campos.");
    const quien = normalizar(`${nombre} ${apellido}`);
    if (esperaDe(quien)) return fallar(`Demasiados intentos. Espera ${esperaDe(quien)} segundos.`);
    setBusy(true); setError("");
    try {
      const snap = await getDocs(colRef("empleados"));
      if (snap.empty) return fallar("No hay empleados registrados.");
      const lista = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const emp = buscarEmpleado(lista, nombre, apellido, clave);
      registrarIntento(quien, !!emp);
      if (!emp) return fallar("Nombre, apellido o contraseña incorrectos.");
      if (!emp.passHash) {
        setNuevo({ ...emp, apellido: emp.apellido || (normalizar(emp.nombre) === normalizar(nombre) ? apellido.trim() : "") });
        setBusy(false);
        return;
      }
      terminar(emp);
    } catch (err) {
      console.error(err);
      fallar(`Error con la base de datos: ${err.code || err.message}`);
    }
  };

  const terminar = (emp) => {
    const rechazo = validar?.(emp);
    if (rechazo) return fallar(rechazo);
    setBusy(false); setClave("");
    onOk(emp);
  };

  const crear = async (e) => {
    e.preventDefault();
    if (clave1.length < MIN_CLAVE) return setError(`La contraseña necesita al menos ${MIN_CLAVE} caracteres.`);
    if (clave1 !== clave2) return setError("Las contraseñas no son iguales.");
    setBusy(true); setError("");
    try {
      const datos = { apellido: nuevo.apellido, ...crearClave(clave1) };
      await updateDoc(doc(db, "tenants", tenantId, "empleados", nuevo.id), { ...datos, pin: deleteField() });
      const emp = { ...nuevo, ...datos };
      delete emp.pin;
      setNuevo(null);
      terminar(emp);
    } catch (err) {
      console.error(err);
      setError(`No se pudo guardar: ${err.code || err.message}`);
      setBusy(false);
    }
  };

  const texto = oscuro ? "#f3ecdd" : G.dark;
  const campo = {
    width: "100%", boxSizing: "border-box", marginTop: 5, padding: "14px 16px", borderRadius: 14, fontSize: 16, outline: "none",
    fontFamily: "inherit", color: texto, background: oscuro ? "rgba(255,255,255,.08)" : G.cardBg,
    border: `1.5px solid ${oscuro ? G.goldLight + "66" : G.divider}`,
  };
  const etiqueta = { display: "block", textAlign: "left", fontWeight: 600, fontSize: 14, color: texto };
  const grande = {
    padding: 16, borderRadius: 14, border: "none", fontSize: 17, fontWeight: 700, cursor: busy ? "wait" : "pointer",
    fontFamily: "inherit", background: `linear-gradient(135deg,${G.gold},${G.goldLight})`, color: "#14100a", opacity: busy ? .6 : 1,
  };
  const aviso = <p role="alert" style={{ minHeight: 20, margin: 0, fontSize: 13.5, fontWeight: 700,
    color: oscuro ? "#ff9d8f" : "#a93226" }}>{error}</p>;
  const forma = { display: "grid", gap: 12, fontFamily: FONT_BODY };

  if (nuevo) return (
    <form onSubmit={crear} style={forma}>
      <p style={{ margin: 0, color: texto }}>Hola, {nuevo.nombre}. Crea tu contraseña; tu PIN deja de funcionar.</p>
      <label style={etiqueta}>Apellido
        <input id={`${prefijo}-nuevo-apellido`} style={campo} required value={nuevo.apellido}
          onChange={e => setNuevo({ ...nuevo, apellido: e.target.value })} />
      </label>
      <label style={etiqueta}>Contraseña nueva
        <input id={`${prefijo}-nueva`} style={campo} type="password" autoComplete="new-password" value={clave1} onChange={e => setClave1(e.target.value)} />
      </label>
      <label style={etiqueta}>Repite la contraseña
        <input id={`${prefijo}-repite`} style={campo} type="password" autoComplete="new-password" value={clave2} onChange={e => setClave2(e.target.value)} />
      </label>
      {aviso}
      <button type="submit" id={`${prefijo}-guardar`} disabled={busy} style={grande}>Guardar y continuar</button>
    </form>
  );

  return (
    <form onSubmit={entrar} style={forma} autoComplete="off">
      <label style={etiqueta}>Nombre
        <input id={`${prefijo}-nombre`} style={campo} value={nombre} autoComplete="off" onChange={e => { setNombre(e.target.value); setError(""); }} />
      </label>
      <label style={etiqueta}>Apellido
        <input id={`${prefijo}-apellido`} style={campo} value={apellido} autoComplete="off" onChange={e => { setApellido(e.target.value); setError(""); }} />
      </label>
      <label style={etiqueta}>Contraseña
        <span style={{ display: "flex", gap: 6 }}>
          <input id={`${prefijo}-clave`} style={campo} type={ver ? "text" : "password"} value={clave} autoComplete="new-password"
            onChange={e => { setClave(e.target.value); setError(""); }} />
          <button type="button" onClick={() => setVer(!ver)} style={{ ...campo, width: "auto", cursor: "pointer", fontSize: 13 }}>
            {ver ? "Ocultar" : "Ver"}</button>
        </span>
      </label>
      {aviso}
      <button type="submit" id={`${prefijo}-entrar`} disabled={busy} style={grande}>{busy ? "Verificando…" : boton}</button>
    </form>
  );
}
