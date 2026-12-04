import { useState, useEffect, useRef, useCallback } from "react";
import { getDoc, onSnapshot, doc } from "firebase/firestore";
import { useTenant, useTenantConfig, useIsClosedHours, TenantProvider } from "./TenantContext";
import { genericDescFor } from "./GestorMenu";
import {
  PROTEINS_SUSHI, PROTEINS_BURGER, PROTEINS_PLAT, SAUCES_BONELESS, SAUCES_ROLL, SUSHI_EXTRAS,
  BOMBA_PRICE, EXTRA_SUSHI, EXTRA_PLAT, referenciaWeb, esPlatilloSushi, fusionarExtrasMenu,
} from "./pedidos";
import Marca from "./Marca";
import DatosPago from "./DatosPago";
import { PAGOS_EN_LINEA, hayCLABE, hayLink, NOMBRE_PAGO } from "./configPagos";
import Landing, { FONT_DISPLAY, FONT_BODY, FoodImg, useLogo } from "./Landing";


// 

export default function AppRoot() {
  return (
    <TenantProvider>
      <App />
    </TenantProvider>
  );
}

// ────────────────────────────────────────────────────────────────────
const WHATSAPP_NUMBER = "526442049243";

const G = {
  gold:      "#C28E43", goldLight: "#E2BC7E", goldBg: "#8A5A2B",
  dark:      "#0A0A0A", offWhite:  "#E6DECF", warmGray: "#D8CDB9",
  textMain:  "#0A0A0A", textSub:   "#3D362A", divider: "#C5B698",
  cardBg:    "#F0E9DB", green: "#25D366",
};

// Opciones de preparación del rollo (editar aquí si cambian)
const PREPARACIONES   = ["Natural","Empanizado"];


const ALL_TAGS = ["Picante","Popular","Individual"];

const Chip = ({ label, active, onClick, danger, small }) => (
  <button id={`chip-${label}`} onClick={onClick} style={{
    padding: small ? "3px 10px" : "5px 13px", borderRadius:20, cursor:"pointer",
    border:`1.5px solid ${active?(danger?"#c0392b":G.gold):G.divider}`,
    background: active?(danger?"#c0392b":G.gold):"transparent",
    color: active?(danger?"#fff":G.dark):G.textSub,
    fontSize: small?11:12, fontWeight:700, transition:"all .15s", whiteSpace:"nowrap"
  }}>{label}</button>
);

const Divider = () => <div style={{borderTop:`1px solid ${G.divider}`,margin:"10px 0"}} />;

const Label = ({children}) => (
  <p style={{color:G.gold,fontSize:11,fontWeight:800,letterSpacing:1.5,
    textTransform:"uppercase",margin:"0 0 6px"}}>{children}</p>
);

// 
function BannerCierre({ pausado }) {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <div style={{
      position:"fixed", top:0, left:0, right:0, zIndex:500,
      background: pausado
        ? "linear-gradient(90deg,#7b0000,#c0392b)"
        : "linear-gradient(90deg,#0A0A0A,#8A5A2B)",
      borderBottom:`2px solid ${pausado?"#ff6b6b":G.goldLight}`,
      padding:"10px 20px", maxWidth:640, margin:"0 auto",
      display:"flex", alignItems:"center", gap:10,
      boxShadow:"0 4px 20px rgba(0,0,0,.4)",
      animation:"slideDown .35s ease"
    }}>
      <style>{`@keyframes slideDown{from{transform:translateY(-100%)}to{transform:translateY(0)}}`}</style>
      <div style={{flex:1}}>
        <p style={{color:"#fff",fontWeight:900,fontSize:13,margin:0}}>
          {pausado ? "Cocina en pausa — No se aceptan pedidos en este momento" : "Establecimiento cerrado"}
        </p>
        <p style={{color:"rgba(255,255,255,.8)",fontSize:11,margin:0}}>
          Horario de atención: 12:00 PM a 11:30 PM
        </p>
      </div>
      <button onClick={()=>setVisible(false)} style={{
        background:"none", border:"none", color:"rgba(255,255,255,.7)",
        fontSize:18, cursor:"pointer", padding:0
      }}>✕</button>
    </div>
  );
}

// ── barraa de busqueda, no creo dejarla
function SearchBar({ value, onChange }) {
  return (
    <div style={{padding:"0 0 8px"}}>
      <div style={{position:"relative"}}>
        <input
          id="search-menu"
          type="text"
          value={value}
          onChange={e=>onChange(e.target.value)}
          placeholder="Buscar platillo..."
          style={{
            width:"100%", boxSizing:"border-box",
            padding:"9px 36px 9px 12px",
            border:`1.5px solid ${G.divider}`, borderRadius:10,
            fontSize:13, fontFamily:"inherit",
            background:G.cardBg, color:G.textMain, outline:"none",
            transition:"border-color .15s"
          }}
          onFocus={e=>{ e.target.style.borderColor=G.gold; }}
          onBlur={e=>{ e.target.style.borderColor=G.divider; }}
        />
        {value && (
          <button onClick={()=>onChange("")} style={{
            position:"absolute", right:10, top:"50%", transform:"translateY(-50%)",
            background:"none", border:"none", cursor:"pointer",
            color:G.textSub, fontSize:16, padding:0, lineHeight:1
          }}>✕</button>
        )}
      </div>
    </div>
  );
}

// ── TagPills ─────────────────────────────────────────────────────────
function TagPills({ active, onChange }) {
  return (
    <div style={{
      display:"flex", gap:6, padding:"0 0 14px",
      overflowX:"auto", scrollbarWidth:"none"
    }}>
      {ALL_TAGS.map(tag => {
        const isActive = active.includes(tag);
        return (
          <button
            key={tag}
            id={`tag-pill-${tag}`}
            onClick={() => onChange(isActive ? active.filter(t=>t!==tag) : [...active,tag])}
            style={{
              padding:"4px 12px", borderRadius:20, cursor:"pointer",
              border:`1.5px solid ${isActive ? G.gold : G.divider}`,
              background: isActive ? G.gold : G.cardBg,
              color: isActive ? G.dark : G.textSub,
              fontSize:12, fontWeight:700, whiteSpace:"nowrap",
              transition:"all .15s"
            }}
          >
            {tag}
          </button>
        );
      })}
    </div>
  );
}

// ── Estilos de layout del menú ───────────────────────────────────────
const SHK_CSS = `
  .shk-inner { max-width:1180px; margin:0 auto; padding:0 16px; }
  .shk-header { background:${G.dark}; border-bottom:3px solid ${G.gold}; position:sticky; top:0; z-index:150; transition:margin-top .3s; }
  .shk-header-row { display:flex; align-items:center; gap:12px; height:64px; }
  .shk-cats { position:sticky; top:64px; z-index:140; background:${G.offWhite}; border-bottom:1px solid ${G.divider}; }
  .shk-cats-row { display:flex; gap:8px; overflow-x:auto; padding:10px 16px; scrollbar-width:none; max-width:1180px; margin:0 auto; }
  .shk-cats-row::-webkit-scrollbar { display:none; }
  .shk-layout { display:grid; grid-template-columns:minmax(0,1fr); gap:24px; padding-top:18px; padding-bottom:110px; }
  .shk-cartpanel { display:none; position:sticky; top:140px; align-self:start; }
  .shk-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
  .shk-root button, .shk-root input, .shk-root textarea { font-family:inherit; }
  .shk-card { position:relative; background:${G.cardBg}; border:1px solid ${G.divider}; border-radius:16px; overflow:hidden;
    display:flex; flex-direction:column; -webkit-tap-highlight-color:transparent;
    animation:shkIn .5s cubic-bezier(.2,.7,.2,1) both;
    transition:transform .35s cubic-bezier(.2,.7,.2,1), box-shadow .35s, border-color .35s; }
  .shk-card > * { position:relative; z-index:1; }
  .shk-card::before { content:""; position:absolute; inset:0; z-index:0; opacity:0; pointer-events:none;
    background:linear-gradient(160deg, ${G.gold}00 25%, ${G.gold}38 100%); transition:opacity .4s; }
  .shk-card::after { content:""; position:absolute; left:0; bottom:0; width:100%; height:4px; z-index:2;
    background:linear-gradient(90deg, ${G.gold}, ${G.goldLight}); transform:scaleX(0); transform-origin:left;
    transition:transform .45s ease; }
  .shk-card:hover { transform:translateY(-8px); border-color:${G.gold}; box-shadow:0 20px 44px rgba(10,10,10,.2); }
  .shk-card:hover::before { opacity:1; }
  .shk-card:hover::after { transform:scaleX(1); }
  .shk-card:hover .shk-card-name { color:${G.goldBg}; }
  .shk-card:hover .shk-pedir { transform:translateY(-2px) scale(1.08); box-shadow:0 6px 16px ${G.gold}66; }
  .shk-pedir { transition:transform .25s, box-shadow .25s; }
  .shk-back { background:none; border:1.5px solid ${G.goldLight}88; color:${G.goldLight}; border-radius:999px;
    padding:7px 14px; font-size:13px; font-weight:600; cursor:pointer; transition:background .2s, color .2s; }
  .shk-back:hover { background:${G.goldLight}; color:${G.dark}; }
  @keyframes shkIn { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:none; } }
  .shk-card-img { position:relative; aspect-ratio:4/3; background:${G.warmGray}; overflow:hidden;
    display:flex; align-items:center; justify-content:center; }
  .shk-card-img img { width:100%; height:100%; object-fit:cover; display:block; transition:transform .35s ease; }
  .shk-card:hover .shk-card-img img { transform:scale(1.07); }
  .shk-card-name { color:${G.dark}; font-weight:700; font-size:19px; margin:0 0 4px; font-family:${FONT_DISPLAY}; line-height:1.15; transition:color .3s; }
  .shk-card-desc { color:${G.textSub}; font-size:12px; margin:0; line-height:1.4;
    display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  .shk-sheet-overlay { position:fixed; inset:0; background:rgba(10,10,10,.72); z-index:400;
    display:flex; align-items:flex-end; justify-content:center; }
  .shk-sheet { background:${G.offWhite}; width:100%; max-width:540px; max-height:92vh; display:flex; flex-direction:column;
    border-radius:20px 20px 0 0; overflow:hidden; animation:shkUp .25s ease; }
  @keyframes shkUp { from{transform:translateY(40px);opacity:0} to{transform:translateY(0);opacity:1} }
  .shk-opt-row:focus-visible, .shk-card:focus-visible, .shk-cats-row button:focus-visible, button:focus-visible {
    outline:2px solid ${G.gold}; outline-offset:2px; }
  @media (min-width:640px) {
    .shk-grid { grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; }
    .shk-sheet-overlay { align-items:center; }
    .shk-sheet { border-radius:20px; }
  }
  @media (min-width:960px) {
    .shk-layout { grid-template-columns:minmax(0,1fr) 340px; padding-bottom:40px; }
    .shk-cartpanel { display:block; }
    .shk-cartbar { display:none !important; }
  }
  .shk-sheet { max-height:92dvh; }
  @media (max-height:560px) { .shk-sheet-foto { height:80px !important; } }
  .shk-modal { max-height:90vh; max-height:92dvh; }
  .shk-modal-head { flex-shrink:0; }
  .shk-modal-body { min-height:0; -webkit-overflow-scrolling:touch; overscroll-behavior:contain; padding-bottom:calc(24px + env(safe-area-inset-bottom)) !important; }
  @media (max-width:639px) {
    .shk-root input, .shk-root textarea, .shk-root select { font-size:16px !important; }
    .shk-modal { max-height:none; height:100%; border-radius:0 !important; }
    .shk-step-label { display:none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .shk-sheet, .shk-card, .shk-card-img img { animation:none; transition:none; }
  }
`;

const TAG_COLORS = { Picante:"#e74c3c", Popular:"#C28E43", Individual:"#2980b9" };

// Resumen corto de las opciones elegidas en un artículo del carrito
const itemDetail = (i) => [
  i.protein,
  i.preparacion,
  i.sauce,
  i.bomba && "Bomba",
  ...(i.extras || []),
  ...(i.platExtras || []).map(p => `+ ${p}`),
  i.alga === false && "Sin alga",
].filter(Boolean).join(", ");

const OptTitle = ({ children, required, hint }) => (
  <div style={{display:"flex",alignItems:"baseline",gap:8,margin:"0 0 8px",flexWrap:"wrap"}}>
    <span style={{color:G.dark,fontWeight:800,fontSize:14}}>{children}</span>
    {required && (
      <span style={{background:G.dark,color:G.goldLight,fontSize:10,fontWeight:700,
        padding:"2px 8px",borderRadius:10}}>Obligatorio</span>
    )}
    {hint && <span style={{color:G.textSub,fontSize:12}}>{hint}</span>}
  </div>
);

// ── Selector de entrega (domicilio / recoger) ────────────────────────
function DeliveryPicker({ value, onChange }) {
  const opts = [
    { val:"domicilio", label:"A domicilio", sub:"Te lo llevamos" },
    { val:"recoger",   label:"Recoger",     sub:"Listo en el restaurante" },
  ];
  return (
    <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",padding:"14px 0 2px"}}>
      <span style={{color:G.dark,fontWeight:800,fontSize:14}}>¿Cómo lo quieres?</span>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        {opts.map(o => {
          const on = value === o.val;
          return (
            <button key={o.val} id={`entrega-${o.val}`} onClick={()=>onChange(o.val)} style={{
              display:"flex",alignItems:"center",gap:8,padding:"8px 14px",borderRadius:12,cursor:"pointer",
              border:`1.5px solid ${on?G.gold:G.divider}`,
              background:on?`${G.gold}1f`:G.cardBg, textAlign:"left", transition:"all .15s"
            }}>
              <span>
                <span style={{display:"block",color:on?G.goldBg:G.dark,fontWeight:800,fontSize:13}}>{o.label}</span>
                <span style={{display:"block",color:G.textSub,fontSize:11}}>{o.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Tarjeta de producto ──────────────────────────────────────────────
function ProductCard({ item, onOpen, disabled, index = 0 }) {
  return (
    <div className="shk-card"
      onClick={()=>!disabled && onOpen(item)}
      style={{opacity:disabled?0.55:1, cursor:disabled?"not-allowed":"pointer", animationDelay:`${Math.min(index,8)*45}ms`}}>
      <div className="shk-card-img">
        <FoodImg src={item.imagen} alt={item.name} categoria={item.categoria} />
        {item.tags?.length > 0 && (
          <div style={{position:"absolute",top:8,left:8,display:"flex",gap:4,flexWrap:"wrap"}}>
            {item.tags.map(t => (
              <span key={t} style={{background:"rgba(10,10,10,.82)",color:"#fff",borderRadius:10,
                padding:"2px 8px",fontSize:10,fontWeight:700}}>{t}</span>
            ))}
          </div>
        )}
      </div>
      <div style={{padding:"10px 12px 12px",display:"flex",flexDirection:"column",flex:1}}>
        <p className="shk-card-name">{item.name}</p>
        <p className="shk-card-desc">{item.desc || genericDescFor(item.categoria)}</p>
        <div style={{marginTop:"auto",paddingTop:10,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
          <span style={{color:G.dark,fontWeight:700,fontSize:22,fontFamily:FONT_DISPLAY}}>${item.price}</span>
          <button id={`add-${item.id}`} className="shk-pedir" disabled={disabled}
            onClick={e=>{ e.stopPropagation(); if(!disabled) onOpen(item); }}
            style={{padding:"6px 14px",borderRadius:9,border:`1.5px solid ${G.gold}`,background:G.gold,
              color:G.dark,fontSize:12,fontWeight:800,cursor:disabled?"not-allowed":"pointer"}}>
            Pedir
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Ventana del producto (opciones, nota, cantidad) ──────────────────
function ProductSheet({ item, onAdd, onClose, disabled }) {
  const [protein,    setProtein]    = useState(null);
  const [sauce,      setSauce]      = useState(null);
  const [bomba,      setBomba]      = useState(false);
  const [extras,     setExtras]     = useState([]);
  const [platExtras, setPlatExtras] = useState([]);
  const [alga,       setAlga]       = useState(true);
  const [preparacion,setPreparacion]= useState(null);
  const [note,       setNote]       = useState("");
  const [qty,        setQty]        = useState(1);
  const [error,      setError]      = useState("");

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (setter) => (v) => setter(prev => prev.includes(v) ? prev.filter(x=>x!==v) : [...prev, v]);

  const esSushi = esPlatilloSushi(item);
  const extraCost = (esSushi ? extras.length * EXTRA_SUSHI : 0)
                  + (item.hasExtras ? platExtras.length * EXTRA_PLAT : 0)
                  + (bomba ? BOMBA_PRICE : 0);
  const total = (item.price + extraCost) * qty;

  const proteins = item.hasBurgerProtein ? PROTEINS_BURGER
                 : item.hasProtein       ? PROTEINS_SUSHI
                 : [];

  const doAdd = () => {
    if (disabled) return;
    if (item.hasProtein && !protein)       return setError("Elige una proteína.");
    if (item.hasBurgerProtein && !protein) return setError("Elige la carne de tu hamburguesa.");
    if (item.sauceOptions && !sauce)       return setError("Elige una salsa.");
    if (esSushi && !preparacion)           return setError("Elige cómo quieres tu rollo.");
    onAdd({
      ...item, protein, sauce, bomba, extras, platExtras,
      alga: esSushi ? alga : null,
      preparacion: esSushi ? preparacion : null,
      note, qty, totalPrice: total,
    });
    onClose();
  };

  return (
    <div className="shk-sheet-overlay" onClick={onClose}>
      <div className="shk-sheet" onClick={e=>e.stopPropagation()}>
        {/* Cabecera con foto */}
        <div style={{position:"relative",flexShrink:0}}>
          <div className="shk-sheet-foto" style={{position:"relative",height:190,background:G.dark,overflow:"hidden"}}>
            <FoodImg src={item.imagen} alt={item.name} categoria={item.categoria} />
          </div>
          <button onClick={onClose} aria-label="Cerrar" style={{
            position:"absolute",top:10,right:10,width:34,height:34,borderRadius:"50%",border:"none",
            background:"rgba(10,10,10,.8)",color:"#fff",fontSize:16,cursor:"pointer"}}>✕</button>
        </div>

        <div style={{overflowY:"auto",padding:"16px 18px 8px",flex:1}}>
          <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"flex-start"}}>
            <h3 style={{margin:0,color:G.dark,fontFamily:FONT_DISPLAY,fontSize:20,lineHeight:1.2}}>{item.name}</h3>
            <span style={{color:G.gold,fontWeight:900,fontSize:19,fontFamily:FONT_DISPLAY}}>${item.price}</span>
          </div>
          <p style={{color:G.textSub,fontSize:13,margin:"6px 0 0",lineHeight:1.5}}>
            {item.desc || genericDescFor(item.categoria)}
          </p>

          {proteins.length > 0 && (
            <div style={{marginTop:18}}>
              <OptTitle required>{item.hasBurgerProtein ? "Carne" : "Proteína"}</OptTitle>
              <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                {proteins.map(p => (
                  <Chip key={p} label={p} active={protein===p} onClick={()=>{setProtein(p);setError("");}} />
                ))}
              </div>
            </div>
          )}

          {esSushi && (
            <div style={{marginTop:18}}>
              <OptTitle required>Preparación</OptTitle>
              <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                {PREPARACIONES.map(p => (
                  <Chip key={p} label={p} active={preparacion===p} onClick={()=>{setPreparacion(p);setError("");}} />
                ))}
              </div>
            </div>
          )}

          {item.sauceOptions && (
            <div style={{marginTop:18}}>
              <OptTitle required>Salsa</OptTitle>
              <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                {(item.sauceOptions === "roll" ? SAUCES_ROLL : SAUCES_BONELESS).map(s => (
                  <Chip key={s} label={s} active={sauce===s} onClick={()=>{setSauce(s);setError("");}} />
                ))}
              </div>
            </div>
          )}

          {esSushi && (
            <>
              <div style={{marginTop:18}}>
                <OptTitle hint={`+$${EXTRA_SUSHI} cada uno`}>Ingredientes extra</OptTitle>
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  {SUSHI_EXTRAS.map(e => (
                    <Chip key={e} label={`${e} (+$${EXTRA_SUSHI})`} active={extras.includes(e)} onClick={()=>toggle(setExtras)(e)} />
                  ))}
                </div>
                {extras.includes("Ingrediente extra") && (
                  <p style={{color:G.goldBg,fontSize:11.5,margin:"6px 0 0",fontWeight:600}}>
                    Especifica qué ingrediente extra deseas en las instrucciones especiales.
                  </p>
                )}
              </div>
              <div style={{marginTop:18}}>
                <OptTitle>Alga</OptTitle>
                <div style={{display:"flex",gap:6}}>
                  <Chip label="Con alga" active={alga===true}  onClick={()=>setAlga(true)} />
                  <Chip label="Sin alga" active={alga===false} onClick={()=>setAlga(false)} />
                </div>
              </div>
              <div style={{marginTop:18}}>
                <Chip label={`Convertir en Bomba +$${BOMBA_PRICE}`} active={bomba} onClick={()=>setBomba(!bomba)} danger />
                {bomba && <p style={{color:G.textSub,fontSize:12,margin:"6px 0 0"}}>
                  Va con Philadelphia, aguacate y pepino por fuera.</p>}
              </div>
            </>
          )}

          {item.hasExtras && (
            <div style={{marginTop:18,background:G.offWhite,borderRadius:10,padding:"12px 14px",border:`1px solid ${G.divider}`}}>
              <OptTitle hint={`+$${EXTRA_PLAT} cada una`}>Proteína extra</OptTitle>
              <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                {PROTEINS_PLAT.map(p => (
                  <Chip key={p} label={p} active={platExtras.includes(p)} onClick={()=>toggle(setPlatExtras)(p)} />
                ))}
              </div>
            </div>
          )}

          <div style={{marginTop:18}}>
            <OptTitle>Instrucciones especiales</OptTitle>
            <textarea value={note} onChange={e=>setNote(e.target.value)} rows={2}
              placeholder="Sin picante, extra queso, sin cebolla…"
              style={{width:"100%",background:G.cardBg,border:`1px solid ${G.divider}`,borderRadius:10,
                color:G.textMain,fontSize:13,padding:"9px 11px",resize:"none",boxSizing:"border-box",fontFamily:"inherit"}} />
          </div>
        </div>

        {/* Pie fijo: error, cantidad y botón */}
        <div style={{padding:"10px 18px 16px",borderTop:`1px solid ${G.divider}`,background:G.cardBg,flexShrink:0}}>
          {error && (
            <p role="alert" style={{color:"#c0392b",fontSize:13,fontWeight:700,margin:"0 0 8px"}}>{error}</p>
          )}
          <div style={{display:"flex",alignItems:"center",gap:14}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <button onClick={()=>setQty(Math.max(1,qty-1))} aria-label="Menos" style={qBtn(G)}>−</button>
              <span style={{fontWeight:800,color:G.dark,minWidth:20,textAlign:"center",fontSize:16}}>{qty}</span>
              <button onClick={()=>setQty(qty+1)} aria-label="Más" style={qBtn(G)}>+</button>
            </div>
            <button id={`confirm-add-${item.id}`} onClick={doAdd} disabled={disabled} style={{
              flex:1,padding:"13px 18px",borderRadius:12,border:"none",background:G.gold,color:G.dark,
              fontWeight:900,fontSize:15,cursor:disabled?"not-allowed":"pointer",opacity:disabled?0.5:1,
              display:"flex",justifyContent:"space-between"}}>
              <span>Agregar al pedido</span><span>${total}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Carrito lateral (solo escritorio) ────────────────────────────────
function CartPanel({ cart, total, count, onRemove, onCheckout, disabled }) {
  return (
    <aside className="shk-cartpanel">
      <div style={{background:G.cardBg,border:`1px solid ${G.divider}`,borderRadius:16,overflow:"hidden"}}>
        <div style={{background:G.dark,padding:"12px 16px",borderBottom:`2px solid ${G.gold}`}}>
          <p style={{color:G.goldLight,fontFamily:FONT_DISPLAY,fontWeight:900,fontSize:16,margin:0}}>
            Tu pedido{count>0 ? ` (${count})` : ""}
          </p>
        </div>
        <div style={{padding:"12px 16px",maxHeight:"46vh",overflowY:"auto"}}>
          {cart.length === 0 ? (
            <p style={{color:G.textSub,fontSize:13,margin:"6px 0",lineHeight:1.5}}>
              Todavía no agregas nada. Elige un platillo del menú para empezar.
            </p>
          ) : cart.map((it, i) => (
            <div key={i} style={{display:"flex",gap:8,padding:"8px 0",borderBottom:i<cart.length-1?`1px solid ${G.divider}`:"none"}}>
              <div style={{flex:1,minWidth:0}}>
                <p style={{margin:0,color:G.dark,fontWeight:800,fontSize:13}}>{it.qty}× {it.name}</p>
                {itemDetail(it) && <p style={{margin:"2px 0 0",color:G.textSub,fontSize:11,lineHeight:1.4}}>{itemDetail(it)}</p>}
              </div>
              <div style={{textAlign:"right"}}>
                <p style={{margin:0,color:G.dark,fontWeight:800,fontSize:13}}>${it.totalPrice}</p>
                <button onClick={()=>onRemove(i)} style={{background:"none",border:"none",color:"#c0392b",
                  fontSize:11,fontWeight:700,cursor:"pointer",padding:0,marginTop:2}}>Quitar</button>
              </div>
            </div>
          ))}
        </div>
        <div style={{padding:"12px 16px 16px",borderTop:`1px solid ${G.divider}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:10}}>
            <span style={{color:G.textSub,fontSize:13,fontWeight:700}}>Subtotal</span>
            <span style={{color:G.gold,fontWeight:900,fontSize:20,fontFamily:FONT_DISPLAY}}>${total}</span>
          </div>
          <button id="btn-ver-pedido-panel" onClick={onCheckout} disabled={!count||disabled} style={{
            width:"100%",padding:"12px",borderRadius:11,border:"none",background:G.gold,color:G.dark,
            fontWeight:900,fontSize:14,cursor:(!count||disabled)?"not-allowed":"pointer",
            opacity:(!count||disabled)?0.5:1}}>
            Continuar con el pedido
          </button>
        </div>
      </div>
    </aside>
  );
}

const qBtn = (G) => ({
  width:32,height:32,borderRadius:"50%",
  border:`1.5px solid ${G.divider}`,background:G.cardBg,
  color:G.dark,fontSize:17,cursor:"pointer",
  display:"flex",alignItems:"center",justifyContent:"center"
});

// ── Barra inferior del carrito (celular) ─────────────────────────────
function CartBar({ count, total, onClick }) {
  if (!count) return null;
  return (
    <div className="shk-cartbar" style={{position:"fixed",bottom:0,left:0,right:0,
      background:G.dark,borderTop:`2px solid ${G.gold}`,padding:"12px 20px",zIndex:200,
      display:"flex",alignItems:"center",justifyContent:"space-between"}}>
      <div>
        <p style={{color:"#aaa",fontSize:11,margin:0}}>{count} artículo{count!==1?"s":""}</p>
        <p style={{color:G.goldLight,fontWeight:900,fontSize:19,margin:0,fontFamily:FONT_DISPLAY}}>${total}</p>
      </div>
      <button id="btn-ver-pedido" onClick={onClick} style={{
        background:G.gold,border:"none",borderRadius:11,color:G.dark,
        fontWeight:900,fontSize:14,padding:"10px 22px",cursor:"pointer"}}>Ver pedido →</button>
    </div>
  );
}


// ── OrderTracker ───────────────────────────────────────────────────────
function OrderTracker({ orderId, onClose }) {

  const { db, tenantId } = useTenant();
  const [pedido, setPedido] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!orderId || !tenantId || !db) return;
    setPedido(null);
    setNotFound(false);

    const unsub = onSnapshot(
      doc(db, "tenants", tenantId, "pedidos", orderId),
      (snap) => {
        if (snap.exists()) setPedido({ id: snap.id, ...snap.data() });
        else setNotFound(true);
      },
      () => setNotFound(true)
    );
    return unsub;
  }, [orderId, tenantId, db]);

  if (notFound) {
    return (
      <div style={{padding:40,textAlign:"center"}}>
        <p style={{color:G.textSub,fontSize:15,marginBottom:18}}>
          No encontramos este pedido. Puede que el link haya caducado.
        </p>
        {onClose && (
          <button onClick={onClose} style={{padding:"12px 24px",borderRadius:12,border:"none",
            background:G.gold,color:G.dark,fontWeight:900,fontSize:15,cursor:"pointer"}}>
            Ir al Menú
          </button>
        )}
      </div>
    );
  }

  if(!pedido) return <div style={{padding:40,textAlign:"center",color:G.textSub}}>Cargando estado...</div>;

  if (pedido.estado === "pendiente_pago") {
    return (
      <div style={{background:G.offWhite,minHeight:"100vh",padding:20,maxWidth:640,margin:"0 auto",fontFamily:FONT_BODY}}>
        <div style={{background:G.cardBg,borderRadius:16,padding:32,border:`1px solid ${G.divider}`,textAlign:"center"}}>
          <p style={{color:G.gold,fontWeight:900,fontSize:18,margin:"0 0 8px"}}>Confirmando tu pago…</p>
          <p style={{color:G.textSub,fontSize:13,margin:0}}>
            Esto puede tardar unos segundos. Esta página se actualiza sola en cuanto el banco confirme.
          </p>
          {onClose && (
            <button onClick={()=>onClose("pendiente_pago")} style={{marginTop:18,padding:"10px 20px",borderRadius:10,
              border:`1.5px solid ${G.divider}`,background:"transparent",color:G.textSub,fontWeight:700,cursor:"pointer"}}>
              No terminé de pagar, volver al menú
            </button>
          )}
        </div>
      </div>
    );
  }

  if (pedido.estado === "pago_rechazado") {
    return (
      <div style={{background:G.offWhite,minHeight:"100vh",padding:20,maxWidth:640,margin:"0 auto",fontFamily:FONT_BODY}}>
        <div style={{background:"#fdecea",border:"1.5px solid #e74c3c",borderRadius:16,padding:32,textAlign:"center"}}>
          <p style={{color:"#c0392b",fontWeight:900,fontSize:18,margin:"0 0 8px"}}>Tu pago no se completó</p>
          <p style={{color:"#7a3a3a",fontSize:13,margin:"0 0 18px"}}>
            No te preocupes, no se hizo ningún cargo. Puedes volver al menú e intentar de nuevo.
          </p>
          {onClose && (
            <button onClick={()=>onClose("pago_rechazado")} style={{padding:"12px 24px",borderRadius:12,border:"none",
              background:G.gold,color:G.dark,fontWeight:900,fontSize:15,cursor:"pointer"}}>
              Volver al menú
            </button>
          )}
        </div>
      </div>
    );
  }

  if (pedido.estado === "cancelado") return (
    <div style={{padding:40,textAlign:"center"}}>
      <p style={{color:"#a93226",fontWeight:900,fontSize:18}}>Tu pedido #{pedido.turno} fue cancelado. Escríbenos por WhatsApp.</p>
      {onClose && <button onClick={()=>onClose("cancelado")} style={{padding:"12px 24px",borderRadius:12,border:"none",
        background:G.gold,color:G.dark,fontWeight:900,cursor:"pointer"}}>Volver al menú</button>}
    </div>
  );

  const est = pedido.estado;
  const stages = [
    {key:"nuevo", label:"Recibido"},
    {key:"en_proceso", label:"Preparando"},
    {key:"listo", label:pedido.entrega==="domicilio"?"En Camino":"Listo para recoger"},
    {key:"entregado", label:"Entregado"}
  ];

  const currentIdx = stages.findIndex(s=>s.key===est);
  const isDone = est === "entregado";

  return (
    <div style={{background:G.offWhite,minHeight:"100vh",padding:20,maxWidth:640,margin:"0 auto",fontFamily:FONT_BODY}}>
      <div style={{background:G.dark,borderRadius:16,padding:24,color:"#fff",border:`2px solid ${G.gold}`,marginBottom:24,textAlign:"center"}}>
        <p style={{color:G.goldLight,fontSize:12,letterSpacing:2,margin:"0 0 8px"}}>ESTADO DE TU PEDIDO</p>
        <p style={{fontSize:40,fontWeight:900,margin:"0 0 4px",fontFamily:FONT_DISPLAY}}>#{pedido.turno}</p>
        <p style={{color:"#aaa",fontSize:13,margin:0}}>{pedido.nombre}</p>
      </div>

      <div style={{background:G.cardBg,borderRadius:16,padding:24,border:`1px solid ${G.divider}`}}>
        {stages.map((stage, i) => {
          const isPast = currentIdx >= i;
          const isCurrent = currentIdx === i;
          return (
            <div key={stage.key} style={{display:"flex",gap:16,marginBottom:i===stages.length-1?0:24,opacity:isPast?1:0.4}}>
              <div style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center"}}>
                <div style={{width:36,height:36,borderRadius:"50%",background:isCurrent?G.gold:isPast?G.dark:G.divider,color:isCurrent?G.dark:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,zIndex:2}}>
                  {i+1}
                </div>
                {i < stages.length-1 && <div style={{position:"absolute",top:36,bottom:-24,width:2,background:isPast?G.dark:G.divider,zIndex:1}} />}
              </div>
              <div style={{paddingTop:8}}>
                <p style={{margin:0,fontWeight:isCurrent?900:700,color:isCurrent?G.goldBg:G.dark,fontSize:16}}>{stage.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {onClose && (
        <button onClick={()=>onClose(est)} style={{width:"100%",padding:14,borderRadius:12,border:"none",background:G.gold,color:G.dark,fontWeight:900,fontSize:15,marginTop:24,cursor:"pointer"}}>
          {isDone ? "Hacer un nuevo pedido" : "Ver Menú (tu pedido sigue en curso)"}
        </button>
      )}
    </div>
  );
}

// 
function Field({ label, value, onChange, placeholder, type="text" }) {
  return (
    <div style={{marginBottom:12}}>
      <Label>{label}</Label>
      <input type={type} value={value} onChange={e=>onChange(e.target.value)}
        placeholder={placeholder} style={{
          width:"100%",background:G.cardBg,border:`1px solid ${G.divider}`,
          borderRadius:8,color:G.textMain,fontSize:14,padding:"9px 12px",
          boxSizing:"border-box",fontFamily:"inherit"}} />
    </div>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div style={{display:"flex",gap:8,marginBottom:6}}>
      <span style={{color:G.textSub,fontSize:12,minWidth:70,fontWeight:700}}>{label}</span>
      <span style={{color:G.dark,fontSize:13,fontWeight:600}}>{value}</span>
    </div>
  );
}

const leerGuardado = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

// ── OrderModal 
function OrderModal({ items, onClose, onSend, onRemove, disabled, initialDelivery, suggestions = [], onQuickAdd }) {
  const { configDocRef } = useTenant();
  const [name,     setName]     = useState(() => leerGuardado("shkCliente")?.name || "");
  const [phone,    setPhone]    = useState(() => leerGuardado("shkCliente")?.phone || "");
  const [delivery, setDelivery] = useState(initialDelivery || null);
  const [address,  setAddress]  = useState(() => leerGuardado("shkCliente")?.address || "");
  const [totalEnviado, setTotalEnviado] = useState(0);
  useEffect(() => { guardar("shkCliente", { name, phone, address }); }, [name, phone, address]);
  const [payment,  setPayment]  = useState(null);
  const [step,     setStep]     = useState(1);
  const [sending,  setSending]  = useState(false);
  const [trackingOrderId, setTrackingOrderId] = useState(null);
  const [deliveryCost, setDeliveryCost] = useState(30);
  const [confirmedTurno, setConfirmedTurno] = useState(null);

  useEffect(()=>{
    getDoc(configDocRef("general")).then(d=>{
      if(d.exists() && d.data().deliveryCost!=null)
        setDeliveryCost(d.data().deliveryCost);
    }).catch(()=>{});
  },[]);// eslint-disable-line react-hooks/exhaustive-deps

  const subtotal = items.reduce((s,i)=>s+i.totalPrice,0);
  const total    = subtotal + (delivery==="domicilio" ? deliveryCost : 0);
  const canNext2 = items.length > 0 && name.trim() && phone.replace(/\D/g,"").length >= 10 && delivery &&
                   (delivery==="recoger" || address.trim()) && payment;
  const STEPS    = ["Pedido","Datos","Confirmar"];

  const doSend = (mode) => { setTotalEnviado(total); onSend(
    { name, phone, delivery, address, payment, deliveryCost, total },
    setSending, mode, setConfirmedTurno
  ); };

  if (confirmedTurno) {
    const isPagoTarjeta = payment === "tarjeta";
    return (
      <div style={{position:"fixed",inset:0,background:"rgba(10,10,10,.92)",
        zIndex:300,display:"flex",flexDirection:"column",
        alignItems:"center",justifyContent:"center"}}>
        <div style={{
          background:G.offWhite, borderRadius:20,
          padding:"40px 32px", textAlign:"center",
          border:`3px solid ${isPagoTarjeta ? "#27ae60" : G.gold}`, maxWidth:320, width:"calc(100% - 32px)",
          boxSizing:"border-box", maxHeight:"92dvh", overflowY:"auto",
          animation:"popIn .4s cubic-bezier(.175,.885,.32,1.275)"
        }}>
          <style>{`@keyframes popIn{from{opacity:0;transform:scale(.7)}to{opacity:1;transform:scale(1)}}`}</style>
          <p style={{color: isPagoTarjeta ? "#27ae60" : G.gold, fontFamily:FONT_DISPLAY,fontSize:22,fontWeight:900,margin:"0 0 4px"}}>
            {isPagoTarjeta ? "¡Pedido confirmado!" : "¡Pedido enviado!"}
          </p>
          <p style={{color:G.textSub,fontSize:13,margin:"0 0 20px"}}>
            {isPagoTarjeta
              ? "Tu pago fue procesado. Tu pedido ya está en cocina."
              : (payment==="link" || (payment==="transferencia" && hayCLABE()))
              ? "Paga y manda tu comprobante por WhatsApp. Tu pedido entra a cocina cuando lo confirmemos."
              : "Manda el mensaje en WhatsApp. El cajero registra tu pedido al validar el pago."}
          </p>
          <DatosPago pago={payment} total={totalEnviado} referencia={confirmedTurno} G={G} />
          {isPagoTarjeta && (
            <div style={{background:G.dark,borderRadius:12,padding:"16px 24px",
              border:`2px solid ${G.gold}`, marginBottom:20}}>
              <p style={{color:"#aaa",fontSize:11,margin:"0 0 4px",letterSpacing:2}}>TURNO</p>
              <p style={{color:G.goldLight,fontFamily:FONT_DISPLAY,
                fontSize:36,fontWeight:900,margin:0,letterSpacing:4}}>
                #{confirmedTurno}
              </p>
            </div>
          )}
          {!isPagoTarjeta && (
            <div style={{background:G.offWhite,borderRadius:12,padding:"12px 16px",
              border:`1px solid ${G.gold}`, marginBottom:20,
              display:"flex",flexDirection:"column",gap:4}}>
              <p style={{color:G.textSub,fontSize:12,margin:0}}>
                Guarda tu número de referencia:
              </p>
              <p style={{color:G.goldBg,fontFamily:FONT_DISPLAY,
                fontSize:22,fontWeight:900,margin:0,letterSpacing:2}}>
                #{confirmedTurno}
              </p>
            </div>
          )}
          <button onClick={onClose} style={{
            width:"100%",padding:"13px",borderRadius:10,border:"none",
            background: isPagoTarjeta ? "#27ae60" : G.gold,
            color: isPagoTarjeta ? "#fff" : G.dark,
            fontWeight:900,fontSize:15,cursor:"pointer"
          }}>Cerrar</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{position:"fixed",inset:0,background:"rgba(10,10,10,.82)",
      zIndex:600,display:"flex",flexDirection:"column",
      alignItems:"center",justifyContent:"flex-end"}} onClick={onClose}>
      <div className="shk-modal" onClick={e=>e.stopPropagation()} style={{
        background:G.offWhite,borderRadius:"20px 20px 0 0",
        width:"100%",maxWidth:640,
        display:"flex",flexDirection:"column",borderTop:`3px solid ${G.gold}`}}>

        <div className="shk-modal-head" style={{padding:"16px 20px 12px",borderBottom:`1px solid ${G.divider}`,
          display:"flex",alignItems:"center",gap:12}}>
          <Marca alto={40} color={G.goldBg} />
          <div style={{display:"flex",gap:6,marginLeft:"auto",alignItems:"center"}}>
            {STEPS.map((s,i)=>(
              <div key={s} style={{display:"flex",alignItems:"center",gap:4}}>
                <div style={{width:22,height:22,borderRadius:"50%",fontSize:11,fontWeight:800,
                  display:"flex",alignItems:"center",justifyContent:"center",
                  background:step===i+1?G.gold:step>i+1?G.goldBg:G.divider,
                  color:step>i?"#fff":G.textSub}}>{i+1}</div>
                <span className="shk-step-label" style={{fontSize:10,color:step===i+1?G.gold:G.textSub,fontWeight:700}}>{s}</span>
                {i<2&&<span style={{color:G.divider,fontSize:11}}>›</span>}
              </div>
            ))}
          </div>
          <button onClick={onClose} style={{background:"none",border:"none",
            color:G.textSub,fontSize:20,cursor:"pointer",marginLeft:8}}>✕</button>
        </div>

        <div className="shk-modal-body" style={{overflowY:"auto",padding:"16px 20px",flex:1}}>

          {step===1 && (
            <>
              <h3 style={{color:G.dark,fontFamily:FONT_DISPLAY,marginTop:0}}>Tu pedido</h3>
              {items.map((item,i)=>(
                <div key={i} style={{background:G.cardBg,borderRadius:9,
                  border:`1px solid ${G.divider}`,padding:"10px 12px",marginBottom:8}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                    <p style={{color:G.goldBg,fontWeight:800,margin:0,fontSize:14,
                      fontFamily:FONT_DISPLAY,flex:1}}>
                      {item.qty>1&&<span style={{color:G.goldBg}}>{item.qty}× </span>}
                      {item.name}
                      {item.bomba&&<span style={{color:"#c0392b",fontSize:10,marginLeft:4}}>BOMBA</span>}
                    </p>
                    <div style={{display:"flex",alignItems:"center",gap:8}}>
                      <p style={{color:G.dark,fontWeight:900,margin:0,fontFamily:FONT_DISPLAY}}>${item.totalPrice}</p>
                      <button onClick={()=>onRemove(i)} style={{
                        background:"#fee",border:"1px solid #f88",borderRadius:6,
                        color:"#c0392b",fontSize:12,padding:"2px 7px",cursor:"pointer",fontWeight:700
                      }}>✕</button>
                    </div>
                  </div>
                  {item.protein&&<p style={{color:G.textSub,fontSize:12,margin:"3px 0 0"}}>Proteína: {item.protein}</p>}
                  {item.preparacion&&<p style={{color:G.textSub,fontSize:12,margin:"2px 0 0"}}>Preparación: {item.preparacion}</p>}
                  {item.sauce&&<p style={{color:G.textSub,fontSize:12,margin:"2px 0 0"}}>Salsa: {item.sauce}</p>}
                  {item.extras?.length>0&&<p style={{color:G.textSub,fontSize:12,margin:"2px 0 0"}}>Extras: {item.extras.join(", ")}</p>}
                  {item.platExtras?.length>0&&<p style={{color:G.textSub,fontSize:12,margin:"2px 0 0"}}>Proteína extra: {item.platExtras.join(", ")}</p>}
                  {item.alga !== null && item.alga !== undefined &&
                   <p style={{color:G.textSub,fontSize:12,margin:"2px 0 0"}}>
                    Alga: {item.alga ? "Con alga" : "Sin alga"}
                   </p>}
                  {item.note&&<p style={{color:G.textSub,fontSize:12,margin:"2px 0 0",fontStyle:"italic"}}>Nota: {item.note}</p>}
                </div>
              ))}
              <div style={{display:"flex",justifyContent:"space-between",
                borderTop:`2px solid ${G.divider}`,paddingTop:10,marginTop:4}}>
                <p style={{color:G.dark,fontWeight:800,fontSize:15,margin:0}}>Subtotal</p>
                <p style={{color:G.goldBg,fontWeight:900,fontSize:20,margin:0,
                  fontFamily:FONT_DISPLAY}}>${subtotal}</p>
              </div>
              {suggestions.length>0 && onQuickAdd && (
                <div style={{marginTop:16}}>
                  <p style={{color:G.dark,fontWeight:800,fontSize:14,margin:"0 0 2px"}}>¿Algún otro antojo?</p>
                  <p style={{color:G.textSub,fontSize:12,margin:"0 0 8px"}}>Agrégalo con un toque.</p>
                  <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:4}}>
                    {suggestions.map(s=>(
                      <div key={s.id} style={{minWidth:132,background:G.cardBg,border:`1px solid ${G.divider}`,
                        borderRadius:10,padding:"9px 10px",display:"flex",flexDirection:"column",gap:6}}>
                        <p style={{margin:0,color:G.dark,fontWeight:800,fontSize:12,lineHeight:1.25}}>{s.name}</p>
                        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:"auto"}}>
                          <span style={{color:G.goldBg,fontWeight:900,fontSize:13}}>${s.price}</span>
                          <button onClick={()=>onQuickAdd(s)} style={{padding:"3px 10px",borderRadius:7,
                            border:`1.5px solid ${G.gold}`,background:"transparent",color:G.goldBg,
                            fontWeight:800,fontSize:12,cursor:"pointer"}}>+ Agregar</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <button id="btn-continuar-datos" onClick={()=>setStep(2)} disabled={!items.length}
                style={{...nextBtn(G),opacity:items.length?1:.5}}>Continuar →</button>
            </>
          )}

          {step===2 && (
            <>
              <h3 style={{color:G.dark,fontFamily:FONT_DISPLAY,marginTop:0}}>Tus datos</h3>
              <Field label="Nombre completo" value={name} onChange={setName} placeholder="Ej. Juan García" />
              <Field label="WhatsApp / Teléfono" value={phone} onChange={setPhone} placeholder="644 123 4567" type="tel" />
              <Divider />
              <Label>¿Cómo quieres recibir tu pedido?</Label>
              <div style={{display:"flex",gap:8,marginBottom:12}}>
                {[
                  {val:"recoger",label:"Recoger en restaurante"},
                  {val:"domicilio",label:"Entrega a domicilio"},
                ].map(o=>(
                  <button key={o.val} id={`delivery-${o.val}`} onClick={()=>setDelivery(o.val)} style={{
                    flex:1,padding:"12px 8px",borderRadius:10,cursor:"pointer",
                    border:`2px solid ${delivery===o.val?G.gold:G.divider}`,
                    background:delivery===o.val?`${G.gold}18`:G.cardBg,
                    textAlign:"center",transition:"all .15s"}}>
                    <p style={{color:delivery===o.val?G.gold:G.textSub,
                      fontWeight:700,fontSize:12,margin:0,lineHeight:1.3}}>{o.label}</p>
                    {o.val==="domicilio"&&<p style={{color:"#e67e22",fontSize:11,margin:"4px 0 0",fontWeight:700}}>
                      +${deliveryCost} envío</p>}
                  </button>
                ))}
              </div>
              {delivery==="domicilio"&&(
                <Field label="Dirección de entrega" value={address} onChange={setAddress}
                  placeholder="Calle, número, colonia…" />
              )}
              <Divider />
              <Label>Método de pago</Label>
              <div style={{display:"flex",flexDirection:"column",gap:7}}>
                {[
                  PAGOS_EN_LINEA.mercadoPago && {val:"tarjeta", label:"Pago online con tarjeta", sub:"Tu pedido entra directo a cocina al pagar. Seguro y rápido."},
                  hayLink() && {val:"link", label:"Tarjeta en línea", sub:"Pagas en una página segura y mandas tu comprobante."},
                  {val:"efectivo",    label:"Efectivo",                  sub:"Paga al recoger / recibir. El cajero lo registra en el sistema."},
                  {val:"transferencia",label:"Transferencia",            sub:hayCLABE()?"Te mostramos la CLABE. Manda tu comprobante por WhatsApp.":"Te enviamos datos por WhatsApp. El cajero valida y registra."},
                  {val:"terminal",    label:"Terminal bancaria",          sub:"Débito o crédito al recoger / en puerta. El cajero lo registra."},
                ].filter(Boolean).map(o=>(
                  <button key={o.val} id={`payment-${o.val}`} onClick={()=>setPayment(o.val)} style={{
                    display:"flex",alignItems:"center",gap:12,
                    padding:"11px 14px",borderRadius:10,cursor:"pointer",
                    border:`2px solid ${payment===o.val?G.gold:G.divider}`,
                    background:payment===o.val?`${G.gold}15`:G.cardBg,
                    textAlign:"left",transition:"all .15s"}}>
                    <div>
                      <p style={{color:payment===o.val?G.gold:G.dark,fontWeight:800,fontSize:13,margin:0}}>{o.label}</p>
                      <p style={{color:G.textSub,fontSize:11,margin:"2px 0 0"}}>{o.sub}</p>
                    </div>
                    <div style={{marginLeft:"auto",width:18,height:18,borderRadius:"50%",
                      border:`2px solid ${payment===o.val?G.gold:G.divider}`,
                      background:payment===o.val?G.gold:"transparent",
                      display:"flex",alignItems:"center",justifyContent:"center"}}>
                      
                    </div>
                  </button>
                ))}
              </div>
              <button id="btn-revisar-pedido"
                onClick={()=>{if(canNext2)setStep(3);else alert(items.length ? "Completa todos los campos (teléfono de 10 dígitos)." : "Tu pedido está vacío.");}}
                style={{...nextBtn(G),marginTop:20,opacity:canNext2?1:.5}}>
                Revisar pedido →
              </button>
            </>
          )}

          {step===3 && (
            <>
              <h3 style={{color:G.dark,fontFamily:FONT_DISPLAY,marginTop:0}}>Confirmar pedido</h3>
              <SummaryRow label="Cliente" value={name} />
              <SummaryRow label="Teléfono" value={phone} />
              <SummaryRow label="Entrega"
                value={delivery==="recoger"?"Recoger en restaurante":`Domicilio: ${address}`} />
              <SummaryRow label="Pago" value={NOMBRE_PAGO[payment]} />
              <Divider />
              <p style={{color:G.textSub,fontWeight:700,fontSize:12,margin:"0 0 6px"}}>
                ARTÍCULOS ({items.reduce((s,i)=>s+i.qty,0)})</p>
              {items.map((item,i)=>(
                <div key={i} style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{color:G.dark,fontSize:13}}>
                    {item.qty>1&&`${item.qty}× `}{item.name}
                    {item.bomba&&" · Bomba"}{item.protein&&` (${item.protein})`}{item.preparacion&&` · ${item.preparacion}`}
                  </span>
                  <span style={{color:G.goldBg,fontWeight:800,fontSize:13}}>${item.totalPrice}</span>
                </div>
              ))}
              {delivery==="domicilio"&&(
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{color:G.textSub,fontSize:13}}>Costo de envío</span>
                  <span style={{color:G.goldBg,fontWeight:800,fontSize:13}}>${deliveryCost}</span>
                </div>
              )}
              <Divider />
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:16}}>
                <p style={{color:G.dark,fontWeight:800,fontSize:16,margin:0}}>Total a pagar</p>
                <p style={{color:G.goldBg,fontWeight:900,fontSize:22,margin:0,
                  fontFamily:FONT_DISPLAY}}>${total}</p>
              </div>

              {payment === "tarjeta" ? (
                /* ── Opción A: Pago con tarjeta → pasarela → Firestore ── */
                <div style={{background:"#f0faf4",border:"1.5px solid #27ae60",borderRadius:12,padding:"14px 16px",marginBottom:8}}>
                  <p style={{color:"#1a7a40",fontWeight:800,fontSize:13,margin:"0 0 4px"}}>
                    Pago seguro en línea
                  </p>
                  <p style={{color:"#3a6a4a",fontSize:12,margin:"0 0 12px"}}>
                    Tu pedido entra directo a cocina al confirmarse el pago. No necesitas enviar nada por WhatsApp.
                  </p>
                  <button
                    id="btn-pagar-tarjeta"
                    onClick={()=>!disabled&&doSend("tarjeta")}
                    disabled={sending||disabled}
                    style={{
                      ...nextBtn(G),
                      background: sending ? "#aaa" : "linear-gradient(135deg,#27ae60,#2ecc71)",
                      marginTop:0,
                      display:"flex",alignItems:"center",justifyContent:"center",gap:10,
                      opacity:(sending||disabled)?.7:1,
                    }}>
                    {sending
                      ? "Procesando pago…"
                      : `Pagar $${total} con tarjeta`}
                  </button>
                </div>
              ) : (
                /* ── Opción B: Efectivo / Transferencia / Terminal → WhatsApp ── */
                <div style={{background:G.offWhite,border:`1.5px solid ${G.gold}`,borderRadius:12,padding:"14px 16px",marginBottom:8}}>
                  <p style={{color:G.goldBg,fontWeight:800,fontSize:13,margin:"0 0 4px"}}>
                    {payment==="efectivo"?"Pago en efectivo"
                     :payment==="transferencia"?"Pago por transferencia"
                     :NOMBRE_PAGO[payment]}
                  </p>
                  <p style={{color:G.textSub,fontSize:12,margin:"0 0 12px"}}>
                    {(payment==="transferencia" && hayCLABE()) || payment==="link"
                      ? "Envía tu pedido y enseguida verás cómo pagar. Entra a cocina cuando confirmemos tu comprobante."
                      : payment==="transferencia"
                      ? "Te enviaremos los datos de transferencia por WhatsApp. Manda tu comprobante y el cajero registra tu pedido."
                      : "El cajero validará tu pago y registrará el pedido en el sistema. Envía tu orden por WhatsApp para avisarnos."}
                  </p>
                  <button
                    id="btn-send-whatsapp"
                    onClick={()=>!disabled&&doSend("whatsapp")}
                    disabled={sending||disabled}
                    style={{
                      ...nextBtn(G),
                      background: sending ? "#aaa" : G.green,
                      marginTop:0,
                      display:"flex",alignItems:"center",justifyContent:"center",gap:10,
                      opacity:(sending||disabled)?.7:1,
                    }}>
                    {sending
                      ? "Abriendo WhatsApp…"
                      : "Enviar pedido por WhatsApp"}
                  </button>
                  <p style={{color:G.textSub,fontSize:10,textAlign:"center",margin:"8px 0 0"}}>
                    Tu pedido NO entra a cocina hasta que el cajero lo confirme.
                  </p>
                </div>
              )}

              <button id="btn-back-datos" onClick={()=>setStep(2)} style={{
                width:"100%",marginTop:8,padding:"10px",borderRadius:9,
                border:`1.5px solid ${G.divider}`,background:"transparent",
                color:G.textSub,fontWeight:700,fontSize:13,cursor:"pointer"}}>
                ← Editar datos</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const nextBtn = (G) => ({
  width:"100%",marginTop:16,padding:"13px",borderRadius:10,
  border:"none",background:G.gold,color:G.dark,fontWeight:900,fontSize:15,cursor:"pointer"
});

// ── App ──────────────────────────────────────────────────────────────
function App() {
  const { tenantId, colRef, pausado, horario, unlockAudio, playAddToCart, playOrderConfirmed } = useTenant();
  const { loading: configLoading, isSuspended: tenantSuspended, brand } = useTenantConfig();
  const logo = useLogo();
  // Número del tenant; si sigue el de ejemplo, se usa el del negocio
  const numeroWA = (brand?.whatsapp && brand.whatsapp !== "526441234567"
    ? brand.whatsapp : WHATSAPP_NUMBER).replace(/\D/g, "");
  const isClosed = useIsClosedHours(horario);
  const isDisabled = isClosed || pausado;
  const [trackingOrderId, setTrackingOrderId] = useState(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("track");
    return fromUrl || localStorage.getItem("trackingOrderId");
  });
  const [cat,       setCat]       = useState("Botanas");
  const claveCarrito = `shkCarrito:${tenantId}`;
  const [cart,      setCart]      = useState(() => {
    const g = leerGuardado(claveCarrito);
    return g && Date.now() - g.ts < 3 * 3600 * 1000 ? g.items : [];
  });
  useEffect(() => { guardar(claveCarrito, { ts: Date.now(), items: cart }); }, [cart, claveCarrito]);
  const [showModal, setShowModal] = useState(false);
  const [search,    setSearch]    = useState("");
  const [activeTags,setActiveTags]= useState([]);
  const [entrega,   setEntrega]   = useState(null);
  const [activeItem,setActiveItem]= useState(null);
  const [view, setView] = useState(() =>
    new URLSearchParams(window.location.search).get("menu") ? "menu" : "home");

  // Fuentes del sitio (Google Fonts)
  useEffect(() => {
    if (document.getElementById("shk-fonts")) return;
    const pre = document.createElement("link");
    pre.rel = "preconnect"; pre.href = "https://fonts.googleapis.com";
    const pre2 = document.createElement("link");
    pre2.rel = "preconnect"; pre2.href = "https://fonts.gstatic.com"; pre2.crossOrigin = "";
    const l = document.createElement("link");
    l.id = "shk-fonts"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Jost:wght@400;500;600;700&display=swap";
    document.head.append(pre, pre2, l);
  }, []);

  // Inicio <-> menú, con el botón "atrás" del celular
  const openMenu = (item) => {
    if (view !== "menu") window.history.pushState({ shkView: "menu" }, "");
    setView("menu");
    window.scrollTo(0, 0);
    if (item) setActiveItem(item);
  };
  const backToHome = () => {
    if (window.history.state?.shkView === "menu") window.history.back();
    else setView("home");
  };
  useEffect(() => {
    const onPop = (e) => setView(e.state?.shkView === "menu" ? "menu" : "home");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  const [menu,      setMenu]      = useState({});
  const [menuLoading, setMenuLoading] = useState(true);
  const audioUnlockedRef = useRef(false);
  const categories = Object.keys(menu);
  const cartCount  = cart.reduce((s,i)=>s+i.qty,0);
  const cartTotal  = cart.reduce((s,i)=>s+i.totalPrice,0);

  useEffect(() => {
    if (trackingOrderId) localStorage.setItem("trackingOrderId", trackingOrderId);
  }, [trackingOrderId]);

  // Unlock audio on first interaction
  const handleFirstInteraction = useCallback(() => {
    if (!audioUnlockedRef.current) {
      unlockAudio();
      audioUnlockedRef.current = true;
    }
  }, [unlockAudio]);

  useEffect(() => {
    window.addEventListener("touchstart", handleFirstInteraction, { once:true });
    window.addEventListener("click",      handleFirstInteraction, { once:true });
    return () => {
      window.removeEventListener("touchstart", handleFirstInteraction);
      window.removeEventListener("click",      handleFirstInteraction);
    };
  }, [handleFirstInteraction]);

  // ── Menú desde Firestore (solo disponible: true) ─────────────────
  useEffect(() => {
    const unsub = onSnapshot(
      colRef("productos"),
      (snap) => {
        const docs = fusionarExtrasMenu(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        const grouped = {};
        docs.forEach(data => {
          // Solo muestra productos disponibles en el menú web
          if (data.disponible === false) return;
          const cat = data.categoria || "Otros";
          if (!grouped[cat]) grouped[cat] = [];
          grouped[cat].push(data);
        });
        // Ordenar cada categoría por campo "orden"
        Object.keys(grouped).forEach(c => {
          grouped[c].sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999));
        });
        setMenu(grouped);
        setMenuLoading(false);
      },
      () => setMenuLoading(false)
    );
    return unsub;
  }, [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const addToCart = item => {
    playAddToCart();
    setCart(prev => [...prev, item]);
  };
  const removeFromCart = idx => setCart(prev => prev.filter((_,i)=>i!==idx));

  // Cuando el menú carga, asegura que cat sea una categoría válida
  useEffect(() => {
    if (categories.length > 0 && !menu[cat]) {
      setCat(categories[0]);
    }
  }, [categories]); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter items
  const filteredItems = (menu[cat] || []).filter(item => {
    const q = search.toLowerCase();
    const matchSearch = !q || item.name.toLowerCase().includes(q) || (item.desc||"").toLowerCase().includes(q);
    const matchTags = activeTags.length === 0 || activeTags.every(t => (item.tags||[]).includes(t));
    return matchSearch && matchTags;
  });

  // Sugerencias del carrito: productos sin opciones obligatorias que aún no están en el pedido
  const cartIds = new Set(cart.map(i => i.id));
  const suggestions = Object.values(menu).flat().filter(i =>
    ["Bebidas","Botanas","Entradas","Extras"].includes(i.categoria) &&
    !esPlatilloSushi(i) && !i.hasProtein && !i.hasBurgerProtein && !i.sauceOptions && !i.hasExtras &&
    !cartIds.has(i.id)
  ).slice(0, 4);
  const quickAdd = (i) => addToCart({
    ...i, protein:null, sauce:null, bomba:false, extras:[], platExtras:[],
    alga:null, preparacion:null, note:"", qty:1, totalPrice:i.price,
  });

  const buildMsg = ({ name, phone, delivery, address, payment, deliveryCost, total, turno }) => {
    const nombreNegocio = (brand?.nombre || "PEDIDO").toUpperCase();
    let msg = `*NUEVO PEDIDO — ${nombreNegocio}*\n`;
    msg += `Referencia: ${turno}\n`;
    msg += `Cliente: ${name}\n`;
    msg += `Teléfono: ${phone}\n`;
    msg += delivery==="recoger"?`Entrega: Pasa a recoger\n`:`Entrega: Domicilio — ${address}\n`;
    msg += `Pago: ${NOMBRE_PAGO[payment]}\n`;
    msg += `\n━━━━━━━━━━━━━━━━━━━━\n`;
    cart.forEach((item,i)=>{
      msg += `\n*${i+1}. ${item.name}*`;
      if(item.bomba) msg+=` (BOMBA)`;
      msg += ` × ${item.qty} — $${item.totalPrice}\n`;
      if(item.protein) msg+=`   • Proteína: ${item.protein}\n`;
      if(item.preparacion) msg+=`   • Preparación: ${item.preparacion}\n`;
      if(item.sauce)   msg+=`   • Salsa: ${item.sauce}\n`;
      if(item.extras?.length) msg+=`   • Extras: ${item.extras.join(", ")}\n`;
      if(item.platExtras?.length) msg+=`   • Proteína extra: ${item.platExtras.join(", ")}\n`;
      if(item.alga !== null && item.alga !== undefined)
        msg += `   • Alga: ${item.alga ? "Con alga" : "Sin alga"}\n`;
      if(item.note) msg+=`   • Nota: ${item.note}\n`;
    });
    if(delivery==="domicilio") msg+=`\nEnvío: $${deliveryCost}\n`;
    msg += `\n━━━━━━━━━━━━━━━━━━━━\n*TOTAL: ${total} MXN*\n\n¡Gracias!`;
    return encodeURIComponent(msg);
  };

  // ── Pago con tarjeta: crea preferencia de Mercado Pago vía /api ──
  const crearPreferenciaPago = async ({ name, phone, delivery, address, deliveryCost, total, turno }) => {
    let res;
    try {
      res = await fetch("/api/create-preference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId, name, phone, delivery, address, deliveryCost, total, turno,
          cart: cart.map(i => ({
            name: i.name, qty: i.qty, totalPrice: i.totalPrice,
            protein: i.protein || "", sauce: i.sauce || "", bomba: i.bomba || false,
            extras: i.extras || [], platExtras: i.platExtras || [],
            note: i.note || "", alga: i.alga ?? null, preparacion: i.preparacion || "",
          })),
        }),
      });
    } catch (networkErr) {
      // fetch ni siquiera completó: sin conexión, CORS, o el endpoint no existe en absoluto
      throw new Error(`No se pudo contactar al servidor (${networkErr.message}). Revisa que /api/create-preference exista en el deploy.`);
    }

    // Leemos el body como texto SIEMPRE primero, así nunca perdemos info aunque no sea JSON
    const rawText = await res.text();
    let data = {};
    try { data = rawText ? JSON.parse(rawText) : {}; } catch (_) { /* no era JSON */ }

    if (!res.ok) {
      const detalle = data.error || (rawText ? rawText.slice(0, 300) : "(sin contenido)");
      throw new Error(`HTTP ${res.status} — ${detalle}`);
    }
    if (!data.initPoint) {
      throw new Error(`El servidor respondió OK pero sin initPoint. Respuesta cruda: ${rawText.slice(0, 300)}`);
    }
    return data; // { orderId, initPoint }
  };

  // ── Lógica estricta de pagos ─────────────────────────────────────
  // tarjeta (domicilio o local) → pasarela → Firestore → cocina
  // efectivo / transferencia / terminal → WhatsApp únicamente (NO toca Firestore)
  const handleSend = async ({ name, phone, delivery, address, payment, deliveryCost, total }, setSending, mode, setConfirmedTurno) => {
    if (isDisabled) return;
    setSending(true);
    const turno = referenciaWeb();

    const esPagoOnline = payment === "tarjeta";

    try {
      if (esPagoOnline) {
        // ── Opción A: Pago con tarjeta → Mercado Pago Checkout Pro ──
        // El pedido se crea en Firestore desde el servidor (estado "pendiente_pago")
        // y se confirma vía webhook cuando Mercado Pago aprueba el pago.
        const { orderId, initPoint } = await crearPreferenciaPago({ name, phone, delivery, address, deliveryCost, total, turno });
        localStorage.setItem("trackingOrderId", orderId);
        localStorage.setItem("cartBackup", JSON.stringify(cart));
        window.location.href = initPoint; // sale del menú hacia la pasarela
        return;
      } else {
        // ── Opción B: Efectivo / Transferencia / Terminal → SOLO WhatsApp ──
        // NO se guarda nada en Firestore. El cajero registra el pedido manualmente.
        const msgWA = buildMsg({ name, phone, delivery, address, payment, deliveryCost, total, turno });
        const url = `https://wa.me/${numeroWA}?text=${msgWA}`;
        // Si el navegador bloquea la ventana nueva, se abre en esta misma
        if (!window.open(url, "_blank")) window.location.href = url;
        setCart([]); // el modal sigue abierto para mostrar la confirmación
        playOrderConfirmed();
        setConfirmedTurno(turno);
      }
    } catch(e) {
      console.error(e);
      if (esPagoOnline) {
        // Mostramos el motivo real (viene del backend en api/create-preference.js)
        // en vez de un mensaje genérico, para poder diagnosticar configuración faltante.
        alert(`No se pudo iniciar el pago.\n\n${e.message || "Error desconocido."}`);
      } else {
        alert("No se pudo abrir WhatsApp. Por favor intenta de nuevo.");
      }
    }

    setSending(false);
  };


  if (configLoading) return (
    <div style={{ minHeight:"100vh", background:"#0A0A0A",
      display:"flex", alignItems:"center", justifyContent:"center" }}>
      <p style={{ color:"#E2BC7E", fontFamily:FONT_DISPLAY, fontSize:18 }}>
        Cargando…
      </p>
    </div>
  );

  if (tenantSuspended) return (
    <div style={{ minHeight:"100vh", background:"#0A0A0A",
      display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center", padding:24 }}>
      <p style={{ color:"#e74c3c", fontFamily:FONT_DISPLAY,
        fontSize:22, fontWeight:900, textAlign:"center" }}>
        Servicio no disponible
      </p>
      <p style={{ color:"#888", fontSize:13, textAlign:"center" }}>
        Este establecimiento no está activo en este momento.
      </p>
    </div>
  );

  return (
    <div
      onClick={handleFirstInteraction}
      className="shk-root"
      style={{background:view==="menu"?`linear-gradient(180deg, ${G.offWhite} 0%, ${G.warmGray} 100%)`:G.dark,
        minHeight:"100vh",fontFamily:FONT_BODY}}>

      <style>{SHK_CSS}</style>

      {/* SI HAY PEDIDO ACTIVO MUESTRA EL RASTREADOR */}
      {trackingOrderId && <OrderTracker orderId={trackingOrderId} onClose={(estadoPago) => {
        setTrackingOrderId(null);
        localStorage.removeItem("trackingOrderId");
        const backup = localStorage.getItem("cartBackup");
        if (backup && (estadoPago === "pago_rechazado" || estadoPago === "pendiente_pago")) {
          try { setCart(JSON.parse(backup)); } catch (_) {}
        }
        localStorage.removeItem("cartBackup");
      }} />}

      {/* SI NO HAY PEDIDO, MUESTRA EL MENÚ */}
      {!trackingOrderId && view==="home" && (
        <Landing brand={brand} isDisabled={isDisabled} pausado={pausado} horario={horario}
          menu={menu} cartCount={cartCount} cartTotal={cartTotal} whatsapp={numeroWA}
          onOpenMenu={openMenu} onOpenCart={()=>{ openMenu(); setShowModal(true); }} />
      )}

      {!trackingOrderId && view==="menu" && <>
        {isDisabled && <BannerCierre pausado={pausado} />}

        {/* Header */}
        <header className="shk-header" style={{marginTop: isDisabled ? 64 : 0}}>
          <div className="shk-inner shk-header-row">
            <button id="btn-volver-inicio" className="shk-back" onClick={backToHome}>‹ Inicio</button>
            {logo ? (
              <img src={logo} alt={brand?.nombre || "Shekinah"} style={{height:52,width:"auto",display:"block"}} />
            ) : (
              <div>
                <p style={{color:G.gold,fontFamily:FONT_DISPLAY,fontSize:26,fontWeight:700,
                  margin:0,letterSpacing:2,lineHeight:1.1}}>{(brand?.nombre || "Shekinah").toUpperCase()}</p>
                <p style={{color:`${G.goldLight}88`,fontSize:9,margin:0,letterSpacing:2,fontWeight:600}}>
                  {brand?.slogan || "RESTAURANT · EL SABOR A GLORIA"}</p>
              </div>
            )}
            {cartCount>0 && (
              <button id="btn-header-carrito" onClick={()=>setShowModal(true)} style={{
                marginLeft:"auto",background:G.gold,border:"none",borderRadius:10,
                padding:"7px 14px",cursor:"pointer",display:"flex",alignItems:"center",gap:7}}>
                <span style={{color:G.dark,fontWeight:700,fontSize:13}}>Pedido</span>
                <span style={{color:G.dark,fontWeight:900,fontSize:13}}>{cartCount} · ${cartTotal}</span>
              </button>
            )}
          </div>
        </header>

        {menuLoading ? (
          <div style={{textAlign:"center",padding:"60px 20px"}}>
            <p style={{color:G.textSub,fontSize:13}}>Cargando menú…</p>
          </div>
        ) : categories.length === 0 ? (
          <div style={{textAlign:"center",padding:"60px 20px"}}>
            <p style={{color:G.textSub,fontSize:14,fontWeight:700,margin:"0 0 4px"}}>Menú no disponible</p>
            <p style={{color:G.textSub,fontSize:12}}>Por favor intenta más tarde o contáctanos por WhatsApp.</p>
          </div>
        ) : (
          <>
            {/* Entrega + promo de bomba */}
            <div className="shk-inner">
              <DeliveryPicker value={entrega} onChange={setEntrega} />
              <div style={{background:G.dark,borderRadius:12,padding:"10px 16px",margin:"12px 0 14px"}}>
                <p style={{color:"#ddd",fontSize:12,margin:0,lineHeight:1.5}}>
                  <span style={{color:G.goldLight,fontWeight:700}}>Convierte cualquier rollo en BOMBA</span>
                  {" "}por solo ${BOMBA_PRICE}, con Philadelphia, aguacate y pepino.
                </p>
              </div>
            </div>

            {/* Categorías (se quedan fijas al bajar) */}
            <nav className="shk-cats">
              <div className="shk-cats-row">
                {categories.map(c => {
                  const on = cat === c;
                  return (
                    <button key={c} id={`tab-${c}`}
                      onClick={()=>{setCat(c);setSearch("");setActiveTags([]);}}
                      style={{
                        padding:"8px 16px",borderRadius:22,cursor:"pointer",whiteSpace:"nowrap",
                        border:`1.5px solid ${on?G.gold:G.divider}`,
                        background:on?G.gold:G.cardBg,color:on?G.dark:G.textSub,
                        fontWeight:700,fontSize:13,transition:"all .15s"
                      }}>{c}</button>
                  );
                })}
              </div>
            </nav>

            <div className="shk-inner shk-layout">
              <main>
                <SearchBar value={search} onChange={setSearch} />
                <TagPills active={activeTags} onChange={setActiveTags} />

                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,
                  background:`linear-gradient(100deg,${G.dark},#2a1e10)`,borderLeft:`5px solid ${G.gold}`,
                  borderRadius:14,padding:"12px 18px"}}>
                  <h2 style={{color:G.goldLight,fontFamily:FONT_DISPLAY,fontSize:30,margin:0,fontWeight:700}}>
                    {cat}
                  </h2>
                  <span style={{color:"#ece8df",fontSize:13}}>
                    {filteredItems.length} opcion{filteredItems.length!==1?"es":""}
                  </span>
                </div>

                {cat==="Sushi" && (
                  <div style={{background:G.dark,borderRadius:10,padding:"10px 14px",marginBottom:14}}>
                    <p style={{color:"#eee",fontSize:12,margin:0,lineHeight:1.5}}>
                      Todos los rollos incluyen <strong style={{color:G.goldLight}}>queso Philadelphia, aguacate y pepino</strong>.
                      {" "}Ingrediente extra: <strong style={{color:G.goldLight}}>+${EXTRA_SUSHI}</strong>.
                    </p>
                  </div>
                )}

                {filteredItems.length === 0 && (
                  <div style={{textAlign:"center",padding:"40px 20px"}}>
                    <p style={{color:G.textSub,fontSize:14}}>
                      {search ? `Sin resultados para "${search}"` : "No hay platillos con esos filtros."}
                    </p>
                  </div>
                )}

                <div className="shk-grid">
                  {filteredItems.map((item, idx) => (
                    <ProductCard key={`${cat}-${item.id}`} item={item} index={idx} onOpen={setActiveItem} disabled={isDisabled} />
                  ))}
                </div>
              </main>

              <CartPanel cart={cart} total={cartTotal} count={cartCount}
                onRemove={removeFromCart} onCheckout={()=>setShowModal(true)} disabled={isDisabled} />
            </div>

            <CartBar count={cartCount} total={cartTotal} onClick={()=>setShowModal(true)} />

            {activeItem && (
              <ProductSheet key={activeItem.id} item={activeItem} onAdd={addToCart}
                onClose={()=>setActiveItem(null)} disabled={isDisabled} />
            )}

            {showModal && (
              <OrderModal items={cart} onClose={()=>setShowModal(false)}
                onSend={handleSend} onRemove={removeFromCart} disabled={isDisabled}
                initialDelivery={entrega} suggestions={suggestions} onQuickAdd={quickAdd} />
            )}
          </>
        )}
      </>}
    </div>
  );
}
