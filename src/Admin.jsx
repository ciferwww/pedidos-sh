import { useState, useEffect, useRef, useCallback } from "react";
import {
  onSnapshot, doc, updateDoc, orderBy, query, limit, getDoc, setDoc,
} from "firebase/firestore";
import { db, useTenant, useTenantConfig, TenantProvider } from "./TenantContext";
import AdminLogin from "./AdminLogin";
import KDS from "./KDS";
import GestorMenu from "./GestorMenu";
import DashboardGerencial from "./DashboardGerencial";
import NominaPanel from "./NominaPanel";
import POS from "./POS";
import Historial from "./Historial";
import Checador from "./Checador";
import { FONT_BODY, FONT_DISPLAY } from "./Landing";
import { esVenta, totalDe, sinEmoji } from "./pedidos";

// ─── Re-exportamos Admin envuelto en TenantProvider ──────────────────
export default function AdminRoot() {
  return (
    <TenantProvider>
      <Admin />
    </TenantProvider>
  );
}

// ────────────────────────────────────────────────────────────────────

const ESTADOS = {
  nuevo:      { label:"Nuevo",      color:"#e74c3c", bg:"#fdecea" },
  en_proceso: { label:"En proceso", color:"#f39c12", bg:"#fef9e7" },
  listo:      { label:"Listo",      color:"#27ae60", bg:"#eafaf1" },
  entregado:  { label:"Entregado",  color:"#7f8c8d", bg:"#f2f3f4" },
};

const EstadoDot = ({ color }) => (
  <span style={{ width:7, height:7, borderRadius:"50%", background:color, display:"inline-block", marginRight:6 }} />
);

const NEXT = { nuevo:"en_proceso", en_proceso:"listo", listo:"entregado", entregado:null };

// ── PedidoTimer ──────────────────────────────────────────────────────
function PedidoTimer({ creadoEn }) {
  const [mins, setMins] = useState(0);

  useEffect(() => {
    const calc = () => {
      if (!creadoEn?.toDate) { setMins(0); return; }
      const diff = Date.now() - creadoEn.toDate().getTime();
      setMins(Math.floor(diff / 60_000));
    };
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [creadoEn]);

  const color = mins <= 15 ? "#27ae60" : mins <= 25 ? "#f39c12" : "#e74c3c";
  const label = mins <= 15 ? "A tiempo" : mins <= 25 ? "Demora" : "Crítico";
  const isPulsing = mins > 25;

  return (
    <span style={{
      display:"inline-flex",alignItems:"center",gap:4,
      background:`${color}18`, color, borderRadius:12,
      padding:"2px 8px", fontSize:10, fontWeight:800,
      border:`1px solid ${color}33`,
      animation: isPulsing ? "pulse 1.2s ease-in-out infinite" : "none",
    }}>
      {mins}min · {label}
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.45}}`}</style>
    </span>
  );
}

// ── TurnoTag ─────────────────────────────────────────────────────────
function TurnoTag({ turno, G }) {
  if (!turno) return null;
  return (
    <span style={{
      background:G.dark, color:G.goldLight, borderRadius:8,
      padding:"2px 8px", fontSize:11, fontWeight:900,
      border:`1px solid ${G.gold}`, letterSpacing:1, fontFamily:"Georgia,serif"
    }}>#{turno}</span>
  );
}

// ── OrderCard ────────────────────────────────────────────────────────
export function OrderCard({ pedido, onChangeEstado, G, abierto = false }) {
  const [open,setOpen]=useState(abierto);
  const est=ESTADOS[pedido.estado]||ESTADOS.nuevo;
  const fecha=pedido.creadoEn?.toDate
    ?pedido.creadoEn.toDate().toLocaleString("es-MX",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})
    :"—";
  const nextEstado=NEXT[pedido.estado];
  const origenLabel = pedido.origen==="pos"
    ? (pedido.mesa?"Mesa "+pedido.mesa:"Mostrador")
    : pedido.entrega==="recoger"?"Recoger":"Domicilio";

  // Semaphore border color
  let borderColor = est.color + "33";
  if (pedido.creadoEn?.toDate && pedido.estado !== "entregado") {
    const mins = Math.floor((Date.now() - pedido.creadoEn.toDate().getTime()) / 60_000);
    if      (mins <= 15) borderColor = "#27ae6055";
    else if (mins <= 25) borderColor = "#f39c1255";
    else                 borderColor = "#e74c3c88";
  }

  return (
    <div style={{background:G.cardBg,borderRadius:14,marginBottom:10,
      border:`2px solid ${borderColor}`,overflow:"hidden",
      transition:"border-color .5s,box-shadow .5s",
      boxShadow:pedido.estado==="nuevo"?`0 0 0 2px ${borderColor},0 4px 20px ${borderColor}44`:"0 2px 8px #0001"}}>
      <div style={{display:"flex",alignItems:"center",padding:"13px 16px",gap:10,
        borderBottom:open?`1px solid ${G.divider}`:"none",cursor:"pointer",
        background:open?"#faf6ef":"transparent"}}
        onClick={()=>setOpen(!open)}>
        <div style={{background:est.bg,border:`1.5px solid ${est.color}`,
          borderRadius:20,padding:"3px 10px",fontSize:11,fontWeight:800,color:est.color,whiteSpace:"nowrap",
          boxShadow:`0 2px 6px ${est.color}22`}}>
          <EstadoDot color={est.color} /> {est.label}</div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:"flex",alignItems:"center",gap:7,flexWrap:"wrap"}}>
            <p style={{color:G.dark,fontWeight:800,fontSize:14,margin:0,
              overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{pedido.nombre}</p>
            <TurnoTag turno={pedido.turno} G={G} />
          </div>
          <div style={{display:"flex",alignItems:"center",gap:7,marginTop:3,flexWrap:"wrap"}}>
            <p style={{color:G.textSub,fontSize:11,margin:0}}>{origenLabel}</p>
            {pedido.estado !== "entregado" && <PedidoTimer creadoEn={pedido.creadoEn} />}
          </div>
        </div>
        <div style={{textAlign:"right"}}>
          <p style={{color:G.gold,fontWeight:900,fontSize:17,margin:0,fontFamily:"Georgia,serif"}}>${pedido.totalFinal ?? pedido.total}</p>
          <p style={{color:G.textSub,fontSize:10,margin:"2px 0 0"}}>{fecha}</p>
        </div>
        <span style={{color:G.textSub,fontSize:12,marginLeft:4}}>{open?"▲":"▼"}</span>
      </div>
      {open&&(
        <div style={{padding:"14px 16px",background:"#fdfaf4"}}>
          <div style={{display:"flex",gap:12,marginBottom:10,flexWrap:"wrap"}}>
            {pedido.telefono&&<span style={{color:G.gold,fontSize:13,fontWeight:700}}>{pedido.telefono}</span>}
            {pedido.pago&&<span style={{background:G.warmGray,borderRadius:8,padding:"2px 10px",
              color:G.textSub,fontSize:12,fontWeight:600}}>
              {pedido.pago}</span>}
            {pedido.direccion&&<span style={{color:G.textSub,fontSize:12}}>{pedido.direccion}</span>}
          </div>

          {pedido.descuentoAplicado > 0 && (
            <div style={{background:"#fff8ee",borderRadius:9,padding:"9px 12px",marginBottom:10,
              border:`1px solid ${G.divider}`,display:"flex",gap:16,flexWrap:"wrap"}}>
              <span style={{color:G.textSub,fontSize:12}}>Subtotal: <strong>${pedido.subtotal}</strong></span>
              <span style={{color:"#c0392b",fontSize:12}}>
                Descuento ({pedido.tipoDescuento}): <strong>−${pedido.descuentoAplicado.toFixed(2)}</strong>
              </span>
              <span style={{color:G.gold,fontSize:12,fontWeight:900}}>Total: ${pedido.totalFinal?.toFixed(2)}</span>
            </div>
          )}

          <div style={{borderTop:`1px solid ${G.divider}`,paddingTop:10,marginBottom:10}}>
            {pedido.articulos?.map((a,i)=>(
              <div key={i} style={{display:"flex",justifyContent:"space-between",
                padding:"6px 0",borderBottom:`1px solid ${G.divider}22`}}>
                <div>
                  <span style={{color:G.dark,fontWeight:700,fontSize:13}}>
                    {a.cantidad>1&&`${a.cantidad}× `}{sinEmoji(a.nombre)}
                    {a.bomba&&<span style={{color:"#c0392b",fontSize:9,fontWeight:900,marginLeft:4,letterSpacing:.5}}>BOMBA</span>}
                  </span>
                  {a.preparacion&&<span style={{color:G.textSub,fontSize:11,marginLeft:5}}>({a.preparacion})</span>}
                  {a.protein&&<span style={{color:G.textSub,fontSize:11,marginLeft:5}}>({a.protein})</span>}
                  {a.salsa&&<span style={{color:G.textSub,fontSize:11,marginLeft:5}}>[{a.salsa}]</span>}
                  {a.alga !== null && a.alga !== undefined &&
                    <span style={{color:G.textSub,fontSize:11,marginLeft:5}}>({a.alga ? "Con alga" : "Sin alga"})</span>}
                  {a.extras?.length>0&&<span style={{color:G.textSub,fontSize:11,marginLeft:5}}>+{a.extras.join(",")}</span>}
                  {a.platExtras?.length>0&&<span style={{color:G.textSub,fontSize:11,marginLeft:5}}>+ {a.platExtras.join(", ")}</span>}
                  {a.itemsPaquete?.length>0&&<p style={{color:G.textSub,fontSize:11,margin:"3px 0 0"}}>{a.itemsPaquete.join(", ")}</p>}
                  {a.nota&&<p style={{color:"#d4850a",fontSize:11,margin:"3px 0 0",fontStyle:"italic",
                    background:"#fff8ee",borderRadius:6,padding:"2px 8px",display:"inline-block"}}>{a.nota}</p>}
                </div>
                <span style={{color:G.gold,fontWeight:800,fontSize:13,marginLeft:10}}>${a.subtotal}</span>
              </div>
            ))}
            {pedido.costoEnvio>0&&(
              <div style={{display:"flex",justifyContent:"space-between",padding:"6px 0"}}>
                <span style={{color:G.textSub,fontSize:13}}>Envío</span>
                <span style={{color:G.gold,fontWeight:800,fontSize:13}}>${pedido.costoEnvio}</span>
              </div>
            )}
          </div>
          {nextEstado&&(
            <button id={`btn-estado-${pedido.id}`} onClick={()=>onChangeEstado(pedido.id,nextEstado)} style={{
              width:"100%",padding:"10px",borderRadius:9,border:"none",
              background:ESTADOS[nextEstado].color,color:"#fff",
              fontWeight:800,fontSize:13,cursor:"pointer",
              boxShadow:`0 3px 12px ${ESTADOS[nextEstado].color}44`,
              transition:"filter .15s"}}>
              Marcar como "{ESTADOS[nextEstado].label}"</button>
          )}
          {!nextEstado&&<p style={{textAlign:"center",color:"#27ae60",fontSize:12,margin:0,fontWeight:700}}>Completado</p>}
        </div>
      )}
    </div>
  );
}

// ── useNewOrderAlert ─────────────────────────────────────────────────
function useNewOrderAlert(pedidos, playNewOrderBeep) {
  const intervalRef = useRef(null);

  useEffect(() => {
    const hasNew = pedidos.some(p => p.estado === "nuevo");
    if (hasNew) {
      if (!intervalRef.current) {
        // Immediately beep once, then every 15s
        playNewOrderBeep();
        intervalRef.current = setInterval(playNewOrderBeep, 15_000);
      }
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {};
  }, [pedidos, playNewOrderBeep]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
  }, []);
}

// ── Config ───────────────────────────────────────────────────────────
function Config({ G }) {
  const { configDocRef, pausado, setPausa, tenantId } = useTenant();
  const { brand, colors } = useTenantConfig();
  const [deliveryCost,setDeliveryCost]=useState(30);
  const [saved,setSaved]=useState(false);
  const [loading,setLoading]=useState(true);

  const [nombre, setNombre]   = useState(brand?.nombre || "");
  const [slogan, setSlogan]   = useState(brand?.slogan || "");
  const [whatsapp, setWhatsapp] = useState(brand?.whatsapp || "");
  const [logoUrl, setLogoUrl] = useState(brand?.logoUrl || "");
  const [colorGold, setColorGold] = useState(colors?.gold || "#B8892A");
  const [colorDark, setColorDark] = useState(colors?.dark || "#1C1208");
  const [colorGoldLight, setColorGoldLight] = useState(colors?.goldLight || "#C9A84C");
  const [savedBrand, setSavedBrand] = useState(false);

  useEffect(()=>{
    getDoc(configDocRef("general")).then(d=>{
      if(d.exists()&&d.data().deliveryCost!=null) setDeliveryCost(d.data().deliveryCost);
      setLoading(false);
    }).catch(()=>setLoading(false));
  },[]); // eslint-disable-line react-hooks/exhaustive-deps

  const save=async()=>{
    await setDoc(configDocRef("general"),{deliveryCost:Number(deliveryCost)},{merge:true});
    setSaved(true); setTimeout(()=>setSaved(false),2000);
  };

  const saveBrand = async () => {
    await setDoc(doc(db,"tenants",tenantId),{
      nombre: nombre.trim(), slogan: slogan.trim(),
      whatsapp: whatsapp.trim(), logoUrl: logoUrl.trim() || null,
      branding: { gold: colorGold, goldLight: colorGoldLight, dark: colorDark },
    },{merge:true});
    setSavedBrand(true); setTimeout(()=>setSavedBrand(false),2000);
  };

  if(loading) return <p style={{padding:20,color:G.textSub}}>Cargando configuración…</p>;

  return (
    <div style={{padding:20,maxWidth:560}}>
      <h3 style={{color:G.dark,fontFamily:"Georgia,serif",marginTop:0}}>Configuración</h3>

      {/* Pausa de Emergencia */}
      <div style={{background:pausado?"#fdecea":"#eafaf1",borderRadius:12,padding:20,
        border:`2px solid ${pausado?"#e74c3c":"#27ae60"}`,marginBottom:20}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
          <div>
            <p style={{color:pausado?"#e74c3c":"#27ae60",fontWeight:900,fontSize:15,margin:"0 0 4px"}}>
              {pausado?"Cocina PAUSADA":"Cocina Activa"}
            </p>
            <p style={{color:G.textSub,fontSize:12,margin:0}}>
              {pausado?"No se aceptan pedidos nuevos del menú digital.":"El menú digital acepta pedidos normalmente."}
            </p>
          </div>
          <button
            id="btn-toggle-pausa"
            onClick={()=>setPausa(!pausado)}
            style={{
              padding:"10px 20px",borderRadius:10,border:"none",cursor:"pointer",fontWeight:900,
              fontSize:13,transition:"all .2s",
              background:pausado?G.gold:"#e74c3c",
              color:pausado?G.dark:"#fff"
            }}
          >
            {pausado?"Reanudar":"Pausar"}
          </button>
        </div>
      </div>

      {/* Delivery cost */}
      <div style={{background:G.cardBg,borderRadius:12,padding:"20px",border:`1px solid ${G.divider}`,marginBottom:20}}>
        <p style={{color:G.textSub,fontSize:11,fontWeight:800,margin:"0 0 4px",letterSpacing:1}}>
          COSTO DE ENVÍO A DOMICILIO ($)</p>
        <p style={{color:G.textSub,fontSize:12,margin:"0 0 10px"}}>
          Este valor se aplica automáticamente cuando el cliente elige entrega a domicilio.</p>
        <input id="config-delivery-cost" type="number" value={deliveryCost} onChange={e=>setDeliveryCost(e.target.value)}
          style={{width:"100%",padding:"10px 14px",borderRadius:8,border:`1.5px solid ${G.gold}`,
            fontSize:20,fontWeight:900,color:G.dark,boxSizing:"border-box",fontFamily:"Georgia,serif"}} />
        <button id="btn-save-config" onClick={save} style={{width:"100%",marginTop:12,padding:"11px",borderRadius:9,
          border:"none",background:saved?"#27ae60":G.gold,color:saved?"#fff":G.dark,
          fontWeight:900,fontSize:15,cursor:"pointer",transition:"background .3s"}}>
          {saved?"Guardado":"Guardar cambios"}</button>
      </div>

      {/* Marca y personalización */}
      <div style={{background:G.cardBg,borderRadius:12,padding:"20px",border:`1px solid ${G.divider}`}}>
        <p style={{color:G.textSub,fontSize:11,fontWeight:800,margin:"0 0 4px",letterSpacing:1}}>
          MARCA Y PERSONALIZACIÓN</p>
        <p style={{color:G.textSub,fontSize:12,margin:"0 0 14px"}}>
          Esto se refleja en el menú del cliente, el ticket y el panel administrativo.
        </p>

        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          <div>
            <label style={cfgLabel(G)}>Nombre del negocio</label>
            <input value={nombre} onChange={e=>setNombre(e.target.value)} style={cfgInput(G)} />
          </div>
          <div>
            <label style={cfgLabel(G)}>Slogan</label>
            <input value={slogan} onChange={e=>setSlogan(e.target.value)} style={cfgInput(G)} />
          </div>
          <div>
            <label style={cfgLabel(G)}>WhatsApp (con código de país, sin signos)</label>
            <input value={whatsapp} onChange={e=>setWhatsapp(e.target.value)} placeholder="521234567890" style={cfgInput(G)} />
          </div>
          <div>
            <label style={cfgLabel(G)}>Logo (link directo a imagen, opcional)</label>
            <input value={logoUrl} onChange={e=>setLogoUrl(e.target.value)} placeholder="https://…" style={cfgInput(G)} />
          </div>

          <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
            <div>
              <label style={cfgLabel(G)}>Color principal</label>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <input type="color" value={colorGold} onChange={e=>setColorGold(e.target.value)}
                  style={{width:38,height:34,border:`1.5px solid ${G.divider}`,borderRadius:8,cursor:"pointer"}} />
                <input value={colorGold} onChange={e=>setColorGold(e.target.value)} style={{...cfgInput(G),width:90}} />
              </div>
            </div>
            <div>
              <label style={cfgLabel(G)}>Color claro / acento</label>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <input type="color" value={colorGoldLight} onChange={e=>setColorGoldLight(e.target.value)}
                  style={{width:38,height:34,border:`1.5px solid ${G.divider}`,borderRadius:8,cursor:"pointer"}} />
                <input value={colorGoldLight} onChange={e=>setColorGoldLight(e.target.value)} style={{...cfgInput(G),width:90}} />
              </div>
            </div>
            <div>
              <label style={cfgLabel(G)}>Color oscuro / fondo</label>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <input type="color" value={colorDark} onChange={e=>setColorDark(e.target.value)}
                  style={{width:38,height:34,border:`1.5px solid ${G.divider}`,borderRadius:8,cursor:"pointer"}} />
                <input value={colorDark} onChange={e=>setColorDark(e.target.value)} style={{...cfgInput(G),width:90}} />
              </div>
            </div>
          </div>

          <button id="btn-save-brand" onClick={saveBrand} style={{padding:"11px",borderRadius:9,
            border:"none",background:savedBrand?"#27ae60":G.gold,color:savedBrand?"#fff":G.dark,
            fontWeight:900,fontSize:15,cursor:"pointer",transition:"background .3s"}}>
            {savedBrand?"Guardado":"Guardar marca y colores"}</button>
        </div>
      </div>
    </div>
  );
}

const cfgLabel = (G) => ({
  display:"block", color:G.textSub, fontSize:10.5, fontWeight:800,
  letterSpacing:.8, margin:"0 0 5px", textTransform:"uppercase",
});
const cfgInput = (G) => ({
  width:"100%", boxSizing:"border-box", padding:"9px 12px", borderRadius:8,
  border:`1.5px solid ${G.divider}`, fontSize:13, fontFamily:"inherit",
  background:"#fff", color:G.dark, outline:"none",
});

// ── DashboardGerencial importado desde ./DashboardGerencial.jsx ──────

// ── Dashboard ─────────────────────────────────────────────────────────
function Dashboard({ empleado, onLogout }) {
  const { colRef, tenantId, pausado, playNewOrderBeep } = useTenant();
  const [tab,setTab]=useState("pedidos");
  const [verChecador,setVerChecador]=useState(false);
  const [pedidos,setPedidos]=useState([]);
  const [loading,setLoading]=useState(true);
  const [filtro,setFiltro]=useState("todos");
  const stablePlayBeep = useCallback(playNewOrderBeep, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { colors: G, brand, isSuspended: tenantSuspended } = useTenantConfig();

  useNewOrderAlert(pedidos, stablePlayBeep);

  useEffect(()=>{
    const q=query(colRef("pedidos"),orderBy("creadoEn","desc"),limit(500));
    return onSnapshot(q,snap=>{
      // Los pagos con tarjeta sin confirmar o rechazados no deben llegar a cocina
      setPedidos(snap.docs.map(d=>({id:d.id,...d.data({serverTimestamps:"estimate"})})).filter(esVenta));
      setLoading(false);
    },()=>setLoading(false));
  },[tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarEstado=async(id,estado)=>{
    try{ await updateDoc(doc(db,"tenants",tenantId,"pedidos",id),{estado}); }
    catch(e){ console.error(e); alert("No se pudo cambiar el estado del pedido."); }
  };

  const filtrados=filtro==="todos"?pedidos:pedidos.filter(p=>p.estado===filtro);
  const counts={
    todos:pedidos.length,
    nuevo:pedidos.filter(p=>p.estado==="nuevo").length,
    en_proceso:pedidos.filter(p=>p.estado==="en_proceso").length,
    listo:pedidos.filter(p=>p.estado==="listo").length,
    entregado:pedidos.filter(p=>p.estado==="entregado").length,
  };
  const pendiente=pedidos.filter(p=>p.estado!=="entregado").reduce((s,p)=>s+totalDe(p),0);
  const hayNuevos = counts.nuevo > 0;

  const TODAS_LAS_TABS = [
    {key:"pedidos", label:"Pedidos",            roles:["jefe","cajero"]},
    {key:"pos",     label:"Punto de Venta",     roles:["jefe","cajero"]},
    {key:"historial",label:"Historial",          roles:["jefe"]},
    {key:"menu",    label:"Menú",               roles:["jefe"]},
    {key:"config",  label:"Config",              roles:["jefe"]},
    {key:"dash",    label:"Dashboard Gerencial", roles:["jefe"]},
    {key:"nomina",  label:"Nómina",              roles:["jefe"]},
  ];
  const TABS = TODAS_LAS_TABS.filter(t => t.roles.includes(empleado.rol));

  // Venta de hoy — métrica rápida visible en la cabecera del panel
  const ventasHoy = (() => {
    const hoy = new Date(); hoy.setHours(0,0,0,0);
    return pedidos
      .filter(p => p.creadoEn?.toDate && p.creadoEn.toDate() >= hoy)
      .reduce((s,p) => s + (p.totalFinal ?? p.total ?? 0), 0);
  })();

  return (
    <div style={{minHeight:"100vh",background:G.offWhite,fontFamily:FONT_BODY}}>
      <style>{`
        @keyframes badgePulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.6;transform:scale(1.15)}}
        @keyframes beepRing{0%,100%{transform:scale(1)}20%,80%{transform:scale(1.08)}}
        .dash-tab:hover{color:${G.gold} !important;background:#ffffff12 !important;}
      `}</style>

      {/* Header — dos filas para no amontonar */}
      <div style={{background:G.dark,borderBottom:`2px solid ${G.gold}33`,
        boxShadow:"0 2px 16px #00000044",position:"sticky",top:0,zIndex:100}}>

        {/* Fila superior: marca + info + alertas + usuario + salir */}
        <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",padding:"8px 16px",gap:10,
          borderBottom:`1px solid #34302a44`}}>
          {/* Marca */}
          <div style={{display:"flex",alignItems:"baseline",gap:6}}>
            <p style={{color:G.gold,fontFamily:FONT_DISPLAY,fontSize:22,fontWeight:700,
              margin:0,letterSpacing:2,whiteSpace:"nowrap"}}>
              {(brand?.nombre || "PANEL").toUpperCase()}
            </p>
            <span style={{color:"#b9b0a0",fontSize:9,fontWeight:700,letterSpacing:1.5}}>ADMIN</span>
            <span style={{background:"#ffffff0e",color:"#b9b0a0",borderRadius:5,
              padding:"1px 6px",fontSize:9,fontWeight:700,border:"1px solid #34302a"}}>
              {tenantId}
            </span>
          </div>

          {/* Alertas */}
          {pausado && (
            <span style={{background:"#c0392b",color:"#fff",borderRadius:7,
              padding:"2px 10px",fontSize:11,fontWeight:900,
              animation:"badgePulse 1.2s ease infinite",border:"1px solid #e74c3c"}}>PAUSADO</span>
          )}
          {hayNuevos && !pausado && (
            <span style={{background:"#c0392b",color:"#fff",borderRadius:7,
              padding:"2px 10px",fontSize:11,fontWeight:900,
              animation:"beepRing 1.5s ease infinite"}}>
              {counts.nuevo} NUEVO{counts.nuevo>1?"S":""}
            </span>
          )}

          {/* Métricas rápidas */}
          <div style={{marginLeft:"auto",display:"flex",flexWrap:"wrap",justifyContent:"flex-end",alignItems:"center",gap:14}}>
            {empleado.rol==="jefe" && (
              <div style={{textAlign:"right"}}>
                <p style={{color:"#b9b0a0",fontSize:8,margin:0,letterSpacing:1,fontWeight:700}}>VENTAS HOY</p>
                <p style={{color:"#9fd9a8",fontWeight:900,fontSize:14,margin:0,fontFamily:"Georgia,serif"}}>
                  ${ventasHoy.toLocaleString()}</p>
              </div>
            )}
            <div style={{textAlign:"right"}}>
              <p style={{color:"#b9b0a0",fontSize:8,margin:0,letterSpacing:1,fontWeight:700}}>PENDIENTE</p>
              <p style={{color:G.gold,fontWeight:900,fontSize:14,margin:0,fontFamily:"Georgia,serif"}}>
                ${pendiente.toLocaleString()}</p>
            </div>
            <div style={{textAlign:"right",borderLeft:"1px solid #34302a",paddingLeft:12}}>
              <p style={{color:"#b9b0a0",fontSize:8,margin:0,letterSpacing:1,fontWeight:700}}>USUARIO</p>
              <p style={{color:"#b9b0a0",fontSize:11,margin:0,fontWeight:700}}>
                {empleado.nombre} <span style={{color:"#b9b0a0",fontSize:9}}>· {empleado.rol}</span>
              </p>
            </div>
            <button id="btn-logout" onClick={onLogout} style={{background:"none",
              border:`1px solid #34302a`,borderRadius:7,color:"#b9b0a0",
              padding:"4px 10px",fontSize:11,cursor:"pointer",transition:"all .15s",
              whiteSpace:"nowrap"}}>Salir</button>
          </div>
        </div>

        {/* Fila inferior: navegación de tabs */}
        <div style={{display:"flex",gap:1,padding:"0 16px",overflowX:"auto",scrollbarWidth:"none"}}>
          {TABS.map(t=>(
            <button key={t.key} id={`tab-${t.key}`} className="dash-tab" onClick={()=>setTab(t.key)} style={{
              padding:"9px 16px",border:"none",cursor:"pointer",
              borderBottom:`3px solid ${tab===t.key?G.gold:"transparent"}`,
              background:"transparent",
              color:tab===t.key?G.gold:"#b9b0a0",
              fontSize:12,fontWeight:700,transition:"all .18s",
              letterSpacing:.3,whiteSpace:"nowrap"}}>
              {t.label}
              {t.key==="pedidos" && counts.nuevo>0 && (
                <span style={{background:"#c0392b",color:"#fff",borderRadius:10,
                  padding:"1px 5px",fontSize:9,fontWeight:900,marginLeft:5}}>
                  {counts.nuevo}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {TABS.length===0 && (
        <div style={{textAlign:"center",padding:50}}>
          <p style={{color:G.textSub}}>Tu usuario solo puede registrar asistencia.</p>
          <button onClick={()=>setVerChecador(true)} style={{padding:"12px 28px",borderRadius:12,border:"none",
            background:G.gold,color:G.dark,fontWeight:700,fontSize:15,cursor:"pointer"}}>Abrir checador</button>
          {verChecador && <Checador G={G} onClose={()=>setVerChecador(false)} />}
        </div>
      )}
      {tab==="pos"&&<POS G={G} />}
      {tab==="historial"&&<Historial />}
      {tab==="menu"&&<GestorMenu />}
      {tab==="config"&&<Config G={G} />}
      {tab==="dash"&&<DashboardGerencial />}
      {tab==="nomina"&&<NominaPanel />}
      {tab==="pedidos"&&TABS.length>0&&(
        <div style={{padding:"14px 16px"}}>
          <div style={{display:"flex",gap:6,marginBottom:14,overflowX:"auto",paddingBottom:4}}>
            {[
              {key:"todos",label:"Todos",color:"#5a4a2a"},
              {key:"nuevo",label:"Nuevos",color:ESTADOS.nuevo.color},
              {key:"en_proceso",label:"En proceso",color:ESTADOS.en_proceso.color},
              {key:"listo",label:"Listos",color:ESTADOS.listo.color},
              {key:"entregado",label:"Entregados",color:ESTADOS.entregado.color},
            ].map(f=>(
              <button key={f.key} id={`filtro-${f.key}`} onClick={()=>setFiltro(f.key)} style={{
                padding:"7px 16px",borderRadius:20,cursor:"pointer",whiteSpace:"nowrap",
                border:`2px solid ${filtro===f.key?f.color:G.divider}`,
                background:filtro===f.key?f.color:"#fff",
                color:filtro===f.key?"#fff":G.textSub,
                fontWeight:700,fontSize:12,transition:"all .18s",
                boxShadow:filtro===f.key?`0 2px 10px ${f.color}44`:"none"}}>
                {f.label}{counts[f.key]>0&&(
                  <span style={{background:"rgba(255,255,255,.25)",
                    borderRadius:10,padding:"1px 6px",fontSize:10,marginLeft:5}}>
                    {counts[f.key]}</span>
                )}
              </button>
            ))}
          </div>
          {loading&&<p style={{textAlign:"center",color:G.textSub,padding:40}}>Cargando pedidos…</p>}
          {!loading&&filtrados.length===0&&(
            <div style={{textAlign:"center",padding:40}}>
              <p style={{color:G.textSub}}>No hay pedidos {filtro!=="todos"?`"${ESTADOS[filtro]?.label}"`:""}</p>
            </div>
          )}
          {filtrados.map(p=>(
            <OrderCard key={p.id} pedido={p} onChangeEstado={cambiarEstado} G={G} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Root ─────────────────────────────────────────────────────────────
function Admin() {
  const [empleado, setEmpleado] = useState(null);
  const { colors: G } = useTenantConfig();

  // Mismas tipografías del menú del cliente
  useEffect(() => {
    if (document.getElementById("shk-fonts")) return;
    const l = document.createElement("link");
    l.id = "shk-fonts"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Jost:wght@400;500;600;700&display=swap";
    document.head.appendChild(l);
  }, []);

  if (!empleado) return <AdminLogin G={G} onLogin={setEmpleado} />;

  if (empleado.rol === "cocinero")
    return <KDS empleado={empleado} onLogout={() => setEmpleado(null)} />;

  // cajero y jefe comparten Dashboard; las pestañas se filtran por rol adentro
  return <Dashboard empleado={empleado} onLogout={() => setEmpleado(null)} />;
}
