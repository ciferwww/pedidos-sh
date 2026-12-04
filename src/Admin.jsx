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
import { ROLES, TAB_LABELS, normalizarRol } from "./roles";
import Mesas from "./Mesas";
import EstadoPedidos from "./EstadoPedidos";
import Inventario from "./Inventario";
import Imagenes from "./Imagenes";
import Marca from "./Marca";
import { sonar, desbloquear } from "./sonidos";
import BotonSonido from "./BotonSonido";
import { cancelarPedido } from "./cancelar";
import { limpiarBorradores } from "./borradores";
import { nombreCompleto } from "./accesos";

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

const ORIGEN_BADGE = {
  pos:      { label: "POS",      bg: "#f3eee4", color: "#5a4a2a" },
  whatsapp: { label: "WhatsApp", bg: "#eafaf1", color: "#1a7a40" },
  web:      { label: "Web",      bg: "#eef4ff", color: "#1d5fa7" },
};

const chipOpt = {
  display: "inline-block",
  padding: "2px 8px",
  borderRadius: 6,
  fontSize: 11,
  fontWeight: 600,
  background: "#f3efe7",
  color: "#4a443b",
};

// ── OrderCard ────────────────────────────────────────────────────────
export function OrderCard({ pedido, onChangeEstado, onCancelar, G, abierto = false }) {
  const [open,setOpen]=useState(abierto);
  const est=ESTADOS[pedido.estado]||ESTADOS.nuevo;
  const fecha=pedido.creadoEn?.toDate
    ?pedido.creadoEn.toDate().toLocaleString("es-MX",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})
    :"—";
  const nextEstado=NEXT[pedido.estado];
  const origenLabel = pedido.origen==="pos"
    ? (pedido.mesa?"Mesa "+pedido.mesa:"Mostrador")
    : pedido.entrega==="recoger"?"Recoger":"Domicilio";
  const canal = ORIGEN_BADGE[pedido.origen] || ORIGEN_BADGE.web;
  const totalArticulos = (pedido.articulos || []).reduce((s, a) => s + (a.cantidad || 1), 0);

  // Semaphore border color
  let accentColor = est.color;
  let borderColor = est.color + "44";
  if (pedido.creadoEn?.toDate && pedido.estado !== "entregado") {
    const mins = Math.floor((Date.now() - pedido.creadoEn.toDate().getTime()) / 60_000);
    if      (mins <= 15) { accentColor = "#27ae60"; borderColor = "#27ae6055"; }
    else if (mins <= 25) { accentColor = "#f39c12"; borderColor = "#f39c1266"; }
    else                 { accentColor = "#e74c3c"; borderColor = "#e74c3c99"; }
  }

  return (
    <div className="adm-order-card" style={{
      background:G.cardBg, borderRadius:16,
      border:`1.5px solid ${pedido.estado==="nuevo" ? borderColor : G.divider}`,
      overflow:"hidden",
      boxShadow:pedido.estado==="nuevo"
        ? `0 8px 28px ${borderColor}44, 0 2px 10px rgba(0,0,0,.06)`
        : "0 4px 16px rgba(10,10,10,.05)",
    }}>
      {/* Barra superior de estado */}
      <div style={{ height:4, background: `linear-gradient(90deg, ${est.color}, ${accentColor})` }} />

      <div style={{
        display:"flex", alignItems:"flex-start", padding:"14px 16px", gap:12,
        borderBottom:open?`1px solid ${G.divider}`:"none", cursor:"pointer",
        background:open?G.offWhite:"transparent", transition:"background .2s",
      }}
        onClick={()=>setOpen(!open)}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:"flex",alignItems:"center",gap:7,flexWrap:"wrap",marginBottom:6}}>
            <span style={{
              background:est.bg, border:`1px solid ${est.color}66`,
              borderRadius:999, padding:"3px 10px", fontSize:11, fontWeight:800, color:est.color, whiteSpace:"nowrap",
              display:"inline-flex", alignItems:"center",
            }}>
              <EstadoDot color={est.color} /> {est.label}
            </span>
            <TurnoTag turno={pedido.turno} G={G} />
            <span style={{
              background:canal.bg, color:canal.color, borderRadius:999,
              padding:"2px 9px", fontSize:10.5, fontWeight:700,
            }}>{canal.label} · {origenLabel}</span>
            {pedido.estado !== "entregado" && <PedidoTimer creadoEn={pedido.creadoEn} />}
          </div>
          <p style={{color:G.dark,fontWeight:800,fontSize:16,margin:0,
            overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{pedido.nombre}</p>
          <p style={{color:G.textSub,fontSize:11.5,margin:"3px 0 0"}}>
            {totalArticulos} {totalArticulos===1?"artículo":"artículos"} · {fecha}
            {pedido.pago ? ` · ${pedido.pago}` : ""}
          </p>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <p style={{color:G.goldBg,fontWeight:700,fontSize:24,margin:0,fontFamily:FONT_DISPLAY,lineHeight:1}}>
            ${(pedido.totalFinal ?? pedido.total ?? 0).toLocaleString("es-MX")}
          </p>
          <span style={{
            display:"inline-block", marginTop:6, padding:"2px 8px", borderRadius:999,
            background:G.warmGray, color:G.textSub, fontSize:10.5, fontWeight:700,
          }}>
            {open?"Ocultar ▲":"Ver detalle ▼"}
          </span>
        </div>
      </div>

      {open&&(
        <div style={{padding:"14px 16px 16px",background:G.offWhite}}>
          {(pedido.telefono || pedido.pago || pedido.direccion) && (
            <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap",alignItems:"center"}}>
              {pedido.telefono&&(
                <a href={`tel:${String(pedido.telefono).replace(/\D/g,"")}`} onClick={e=>e.stopPropagation()}
                  style={{background:G.offWhite,border:`1px solid ${G.gold}55`,borderRadius:8,padding:"4px 10px",
                    color:G.goldBg,fontSize:12,fontWeight:700,textDecoration:"none"}}>
                  Tel: {pedido.telefono}
                </a>
              )}
              {pedido.pago&&(
                <span style={{background:G.warmGray,borderRadius:8,padding:"4px 10px",
                  color:G.dark,fontSize:12,fontWeight:700,textTransform:"capitalize"}}>
                  Pago: {pedido.pago}
                </span>
              )}
              {pedido.direccion&&(
                <span style={{background:G.cardBg,border:`1px solid ${G.divider}`,borderRadius:8,padding:"4px 10px",
                  color:G.textSub,fontSize:12,flex:"1 1 200px"}}>
                  Dir: {pedido.direccion}
                </span>
              )}
            </div>
          )}

          {pedido.descuentoAplicado > 0 && (
            <div style={{background:G.offWhite,borderRadius:10,padding:"9px 12px",marginBottom:12,
              border:`1px solid ${G.divider}`,display:"flex",gap:16,flexWrap:"wrap",alignItems:"center"}}>
              <span style={{color:G.textSub,fontSize:12}}>Subtotal: <strong>${pedido.subtotal}</strong></span>
              <span style={{color:"#c0392b",fontSize:12}}>
                Descuento ({pedido.tipoDescuento}): <strong>−${pedido.descuentoAplicado.toFixed(2)}</strong>
              </span>
              <span style={{color:G.goldBg,fontSize:12,fontWeight:800,marginLeft:"auto"}}>
                Total: ${pedido.totalFinal?.toFixed(2)}
              </span>
            </div>
          )}

          <div style={{
            background:G.cardBg, border:`1px solid ${G.divider}`, borderRadius:12,
            padding:"4px 12px", marginBottom:12,
          }}>
            {pedido.articulos?.map((a,i)=>{
              const opciones = [
                a.preparacion,
                a.protein,
                a.salsa ? `Salsa ${a.salsa}` : "",
                a.alga !== null && a.alga !== undefined ? (a.alga ? "Con alga" : "Sin alga") : "",
                ...(a.extras || []).map(x => `+ ${x}`),
                ...(a.platExtras || []).map(p => `+ ${p}`),
              ].filter(Boolean);
              return (
                <div key={i} style={{
                  display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:10,
                  padding:"10px 0", borderBottom:i < pedido.articulos.length - 1 ? `1px solid ${G.divider}88` : "none",
                }}>
                  <div style={{minWidth:0,flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                      <span style={{
                        background:G.dark, color:G.goldLight, borderRadius:6,
                        padding:"1px 7px", fontSize:11.5, fontWeight:800,
                      }}>{a.cantidad || 1}×</span>
                      <span style={{color:G.dark,fontWeight:700,fontSize:13.5}}>{sinEmoji(a.nombre)}</span>
                      {a.bomba&&(
                        <span style={{background:"#fdecea",color:"#c0392b",border:"1px solid #e74c3c55",
                          borderRadius:6,padding:"1px 6px",fontSize:9.5,fontWeight:900,letterSpacing:.5}}>BOMBA</span>
                      )}
                    </div>
                    {opciones.length > 0 && (
                      <div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:5}}>
                        {opciones.map((op, idx) => <span key={idx} style={chipOpt}>{op}</span>)}
                      </div>
                    )}
                    {a.itemsPaquete?.length>0&&(
                      <p style={{color:G.textSub,fontSize:11.5,margin:"4px 0 0"}}>{a.itemsPaquete.join(", ")}</p>
                    )}
                    {a.nota&&(
                      <p style={{color:"#9a5b07",fontSize:11.5,margin:"5px 0 0",fontStyle:"italic",fontWeight:600,
                        background:"#fff6e5",border:`1px solid ${G.gold}44`,borderRadius:7,padding:"3px 9px",display:"inline-block"}}>
                        Nota: {a.nota}
                      </p>
                    )}
                  </div>
                  <span style={{color:G.goldBg,fontWeight:800,fontSize:14,whiteSpace:"nowrap"}}>${a.subtotal}</span>
                </div>
              );
            })}
            {pedido.costoEnvio>0&&(
              <div style={{display:"flex",justifyContent:"space-between",padding:"9px 0",borderTop:`1px dashed ${G.divider}`}}>
                <span style={{color:G.textSub,fontSize:12.5,fontWeight:600}}>Costo de envío</span>
                <span style={{color:G.goldBg,fontWeight:800,fontSize:13}}>${pedido.costoEnvio}</span>
              </div>
            )}
          </div>

          {nextEstado&&(
            <button id={`btn-estado-${pedido.id}`} className="adm-state-btn" onClick={()=>onChangeEstado(pedido.id,nextEstado)} style={{
              width:"100%",padding:"11px 14px",borderRadius:11,border:"none",
              background:ESTADOS[nextEstado].color,color:"#fff",
              fontWeight:800,fontSize:13.5,cursor:"pointer",
              boxShadow:`0 4px 14px ${ESTADOS[nextEstado].color}44`,
              transition:"transform .18s, filter .18s, box-shadow .18s"}}>
              Marcar como "{ESTADOS[nextEstado].label}" →</button>
          )}
          {onCancelar && nextEstado && (
            <button onClick={()=>onCancelar(pedido)} style={{width:"100%",marginTop:8,padding:9,borderRadius:11,
              border:"1.5px solid #c0392b66",background:"transparent",color:"#a93226",fontWeight:700,fontSize:12.5,cursor:"pointer"}}>
              Cancelar pedido</button>
          )}
          {!nextEstado&&(
            <div style={{textAlign:"center",padding:"6px 10px",borderRadius:9,background:"#eafaf1",color:"#1a7a40",fontSize:12,fontWeight:800}}>
              Pedido completado y entregado
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── useNewOrderAlert ─────────────────────────────────────────────────
function useNewOrderAlert(pedidos, playNewOrderBeep, activo = true) {
  const intervalRef = useRef(null);

  useEffect(() => {
    const hasNew = activo && pedidos.some(p => p.estado === "nuevo");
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
  }, [pedidos, playNewOrderBeep, activo]);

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
    const costo=Number(deliveryCost);
    if(deliveryCost===""||!(costo>=0)) return alert("Escribe un costo de envío válido (0 o más).");
    try{ await setDoc(configDocRef("general"),{deliveryCost:costo},{merge:true}); }
    catch(e){ console.error(e); return alert("No se pudo guardar. Revisa la conexión."); }
    setSaved(true); setTimeout(()=>setSaved(false),2000);
  };

  const saveBrand = async () => {
    const numero = whatsapp.replace(/\D/g, "");
    if (numero && numero.length < 10) return alert("El WhatsApp necesita al menos 10 dígitos.");
    try { await setDoc(doc(db,"tenants",tenantId),{
      nombre: nombre.trim(), slogan: slogan.trim(),
      whatsapp: numero, logoUrl: logoUrl.trim() || null,
      branding: { gold: colorGold, goldLight: colorGoldLight, dark: colorDark },
    },{merge:true}); }
    catch (e) { console.error(e); return alert("No se pudo guardar. Revisa la conexión."); }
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
  background:G.cardBg, color:G.dark, outline:"none",
});

// ── DashboardGerencial importado desde ./DashboardGerencial.jsx ──────

// ── Dashboard ─────────────────────────────────────────────────────────
function Dashboard({ empleado, onLogout }) {
  const { colRef, tenantId, pausado, playNewOrderBeep } = useTenant();
  const puesto = ROLES[empleado.rol] || { label: empleado.rol, titulo: "Asistencia", color: "#B9B0A0", tabs: [] };
  const [tab,setTab]=useState(puesto.tabs[0] || "");
  const [verChecador,setVerChecador]=useState(false);
  const [pedidos,setPedidos]=useState([]);
  const [loading,setLoading]=useState(true);
  const [filtro,setFiltro]=useState("todos");
  const [busquedaPedido,setBusquedaPedido]=useState("");
  const [canalFiltro,setCanalFiltro]=useState("todos");
  const [vistaPedidos,setVistaPedidos]=useState("grid"); // "grid" | "tablero"
  const stablePlayBeep = useCallback(playNewOrderBeep, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { colors: G, brand, isSuspended: tenantSuspended } = useTenantConfig();

  // Solo caja y jefe necesitan la alarma; cocina tiene la suya
  useNewOrderAlert(pedidos, stablePlayBeep, ["jefe","cajero"].includes(empleado.rol) && tab !== "cocina");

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

  const qPedido = busquedaPedido.trim().toLowerCase();
  const coincidePedido = (p) => {
    const canal = p.origen || "web";
    if (canalFiltro !== "todos" && canal !== canalFiltro) return false;
    if (!qPedido) return true;
    return [p.nombre, p.turno, p.mesa, p.telefono, p.direccion]
      .some(v => String(v || "").toLowerCase().includes(qPedido));
  };
  const filtrados = pedidos.filter(p => (filtro==="todos" || p.estado===filtro) && coincidePedido(p));
  const counts={
    todos:pedidos.length,
    nuevo:pedidos.filter(p=>p.estado==="nuevo").length,
    en_proceso:pedidos.filter(p=>p.estado==="en_proceso").length,
    listo:pedidos.filter(p=>p.estado==="listo").length,
    entregado:pedidos.filter(p=>p.estado==="entregado").length,
  };
  const puedeCobrar = ["jefe","cajero"].includes(empleado.rol);
  const cancelar = puedeCobrar ? (p) => cancelarPedido(doc(db,"tenants",tenantId,"pedidos",p.id), p, empleado) : undefined;

  // Avisa a quien entrega cuando cocina marca un pedido como listo
  const listosVistos = useRef(null);
  useEffect(() => {
    if (loading) return;
    const ids = pedidos.filter(p => p.estado === "listo").map(p => p.id);
    if (listosVistos.current && ids.some(id => !listosVistos.current.has(id))
      && ["jefe","cajero","mesero"].includes(empleado.rol)) sonar("listo");
    listosVistos.current = new Set(ids);
  }, [pedidos, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const pendiente=pedidos.filter(p=>p.estado!=="entregado").reduce((s,p)=>s+totalDe(p),0);
  const hayNuevos = counts.nuevo > 0;

  const TABS = puesto.tabs.map(key => ({ key, label: TAB_LABELS[key] }));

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
        @keyframes admRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
        .dash-tab{position:relative;}
        @media (max-width:700px){
          .adm-header{position:static !important;}
          .adm-puesto-titulo,.adm-kpi-head,.adm-user-text{display:none;}
          .adm-header img{height:44px !important;}
        }
        .dash-tab:hover{color:${G.goldLight} !important;background:rgba(255,255,255,.07) !important;}
        .dash-logout:hover{background:rgba(231,76,60,.18) !important;border-color:#e74c3c !important;color:#fff !important;}
        .adm-order-card{animation:admRise .35s cubic-bezier(.2,.7,.2,1) both;transition:transform .25s cubic-bezier(.2,.7,.2,1),box-shadow .25s,border-color .25s;}
        .adm-order-card:hover{transform:translateY(-3px);box-shadow:0 14px 32px rgba(10,10,10,.11) !important;}
        .adm-state-btn:hover{transform:translateY(-1px);filter:brightness(1.06);}
        .adm-state-btn:active{transform:scale(.98);}
        .adm-kpi-card{transition:transform .22s,border-color .22s,box-shadow .22s;}
        .adm-kpi-card:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(10,10,10,.08);}
        .adm-orders-grid{display:grid;gap:14px;align-items:start;grid-template-columns:repeat(auto-fill,minmax(min(360px,100%),1fr));}
        .adm-kanban{display:grid;gap:16px;align-items:start;grid-template-columns:repeat(3,minmax(0,1fr));}
        @media (max-width:980px){.adm-kanban{grid-template-columns:1fr;}}
      `}</style>

      {/* Header ejecutivo */}
      <header className="adm-header" style={{
        background:`linear-gradient(135deg, ${G.dark} 0%, #1a140e 58%, #2a1e10 100%)`,
        borderBottom:`4px solid ${puesto.color}`,
        boxShadow:"0 8px 28px rgba(0,0,0,.32)",
        position:"sticky", top:0, zIndex:100, overflow:"hidden",
      }}>
        <div style={{
          position:"absolute", width:280, height:280, borderRadius:"50%", filter:"blur(60px)",
          background:"rgba(226,188,126,.16)", top:-160, left:-60, pointerEvents:"none",
        }} />

        {/* Fila superior */}
        <div style={{
          position:"relative", maxWidth:1400, margin:"0 auto",
          display:"flex", flexWrap:"wrap", alignItems:"center", padding:"11px 18px", gap:12,
          borderBottom:"1px solid rgba(226,188,126,.16)",
        }}>
          {/* Marca con la tipografía original y puesto */}
          <div style={{display:"flex",alignItems:"center",gap:11}}>
            <Marca alto={64} />
            <div>
              <span style={{background:puesto.color, color:G.dark, borderRadius:999, padding:"3px 10px", fontSize:11, fontWeight:900}}>
                {puesto.label}</span>
              <p className="adm-puesto-titulo" style={{margin:"4px 0 0", color:"#d6cbb7", fontSize:12}}>{puesto.titulo}</p>
            </div>
          </div>

          {/* Alertas */}
          {pausado && (
            <span style={{
              background:"#c0392b", color:"#fff", borderRadius:999,
              padding:"4px 12px", fontSize:11, fontWeight:900,
              animation:"badgePulse 1.2s ease infinite", border:"1px solid #e74c3c",
            }}>COCINA PAUSADA</span>
          )}
          {hayNuevos && !pausado && ["jefe","cajero"].includes(empleado.rol) && (
            <span style={{
              background:"#c0392b", color:"#fff", borderRadius:999,
              padding:"4px 12px", fontSize:11, fontWeight:900,
              animation:"beepRing 1.5s ease infinite", boxShadow:"0 4px 12px rgba(192,57,43,.45)",
            }}>
              {counts.nuevo} PEDIDO{counts.nuevo>1?"S":""} NUEVO{counts.nuevo>1?"S":""}
            </span>
          )}

          {/* Métricas y usuario */}
          <div style={{marginLeft:"auto",display:"flex",flexWrap:"wrap",justifyContent:"flex-end",alignItems:"center",gap:10}}>
            {empleado.rol==="jefe" && (
              <div className="adm-kpi-head" style={{
                background:"rgba(123,227,160,.1)", border:"1px solid rgba(123,227,160,.28)",
                borderRadius:11, padding:"5px 12px", textAlign:"right",
              }}>
                <p style={{color:"#b8e8c8",fontSize:9,margin:0,letterSpacing:.9,fontWeight:800}}>VENTAS HOY</p>
                <p style={{color:"#8ef0b2",fontWeight:700,fontSize:20,margin:0,fontFamily:FONT_DISPLAY,lineHeight:1.05}}>
                  ${ventasHoy.toLocaleString("es-MX")}</p>
              </div>
            )}
            {["jefe","cajero"].includes(empleado.rol) && (
            <div className="adm-kpi-head" style={{
              background:"rgba(226,188,126,.12)", border:`1px solid ${G.gold}55`,
              borderRadius:11, padding:"5px 12px", textAlign:"right",
            }}>
              <p style={{color:"#e5d3b0",fontSize:9,margin:0,letterSpacing:.9,fontWeight:800}}>EN CURSO</p>
              <p style={{color:G.goldLight,fontWeight:700,fontSize:20,margin:0,fontFamily:FONT_DISPLAY,lineHeight:1.05}}>
                ${pendiente.toLocaleString("es-MX")}</p>
            </div>
            )}

            <BotonSonido />
            <button id="btn-checador-header" onClick={()=>setVerChecador(true)} style={{background:G.gold,border:"none",borderRadius:999,
              color:G.dark,padding:"8px 16px",fontSize:12.5,fontWeight:800,cursor:"pointer"}}>Checador</button>

            <div style={{
              display:"flex", alignItems:"center", gap:9,
              background:"rgba(255,255,255,.06)", border:"1px solid rgba(255,255,255,.14)",
              borderRadius:999, padding:"4px 6px 4px 10px",
            }}>
              <div style={{
                width:28, height:28, borderRadius:"50%", background:G.gold, color:G.dark,
                display:"flex", alignItems:"center", justifyContent:"center",
                fontWeight:900, fontSize:12,
              }}>
                {String(empleado.nombre || "U").trim().charAt(0).toUpperCase()}
              </div>
              <div className="adm-user-text" style={{lineHeight:1.15}}>
                <p style={{color:"#f5efe4",fontSize:12,margin:0,fontWeight:700}}>{empleado.nombre}</p>
                <p style={{color:G.goldLight,fontSize:10,margin:0,fontWeight:700,}}>{puesto.label}</p>
              </div>
              <button id="btn-logout" className="dash-logout" onClick={onLogout} style={{
                background:"rgba(255,255,255,.08)", border:"1px solid rgba(255,255,255,.18)",
                borderRadius:999, color:"#ece8df", padding:"5px 12px", fontSize:11.5, fontWeight:700,
                cursor:"pointer", transition:"all .18s", whiteSpace:"nowrap",
              }}>Salir</button>
            </div>
          </div>
        </div>

        {/* Fila inferior: navegación de tabs */}
        <div style={{
          position:"relative", maxWidth:1400, margin:"0 auto",
          display:"flex", gap:4, padding:"7px 16px", overflowX:"auto", scrollbarWidth:"none",
        }}>
          {TABS.map(t=>{
            const active = tab===t.key;
            return (
              <button key={t.key} id={`tab-${t.key}`} className="dash-tab" onClick={()=>setTab(t.key)} style={{
                padding:"8px 15px", border:"none", borderRadius:10, cursor:"pointer",
                background:active ? G.gold : "transparent",
                color:active ? G.dark : "#cfc6b6",
                fontSize:12.5, fontWeight:800, transition:"all .18s",
                letterSpacing:.2, whiteSpace:"nowrap",
                boxShadow:active ? `0 4px 14px ${G.gold}44` : "none",
                display:"inline-flex", alignItems:"center", gap:6,
              }}>
                {t.label}
                {t.key==="pedidos" && counts.nuevo>0 && (
                  <span style={{
                    background:active ? G.dark : "#c0392b",
                    color:active ? G.goldLight : "#fff",
                    borderRadius:999, padding:"1px 7px", fontSize:10, fontWeight:900,
                  }}>
                    {counts.nuevo}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Content */}
      {verChecador && <Checador G={G} onClose={()=>setVerChecador(false)} />}
      {TABS.length===0 && (
        <div style={{textAlign:"center",padding:50}}>
          <p style={{color:G.textSub}}>Tu usuario solo puede registrar asistencia.</p>
          <button onClick={()=>setVerChecador(true)} style={{padding:"14px 30px",borderRadius:12,border:"none",
            background:G.gold,color:G.dark,fontWeight:700,fontSize:16,cursor:"pointer"}}>Abrir checador</button>
        </div>
      )}
      {tab==="mesas"&&<Mesas pedidos={pedidos} onCambiarEstado={cambiarEstado} onCancelar={cancelar} G={G} empleado={empleado}
        puedeCobrar={["jefe","cajero"].includes(empleado.rol)} puedeConfigurar={empleado.rol==="jefe"} />}
      {tab==="estado"&&<EstadoPedidos pedidos={pedidos} onCambiarEstado={cambiarEstado} onCancelar={cancelar} G={G} />}
      {tab==="cocina"&&<KDS empleado={empleado} embebido />}
      {tab==="inventario"&&<Inventario />}
      {tab==="imagenes"&&<Imagenes />}
      {tab==="pos"&&<POS G={G} />}
      {tab==="historial"&&<Historial />}
      {tab==="menu"&&<GestorMenu />}
      {tab==="config"&&<Config G={G} />}
      {tab==="dash"&&<DashboardGerencial />}
      {tab==="nomina"&&<NominaPanel sinEmpleados={empleado.rol==="contadora"} />}
      {tab==="pedidos"&&(
        <div style={{maxWidth:1320,margin:"0 auto",padding:"20px 18px 60px"}}>
          {/* Encabezado ejecutivo de Pedidos */}
          <div style={{
            background:G.dark,borderRadius:18,padding:"18px 20px",marginBottom:16,
            borderBottom:`3px solid ${G.gold}`,position:"relative",overflow:"hidden",
            display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:14,
            boxShadow:"0 12px 30px rgba(10,10,10,.16)",
          }}>
            <div>
              <h2 style={{margin:0,color:G.goldLight,fontFamily:FONT_DISPLAY,fontSize:30,fontWeight:700,lineHeight:1.05}}>
                Centro de Pedidos
              </h2>
              <p style={{margin:"4px 0 0",color:"#c4baa5",fontSize:12.5}}>
                Seguimiento en vivo de cocina, mostrador, WhatsApp y menú digital
              </p>
            </div>
            <div style={{display:"flex",gap:6,background:"rgba(255,255,255,.08)",padding:4,borderRadius:12,border:"1px solid rgba(255,255,255,.14)"}}>
              {[
                { key:"grid", label:"Cuadrícula" },
                { key:"tablero", label:"Tablero cocina" },
              ].map(v => (
                <button key={v.key} onClick={() => setVistaPedidos(v.key)} style={{
                  padding:"7px 14px",borderRadius:9,border:"none",cursor:"pointer",fontSize:12,fontWeight:700,
                  transition:"all .18s",
                  background:vistaPedidos===v.key?G.gold:"transparent",
                  color:vistaPedidos===v.key?G.dark:"#ece8df",
                }}>{v.label}</button>
              ))}
            </div>
          </div>

          {/* KPIs rápidos */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(175px,1fr))",gap:12,marginBottom:16}}>
            {[
              { key:"nuevo", label:"Nuevos por atender", val:counts.nuevo, color:ESTADOS.nuevo.color, sub:"Requieren confirmación" },
              { key:"en_proceso", label:"En cocina", val:counts.en_proceso, color:ESTADOS.en_proceso.color, sub:"Preparándose ahora" },
              { key:"listo", label:"Listos", val:counts.listo, color:ESTADOS.listo.color, sub:"Para entregar o recoger" },
              { key:"todos", label:"En curso", val:`$${pendiente.toLocaleString("es-MX")}`, color:G.goldBg, sub:`${counts.nuevo + counts.en_proceso + counts.listo} pedidos activos` },
            ].map(k => (
              <button key={k.key} className="adm-kpi-card" onClick={() => { setVistaPedidos("grid"); setFiltro(k.key); }} style={{
                textAlign:"left",background:G.cardBg,borderRadius:14,padding:"14px 16px",cursor:"pointer",
                border:`1.5px solid ${filtro===k.key && vistaPedidos==="grid" ? k.color : G.divider}`,
                borderTop:`3px solid ${k.color}`,fontFamily:"inherit",
              }}>
                <p style={{margin:0,fontSize:11,fontWeight:800,color:G.textSub,letterSpacing:.6,textTransform:"uppercase"}}>{k.label}</p>
                <p style={{margin:"4px 0 2px",fontFamily:FONT_DISPLAY,fontSize:30,fontWeight:700,color:G.dark,lineHeight:1}}>{k.val}</p>
                <p style={{margin:0,fontSize:11,color:G.textSub}}>{k.sub}</p>
              </button>
            ))}
          </div>

          {/* Barra de búsqueda y filtros */}
          <div style={{
            background:G.cardBg,borderRadius:16,padding:"14px 16px",border:`1px solid ${G.divider}`,
            marginBottom:18,display:"flex",flexDirection:"column",gap:12,
          }}>
            <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
              <input
                value={busquedaPedido}
                onChange={e=>setBusquedaPedido(e.target.value)}
                placeholder="Buscar por cliente, #turno, mesa o teléfono…"
                style={{
                  flex:"1 1 240px",padding:"9px 13px",borderRadius:10,border:`1.5px solid ${G.divider}`,
                  fontSize:13,fontFamily:"inherit",background:G.offWhite,color:G.dark,outline:"none",
                }}
              />
              <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                {[
                  ["todos","Todos los canales"],
                  ["web","Menú digital"],
                  ["pos","POS"],
                  ["whatsapp","WhatsApp"],
                ].map(([val, lbl]) => (
                  <button key={val} onClick={()=>setCanalFiltro(val)} style={{
                    padding:"7px 12px",borderRadius:999,cursor:"pointer",fontSize:11.5,fontWeight:700,
                    border:`1.5px solid ${canalFiltro===val ? G.gold : G.divider}`,
                    background:canalFiltro===val ? `${G.gold}24` : G.cardBg,
                    color:canalFiltro===val ? G.dark : G.textSub,transition:"all .15s",
                  }}>{lbl}</button>
                ))}
              </div>
            </div>

            {vistaPedidos==="grid" && (
              <div style={{display:"flex",gap:6,overflowX:"auto",paddingBottom:2}}>
                {[
                  {key:"todos",label:"Todos",color:"#5a4a2a"},
                  {key:"nuevo",label:"Nuevos",color:ESTADOS.nuevo.color},
                  {key:"en_proceso",label:"En proceso",color:ESTADOS.en_proceso.color},
                  {key:"listo",label:"Listos",color:ESTADOS.listo.color},
                  {key:"entregado",label:"Entregados",color:ESTADOS.entregado.color},
                ].map(f=>(
                  <button key={f.key} id={`filtro-${f.key}`} onClick={()=>setFiltro(f.key)} style={{
                    padding:"7px 15px",borderRadius:20,cursor:"pointer",whiteSpace:"nowrap",
                    border:`1.5px solid ${filtro===f.key?f.color:G.divider}`,
                    background:filtro===f.key?f.color:G.cardBg,
                    color:filtro===f.key?"#fff":G.textSub,
                    fontWeight:700,fontSize:12,transition:"all .18s",
                    boxShadow:filtro===f.key?`0 4px 12px ${f.color}44`:"none"}}>
                    {f.label}
                    {counts[f.key]>0&&(
                      <span style={{
                        background:filtro===f.key?"rgba(255,255,255,.25)":G.warmGray,
                        color:filtro===f.key?"#fff":G.dark,
                        borderRadius:10,padding:"1px 7px",fontSize:10,marginLeft:6,fontWeight:800}}>
                        {counts[f.key]}</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading&&<p style={{textAlign:"center",color:G.textSub,padding:40}}>Cargando pedidos…</p>}

          {!loading && vistaPedidos==="grid" && (
            <>
              {filtrados.length===0 ? (
                <div style={{textAlign:"center",padding:48,background:G.cardBg,borderRadius:16,border:`1px dashed ${G.divider}`}}>
                  <p style={{color:G.dark,fontFamily:FONT_DISPLAY,fontSize:24,margin:"0 0 4px"}}>Sin pedidos que mostrar</p>
                  <p style={{color:G.textSub,fontSize:13,margin:0}}>
                    {qPedido ? "Prueba con otro término de búsqueda." : `No hay pedidos ${filtro!=="todos"?`en estado "${ESTADOS[filtro]?.label}"`:""}.`}
                  </p>
                </div>
              ) : (
                <div className="adm-orders-grid">
                  {filtrados.map(p=>(
                    <OrderCard key={p.id} pedido={p} onChangeEstado={cambiarEstado} onCancelar={cancelar} G={G} />
                  ))}
                </div>
              )}
            </>
          )}

          {!loading && vistaPedidos==="tablero" && (
            <div className="adm-kanban">
              {[
                { key:"nuevo", titulo:"Nuevos", est:ESTADOS.nuevo },
                { key:"en_proceso", titulo:"En proceso", est:ESTADOS.en_proceso },
                { key:"listo", titulo:"Listos", est:ESTADOS.listo },
              ].map(col => {
                const itemsCol = pedidos.filter(p => p.estado === col.key && coincidePedido(p));
                return (
                  <div key={col.key} style={{
                    background:G.warmGray,borderRadius:16,padding:12,
                    border:`1px solid ${G.divider}`,minHeight:220,
                  }}>
                    <div style={{
                      display:"flex",alignItems:"center",justifyContent:"space-between",
                      padding:"4px 6px 10px",marginBottom:10,borderBottom:`2px solid ${col.est.color}`,
                    }}>
                      <span style={{fontWeight:800,fontSize:13,color:G.dark,display:"flex",alignItems:"center"}}>
                        <EstadoDot color={col.est.color} /> {col.titulo}
                      </span>
                      <span style={{
                        background:col.est.color,color:"#fff",borderRadius:999,
                        padding:"1px 9px",fontSize:11,fontWeight:800,
                      }}>{itemsCol.length}</span>
                    </div>
                    {itemsCol.length===0 ? (
                      <p style={{textAlign:"center",color:G.textSub,fontSize:12,padding:"28px 10px"}}>Sin pedidos</p>
                    ) : (
                      <div style={{display:"flex",flexDirection:"column",gap:12}}>
                        {itemsCol.map(p => (
                          <OrderCard key={p.id} pedido={p} onChangeEstado={cambiarEstado} onCancelar={cancelar} G={G} abierto />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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

  const salir = () => { limpiarBorradores(); setEmpleado(null); };

  if (!empleado) return <AdminLogin G={G} onLogin={(e) => { desbloquear(); sonar("confirmado"); setEmpleado({
    ...e, nombre: nombreCompleto(e), rol: normalizarRol(e.rol),
  }); }} />;

  if (empleado.rol === "cocinero")
    return <KDS empleado={empleado} onLogout={salir} />;

  // cajero y jefe comparten Dashboard; las pestañas se filtran por rol adentro
  return <Dashboard empleado={empleado} onLogout={salir} />;
}
