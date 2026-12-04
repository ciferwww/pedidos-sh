import { borradores } from "./borradores";
import { sonar } from "./sonidos";
import { useState, useEffect, useRef } from "react";
import { onSnapshot, addDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { useTenant, useTenantConfig } from "./TenantContext";
import { FONT_DISPLAY, FONT_BODY, FoodImg, useLogo, LOGO_FLAMA } from "./Landing";
import {
  PROTEINS_SUSHI, PROTEINS_BURGER, PROTEINS_PLAT, SAUCES_BONELESS, SAUCES_ROLL, SUSHI_EXTRAS,
  BOMBA_PRICE, EXTRA_SUSHI, EXTRA_PLAT, MXN, redondear, sinEmoji, camposPeriodo, nuevoTurno,
  esPlatilloSushi, fusionarExtrasMenu,
} from "./pedidos";

// ── Punto de venta ───────────────────────────────────────────────────
// Mismo diseño que el menú del cliente. Lee /productos y /paquetes en vivo.
const COMBOS = "__combos";
const PREPARACIONES_POS = ["Natural","Empanizado","Mitad y Mitad"];
const PAGOS = [["efectivo","Efectivo"],["transferencia","Transferencia"],["terminal","Terminal"]];
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const necesitaOpciones = (p) =>
  p.hasProtein || p.hasBurgerProtein || p.sauceOptions || esPlatilloSushi(p) || p.hasExtras;

function useIsMobile(bp = 860) {
  const [m, setM] = useState(() => window.innerWidth < bp);
  useEffect(() => {
    const on = () => setM(window.innerWidth < bp);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, [bp]);
  return m;
}

const css = (G) => `
  .pos-root { font-family:${FONT_BODY}; background:${G.offWhite}; display:grid; grid-template-columns:minmax(0,1fr) 370px; }
  .pos-root button, .pos-root input, .pos-root textarea { font-family:inherit; }
  .pos-root button:focus-visible { outline:2px solid ${G.gold}; outline-offset:2px; }
  .pos-menu { overflow-y:auto; min-height:0; }
  .pos-bar { position:sticky; top:0; z-index:10; box-shadow:0 8px 24px rgba(10,10,10,.08); }
  .pos-hero { position:relative; overflow:hidden; padding:14px 18px; color:#fff;
    background:linear-gradient(135deg,${G.dark} 0%,#1d1710 60%,#2e2010 100%);
    border-bottom:2.5px solid ${G.gold}; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
  .pos-hero::before { content:""; position:absolute; width:260px; height:260px; border-radius:50%; filter:blur(55px);
    background:rgba(226,188,126,.22); top:-140px; left:-60px; pointer-events:none; animation:posDrift 12s ease-in-out infinite alternate; }
  .pos-hero::after { content:""; position:absolute; width:190px; height:190px; border-radius:50%;
    border:1.5px solid rgba(226,188,126,.2); right:-50px; top:-70px; pointer-events:none; animation:posFloat 10s ease-in-out infinite; }
  .pos-brand-wrap { position:relative; z-index:1; display:flex; align-items:center; gap:12px; }
  .pos-hero-logo { height:46px; width:auto; max-width:165px; object-fit:contain; display:block;
    filter:drop-shadow(0 6px 18px rgba(194,142,67,.35)); transition:transform .3s ease; }
  .pos-brand-wrap:hover .pos-hero-logo { transform:scale(1.04); }
  .pos-live-pill { display:inline-flex; align-items:center; gap:6px; padding:3px 10px; border-radius:999px;
    background:rgba(255,255,255,.08); border:1px solid rgba(226,188,126,.28); font-size:11px; color:#ece8df; font-weight:600; }
  .pos-live-dot { width:7px; height:7px; border-radius:50%; background:#7be3a0; animation:posBlink 1.8s ease-in-out infinite; }
  .pos-hero-actions { position:relative; z-index:1; display:flex; flex-wrap:wrap; align-items:center; gap:8px; flex:1 1 320px; justify-content:flex-end; }
  .pos-search-wrap { position:relative; flex:1 1 200px; max-width:300px; }
  .pos-search { width:100%; box-sizing:border-box; padding:9px 32px 9px 13px; border-radius:999px;
    border:1px solid rgba(226,188,126,.35); background:rgba(255,255,255,.09); color:#fff; font-size:13px;
    transition:border-color .2s, background .2s, box-shadow .2s; }
  .pos-search::placeholder { color:#c9bfa9; }
  .pos-search:focus { outline:none; border-color:${G.goldLight}; background:rgba(255,255,255,.15); box-shadow:0 0 0 3px rgba(226,188,126,.22); }
  .pos-hero-btn { padding:9px 15px; border-radius:999px; cursor:pointer; font-size:12.5px; font-weight:700; white-space:nowrap;
    transition:transform .2s cubic-bezier(.2,.7,.2,1), box-shadow .2s, filter .2s, background .2s; }
  .pos-hero-btn:hover { transform:translateY(-2px); filter:brightness(1.08); }
  .pos-hero-btn:active { transform:scale(.96); }
  .pos-hero-btn.gold { background:linear-gradient(135deg,${G.gold},${G.goldLight}); color:${G.dark}; border:none; box-shadow:0 4px 16px rgba(194,142,67,.35); }
  .pos-hero-btn.ghost { background:rgba(255,255,255,.08); color:${G.goldLight}; border:1px solid rgba(226,188,126,.45); }
  .pos-cats-wrap { background:rgba(248,245,239,.95); backdrop-filter:blur(8px); border-bottom:1px solid ${G.divider}; padding:9px 16px; }
  .pos-cats { display:flex; gap:8px; overflow-x:auto; scrollbar-width:none; }
  .pos-pill { padding:9px 16px; border-radius:22px; cursor:pointer; white-space:nowrap; font-weight:600; font-size:13px;
    border:1.5px solid ${G.divider}; background:${G.cardBg}; color:${G.textSub};
    transition:transform .22s cubic-bezier(.2,.7,.2,1), background .22s, border-color .22s, color .22s, box-shadow .22s; }
  .pos-pill:hover { transform:translateY(-2px); border-color:${G.gold}; color:${G.dark}; box-shadow:0 6px 16px rgba(10,10,10,.08); }
  .pos-pill:active { transform:scale(.96); }
  .pos-pill.on { background:${G.gold}; border-color:${G.gold}; color:${G.dark}; box-shadow:0 6px 18px ${G.gold}44; }
  .pos-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(165px,1fr)); gap:14px; padding:16px; }
  .pos-card { position:relative; text-align:left; padding:0; cursor:pointer; background:${G.cardBg}; border:1px solid ${G.divider}; border-radius:18px;
    overflow:hidden; display:flex; flex-direction:column; -webkit-tap-highlight-color:transparent;
    animation:posRise .55s cubic-bezier(.2,.7,.2,1) both;
    transition:transform .35s cubic-bezier(.2,.7,.2,1), box-shadow .35s, border-color .35s; }
  .pos-card > * { position:relative; z-index:1; }
  .pos-card::before { content:""; position:absolute; inset:0; z-index:0; opacity:0; pointer-events:none;
    background:linear-gradient(160deg,${G.gold}00 25%,${G.gold}38 100%); transition:opacity .4s; }
  .pos-card::after { content:""; position:absolute; left:0; bottom:0; width:100%; height:4px; z-index:2;
    background:linear-gradient(90deg,${G.gold},${G.goldLight}); transform:scaleX(0); transform-origin:left;
    transition:transform .45s ease; }
  .pos-card:hover { transform:translateY(-8px); border-color:${G.gold}; box-shadow:0 20px 44px rgba(10,10,10,.18); }
  .pos-card:hover::before { opacity:1; }
  .pos-card:hover::after { transform:scaleX(1); }
  .pos-card:active { transform:translateY(-2px) scale(.97); }
  .pos-card-img { position:relative; aspect-ratio:16/10; background:${G.warmGray}; overflow:hidden; }
  .pos-card-img img { width:100%; height:100%; object-fit:cover; display:block; transition:transform .5s ease; }
  .pos-card:hover .pos-card-img img { transform:scale(1.1); }
  .pos-card-name { font-family:${FONT_DISPLAY}; font-size:19px; font-weight:700; line-height:1.1; color:${G.dark}; margin:0 0 6px; transition:color .3s; }
  .pos-card:hover .pos-card-name { color:${G.goldBg}; }
  .pos-cart { background:${G.cardBg}; border-left:1px solid ${G.divider}; display:flex; flex-direction:column; min-height:0; }
  .pos-cart-head { position:relative; overflow:hidden; background:${G.dark}; border-bottom:3px solid ${G.gold}; padding:12px 16px; }
  .pos-cart-head::before { content:""; position:absolute; width:180px; height:180px; border-radius:50%; filter:blur(40px);
    background:rgba(226,188,126,.22); top:-90px; right:-60px; pointer-events:none; animation:posDrift 12s ease-in-out infinite alternate; }
  .pos-cart-item { display:flex; gap:10px; padding:10px 14px; border-bottom:1px solid ${G.divider}; animation:posItemIn .28s cubic-bezier(.2,.7,.2,1) both; transition:background .2s; }
  .pos-cart-item:hover { background:${G.offWhite}; }
  .pos-status { margin:12px; background:#eafaf1; border:1.5px solid #27ae60; border-radius:14px; padding:12px 14px; color:#1a7a40;
    animation:posPop .4s cubic-bezier(.2,.8,.3,1.2) both; box-shadow:0 8px 24px rgba(39,174,96,.15); }
  .pos-status-dot { display:inline-block; width:8px; height:8px; border-radius:50%; background:#27ae60; margin-right:6px; animation:posBlink 1.8s ease-in-out infinite; }
  .pos-cta { position:relative; overflow:hidden; width:100%; padding:14px 16px; border-radius:12px; border:none; font-weight:700; font-size:15px;
    background:linear-gradient(135deg,${G.gold},${G.goldLight} 50%,${G.gold}); background-size:200% 100%; color:${G.dark}; cursor:pointer;
    box-shadow:0 8px 24px ${G.gold}4d; transition:transform .25s, box-shadow .25s, filter .25s; animation:posSlide 3.2s ease-in-out infinite; }
  .pos-cta::before { content:""; position:absolute; top:0; left:-60%; width:40%; height:100%;
    background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent); transform:skewX(-20deg); animation:posShine 3.6s ease-in-out infinite; pointer-events:none; }
  .pos-cta:hover { transform:translateY(-2px) scale(1.015); box-shadow:0 12px 30px ${G.gold}70; }
  .pos-cta:active { transform:scale(.98); }
  .pos-cta.off { background:#d9d4ca; color:#7d766a; cursor:not-allowed; box-shadow:none; animation:none; }
  .pos-cta.off::before { display:none; }
  .pos-cta.off:hover { transform:none; box-shadow:none; }
  .pos-overlay { position:fixed; inset:0; background:rgba(10,10,10,.72); backdrop-filter:blur(4px); z-index:500;
    display:flex; align-items:center; justify-content:center; padding:12px; animation:posFade .22s ease both; }
  .pos-sheet { background:${G.offWhite}; width:100%; max-width:480px; max-height:92vh; max-height:92dvh; border-radius:20px; overflow:hidden;
    display:flex; flex-direction:column; box-shadow:0 24px 60px rgba(0,0,0,.4); animation:posSheetIn .32s cubic-bezier(.2,.7,.2,1) both; }
  .pos-input { width:100%; box-sizing:border-box; padding:10px 12px; border-radius:10px; border:1.5px solid ${G.divider}; background:${G.cardBg}; color:${G.dark}; font-size:14px;
    transition:border-color .2s, box-shadow .2s; }
  .pos-input:focus { outline:none; border-color:${G.gold}; box-shadow:0 0 0 3px ${G.gold}2e; }
  .pos-qty { width:34px; height:34px; border-radius:50%; border:1.5px solid ${G.divider}; background:${G.cardBg}; color:${G.dark}; font-size:17px; cursor:pointer;
    transition:transform .18s, border-color .18s, background .18s; }
  .pos-qty:hover { border-color:${G.gold}; background:${G.offWhite}; transform:scale(1.08); }
  .pos-qty:active { transform:scale(.92); }
  @keyframes posRise { from{opacity:0;transform:translateY(22px) scale(.98)} to{opacity:1;transform:none} }
  @keyframes posFade { from{opacity:0} to{opacity:1} }
  @keyframes posSheetIn { from{opacity:0;transform:translateY(28px) scale(.97)} to{opacity:1;transform:none} }
  @keyframes posItemIn { from{opacity:0;transform:translateX(14px)} to{opacity:1;transform:none} }
  @keyframes posPop { from{opacity:0;transform:scale(.9)} to{opacity:1;transform:scale(1)} }
  @keyframes posShine { 0%{left:-60%} 55%,100%{left:130%} }
  @keyframes posSlide { 0%,100%{background-position:0% 50%} 50%{background-position:100% 50%} }
  @keyframes posDrift { from{transform:translate(0,0) scale(1)} to{transform:translate(-25px,18px) scale(1.15)} }
  @keyframes posFloat { 0%,100%{transform:translateY(0) rotate(0)} 50%{transform:translateY(10px) rotate(8deg)} }
  @keyframes posBlink { 0%,100%{opacity:1} 50%{opacity:.35} }
  @media (max-width:859px) {
    .pos-root { display:block; }
    .pos-menu { overflow:visible; }
    .pos-cart { display:none; }
    .pos-cart.abierto { display:block; position:fixed; inset:0; z-index:450; overflow-y:auto; border:none; padding-bottom:env(safe-area-inset-bottom); }
    .pos-root input, .pos-root textarea { font-size:16px !important; }
    .pos-bar { position:static; }
  }
  @media (prefers-reduced-motion: reduce) {
    .pos-root *, .pos-root *::before, .pos-root *::after { animation:none !important; transition:none !important; }
  }
`;

function Pill({ on, children, ...props }) {
  return <button type="button" className={`pos-pill ${on ? "on" : ""}`} aria-pressed={on} {...props}>{children}</button>;
}

function Grupo({ titulo, hint, children, G }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <p style={{ margin: "0 0 8px", fontWeight: 700, fontSize: 14, color: G.dark }}>
        {titulo} {hint && <span style={{ fontWeight: 400, fontSize: 12, color: G.textSub }}>{hint}</span>}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>{children}</div>
    </div>
  );
}

function Hoja({ titulo, onClose, G, children, pie }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="pos-overlay">
      <div className="pos-sheet" role="dialog" aria-label={titulo}>
        <div className="pos-cart-head" style={{ flexShrink: 0, padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <p style={{ margin: 0, color: G.goldLight, fontFamily: FONT_DISPLAY, fontSize: 24, fontWeight: 700, position: "relative" }}>{titulo}</p>
          <button onClick={onClose} aria-label="Cerrar" style={{ background: "none", border: "none",
            color: "#ccc", fontSize: 18, cursor: "pointer", position: "relative" }}>✕</button>
        </div>
        <div style={{ padding: 18, overflowY: "auto", flex: 1, minHeight: 0 }}>{children}</div>
        {pie && <div style={{ flexShrink: 0, padding: "12px 18px 16px", borderTop: `1px solid ${G.divider}`, background: G.cardBg }}>{pie}</div>}
      </div>
    </div>
  );
}


// ── Opciones de un platillo (mismas reglas y precios que el menú web) ──
function Opciones({ item, onAdd, onClose, G }) {
  const [protein, setProtein] = useState("");
  const [salsa, setSalsa] = useState("");
  const [prep, setPrep] = useState("");
  const [alga, setAlga] = useState(true);
  const [bomba, setBomba] = useState(false);
  const [extras, setExtras] = useState([]);
  const [platExtras, setPlatExtras] = useState([]);
  const [nota, setNota] = useState("");
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");

  const esSushi = esPlatilloSushi(item);
  const proteinas = item.hasBurgerProtein ? PROTEINS_BURGER : item.hasProtein ? PROTEINS_SUSHI : [];
  const precio = redondear(Number(item.price) + (bomba ? BOMBA_PRICE : 0)
    + extras.length * EXTRA_SUSHI + platExtras.length * EXTRA_PLAT);
  const alternar = (set) => (v) => set(p => p.includes(v) ? p.filter(x => x !== v) : [...p, v]);

  const agregar = () => {
    if (proteinas.length && !protein) return setError("Elige la proteína.");
    if (item.sauceOptions && !salsa) return setError("Elige la salsa.");
    if (esSushi && !prep) return setError("Elige la preparación.");
    onAdd({
      uid: uid(), productoId: item.id, nombre: item.name, categoria: item.categoria || "Otros",
      precio, cantidad: qty, protein, salsa, preparacion: prep, alga: esSushi ? alga : null,
      bomba, extras, platExtras, nota: nota.trim(),
    });
    onClose();
  };

  return (
    <Hoja titulo={item.name} onClose={onClose} G={G} pie={<>
      {error && <p role="alert" style={{ color: "#c0392b", fontWeight: 700, fontSize: 13, margin: "0 0 8px" }}>{error}</p>}
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button className="pos-qty" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Menos">−</button>
        <strong style={{ minWidth: 20, textAlign: "center" }}>{qty}</strong>
        <button className="pos-qty" onClick={() => setQty(q => q + 1)} aria-label="Más">+</button>
        <button id="btn-quick-confirm" onClick={agregar} className="pos-cta">Agregar · {MXN(precio * qty)}</button>
      </div>
    </>}>
      {proteinas.length > 0 && <Grupo G={G} titulo="Proteína">
        {proteinas.map(p => <Pill key={p} on={protein === p} onClick={() => { setProtein(p); setError(""); }}>{p}</Pill>)}
      </Grupo>}
      {esSushi && <Grupo G={G} titulo="Preparación">
        {PREPARACIONES_POS.map(p => <Pill key={p} on={prep === p} onClick={() => { setPrep(p); setError(""); }}>{p}</Pill>)}
      </Grupo>}
      {item.sauceOptions && <Grupo G={G} titulo="Salsa">
        {(item.sauceOptions === "roll" ? SAUCES_ROLL : SAUCES_BONELESS).map(s =>
          <Pill key={s} on={salsa === s} onClick={() => { setSalsa(s); setError(""); }}>{s}</Pill>)}
      </Grupo>}
      {esSushi && <>
        <Grupo G={G} titulo="Alga">
          <Pill on={alga} onClick={() => setAlga(true)}>Con alga</Pill>
          <Pill on={!alga} onClick={() => setAlga(false)}>Sin alga</Pill>
        </Grupo>
        <Grupo G={G} titulo="Ingredientes extra" hint={`+$${EXTRA_SUSHI} cada uno`}>
          {SUSHI_EXTRAS.map(e => <Pill key={e} on={extras.includes(e)} onClick={() => alternar(setExtras)(e)}>{e} (+${EXTRA_SUSHI})</Pill>)}
        </Grupo>
        <Grupo G={G} titulo="Bomba" hint={`+$${BOMBA_PRICE}`}>
          <Pill on={bomba} onClick={() => setBomba(b => !b)}>{bomba ? "Bomba activada" : "Convertir en bomba"}</Pill>
        </Grupo>
      </>}
      {item.hasExtras && !esSushi && <Grupo G={G} titulo="Proteína extra" hint={`+$${EXTRA_PLAT} cada una`}>
        {PROTEINS_PLAT.map(p => <Pill key={p} on={platExtras.includes(p)} onClick={() => alternar(setPlatExtras)(p)}>{p}</Pill>)}
      </Grupo>}
      <input className="pos-input" value={nota} onChange={e => setNota(e.target.value)}
        placeholder="Nota para cocina (sin cebolla, etc.)" />
    </Hoja>
  );
}

// ── Paquete ──────────────────────────────────────────────────────────
function Combo({ pkg, onAdd, onClose, G }) {
  const [nota, setNota] = useState("");
  const items = (pkg.items || []).map(i => `${i.cantidad > 1 ? i.cantidad + "× " : ""}${i.nombre}`);
  return (
    <Hoja titulo={pkg.nombre} onClose={onClose} G={G} pie={
      <button className="pos-cta" onClick={() => {
        onAdd({
          uid: uid(), productoId: pkg.id, nombre: pkg.nombre, categoria: "Paquetes",
          precio: Number(pkg.precio) || 0, cantidad: 1, protein: "", salsa: "", preparacion: "",
          alga: null, bomba: false, extras: [], platExtras: [], nota: nota.trim(),
          esPaquete: true, itemsPaquete: items,
        });
        onClose();
      }}>Agregar · {MXN(pkg.precio)}</button>}>
      {items.map((t, i) => <p key={i} style={{ margin: "0 0 5px", color: G.dark }}>{t}</p>)}
      <input className="pos-input" style={{ marginTop: 10 }} value={nota}
        onChange={e => setNota(e.target.value)} placeholder="Nota para cocina" />
    </Hoja>
  );
}

// ── Línea del carrito → artículo guardado en el pedido ───────────────
const aArticulo = (i) => ({
  nombre: i.nombre, categoria: i.categoria, cantidad: i.cantidad,
  subtotal: redondear(i.precio * i.cantidad), protein: i.protein, salsa: i.salsa,
  preparacion: i.preparacion, alga: i.alga, bomba: i.bomba, extras: i.extras,
  platExtras: i.platExtras, nota: i.nota,
  esPaquete: !!i.esPaquete, itemsPaquete: i.itemsPaquete || [],
});

// mesero + mesaFija: se manda a cocina y se cobra después desde Mesas
export default function POS({ onPedidoCreado, G, mesero, mesaFija }) {
  const { db, colRef, configDocRef, tenantId, playAddToCart } = useTenant();
  const { brand } = useTenantConfig();
  const logo = useLogo();
  const nombreNegocio = brand?.nombre || "Shekinah";
  const isMobile = useIsMobile();
  const rootRef = useRef(null);
  const enviando = useRef(false);
  const [alto, setAlto] = useState(null);
  const [productos, setProductos] = useState([]);
  const [paquetes, setPaquetes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [cat, setCat] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const claveBorrador = mesaFija ? `mesa-${mesaFija}` : "caja";
  const [cart, setCart] = useState(() => borradores.get(claveBorrador) || []);
  useEffect(() => { borradores.set(claveBorrador, cart); }, [cart, claveBorrador]);
  const [mesa, setMesa] = useState(mesaFija || "");
  const [verCarrito, setVerCarrito] = useState(false);
  const [pago, setPago] = useState("efectivo");
  const [recibido, setRecibido] = useState("");
  const [desc, setDesc] = useState(null); // { tipo: "%"|"$", valor: "" }
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [ultima, setUltima] = useState(null);
  const [opciones, setOpciones] = useState(null);
  const [combo, setCombo] = useState(null);
  const [editando, setEditando] = useState(null); // { uid, valor }
  const [verWA, setVerWA] = useState(false);

  useEffect(() => {
    const medir = () => {
      if (isMobile || !rootRef.current) return setAlto(null);
      const top = rootRef.current.getBoundingClientRect().top + window.scrollY;
      setAlto(Math.max(480, window.innerHeight - top));
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [isMobile]);

  useEffect(() => onSnapshot(colRef("productos"), (snap) => {
    setProductos(fusionarExtrasMenu(snap.docs.map(d => ({ id: d.id, ...d.data() })))
      .filter(p => p.disponible !== false)
      .sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999)));
    setCargando(false);
  }, () => { setCargando(false); setError("No se pudo cargar el menú."); }),
  [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => onSnapshot(colRef("paquetes"), (snap) => {
    setPaquetes(snap.docs.map(d => ({ id: d.id, ...d.data() }))
      .filter(p => p.disponible !== false)
      .sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999)));
  }, () => {}), [tenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  const categorias = [...new Set(productos.map(p => p.categoria || "Otros"))];
  if (paquetes.length) categorias.push(COMBOS);
  const actual = categorias.includes(cat) ? cat : categorias[0];
  const q = busqueda.trim().toLowerCase();
  // Al buscar se revisa todo el menú, no solo la categoría abierta
  const visibles = productos.filter(p => q
    ? (p.name || "").toLowerCase().includes(q) : (p.categoria || "Otros") === actual);
  const combosVisibles = paquetes.filter(p => q
    ? (p.nombre || "").toLowerCase().includes(q) : actual === COMBOS);

  const subtotal = redondear(cart.reduce((s, i) => s + i.precio * i.cantidad, 0));
  const valorDesc = Math.max(0, parseFloat(desc?.valor) || 0);
  const descuento = redondear(Math.min(subtotal,
    desc?.tipo === "$" ? valorDesc : subtotal * Math.min(valorDesc, 100) / 100));
  const total = redondear(subtotal - descuento);
  const piezas = cart.reduce((s, i) => s + i.cantidad, 0);
  const pagaCon = parseFloat(recibido);
  const falta = !mesero && pago === "efectivo" && recibido !== "" && pagaCon < total;
  const bloqueado = sending || !cart.length || falta;

  const agregar = (linea) => { playAddToCart(); setUltima(null); setCart(p => [...p, linea]); };
  const tocar = (item) => {
    if (necesitaOpciones(item)) return setOpciones(item);
    playAddToCart();
    setUltima(null);
    setCart(prev => {
      const ya = prev.find(c => c.productoId === item.id && c.simple && c.precio === Number(item.price));
      if (ya) return prev.map(c => c === ya ? { ...c, cantidad: c.cantidad + 1 } : c);
      return [...prev, {
        uid: uid(), simple: true, productoId: item.id, nombre: item.name,
        categoria: item.categoria || "Otros", precio: Number(item.price) || 0, cantidad: 1,
        protein: "", salsa: "", preparacion: "", alga: null, bomba: false,
        extras: [], platExtras: [], nota: "",
      }];
    });
  };
  const cantidad = (id, d) => setCart(prev => prev
    .map(i => i.uid === id ? { ...i, cantidad: i.cantidad + d } : i).filter(i => i.cantidad > 0));
  const guardarPrecio = () => {
    const n = parseFloat(editando.valor);
    if (n >= 0) setCart(prev => prev.map(i => i.uid === editando.uid ? { ...i, precio: redondear(n) } : i));
    setEditando(null);
  };

  const cobrar = async () => {
    if (enviando.current || bloqueado) return;
    if (!navigator.onLine) return setError("Sin conexión. El pedido sigue en pantalla.");
    enviando.current = true;
    setSending(true);
    setError("");
    try {
      const turno = await nuevoTurno(db, configDocRef);
      const m = mesa.trim();
      await addDoc(colRef("pedidos"), {
        nombre: m ? "Mesa " + m : "Mostrador",
        telefono: "", entrega: "recoger", direccion: "", mesa: m,
        pago: mesero ? "por cobrar" : pago, costoEnvio: 0,
        ...(mesero ? { pagado: false, mesero } : {}),
        articulos: cart.map(aArticulo),
        subtotal, descuentoAplicado: descuento, tipoDescuento: desc?.tipo || "%",
        total, totalFinal: total,
        estado: "nuevo", origen: "pos", turno,
        creadoEn: serverTimestamp(), ...camposPeriodo(),
      });
      setUltima({ turno, total, mesa: m,
        cambio: !mesero && pago === "efectivo" && pagaCon >= total ? redondear(pagaCon - total) : 0 });
      sonar(mesero ? "confirmado" : "cobro");
      borradores.delete(claveBorrador);
      setCart([]); setMesa(mesaFija || ""); setDesc(null); setRecibido(""); setPago("efectivo");
      onPedidoCreado?.();
    } catch (e) {
      console.error(e);
      setError("No se registró el pedido. Revisa la conexión e intenta de nuevo.");
      sonar("error");
    }
    enviando.current = false;
    setSending(false);
  };

  return (
    <div ref={rootRef} className="pos-root" style={{ height: alto || "auto" }}>
      <style>{css(G)}</style>

      <div className="pos-menu">
        <div className="pos-bar">
          <div className="pos-hero">
            <div className="pos-brand-wrap">
              <div style={{
                width: 48, height: 48, borderRadius: 14, flexShrink: 0,
                background: "rgba(255,255,255,.06)", border: `1.5px solid ${G.gold}88`,
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 6px 18px rgba(194,142,67,.28)",
              }}>
                <img
                  src={brand?.logoUrl || (tenantId === "shekinah" ? LOGO_FLAMA : logo) || LOGO_FLAMA}
                  alt={nombreNegocio}
                  className="pos-hero-logo"
                  style={{ height: 34, width: 34 }}
                />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontFamily: FONT_DISPLAY, fontSize: 23, fontWeight: 700, color: G.goldLight, letterSpacing: .6, lineHeight: 1 }}>
                    {mesero ? `Menú · Mesa ${mesaFija}` : "Punto de Venta"}
                  </span>
                  <span className="pos-live-pill">
                    <span className="pos-live-dot" aria-hidden="true" />
                    {mesero ? "" : "Caja activa · "}{productos.length} platillos
                  </span>
                </div>
                <p style={{ margin: "3px 0 0", fontSize: 11.5, color: "#c9bfa9" }}>
                  {nombreNegocio} · {mesero ? "Toca para agregar a la comanda" : "Selecciona productos para armar el ticket"}
                </p>
              </div>
            </div>

            <div className="pos-hero-actions">
              <div className="pos-search-wrap">
                <input
                  className="pos-search"
                  value={busqueda}
                  onChange={e => setBusqueda(e.target.value)}
                  placeholder="Buscar en todo el menú…"
                />
                {busqueda && (
                  <button
                    type="button"
                    aria-label="Limpiar búsqueda"
                    onClick={() => setBusqueda("")}
                    style={{
                      position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)",
                      background: "none", border: "none", color: "#e6dfcf", fontSize: 13, cursor: "pointer", padding: 2,
                    }}>✕</button>
                )}
              </div>
              {!mesero && <>
              <button id="btn-open-wa-modal" onClick={() => setVerWA(true)} className="pos-hero-btn ghost">
                Pedido WhatsApp
              </button>
              </>}
            </div>
          </div>

          <div className="pos-cats-wrap">
            <div className="pos-cats">
              {categorias.map(c => (
                <Pill key={c} id={`pos-tab-${c}`} on={!q && actual === c}
                  onClick={() => { setCat(c); setBusqueda(""); }}>{c === COMBOS ? "Combos" : c}</Pill>
              ))}
            </div>
          </div>
        </div>

        {cargando && <p style={{ textAlign: "center", color: G.textSub, padding: 40 }}>Cargando menú…</p>}
        {!cargando && !visibles.length && !combosVisibles.length && (
          <p style={{ textAlign: "center", color: G.textSub, padding: 40 }}>
            {q ? "Sin resultados." : "Todavía no hay productos en el menú."}</p>
        )}

        <div className="pos-grid">
          {visibles.map((p, idx) => (
            <button key={`${actual}-${q}-${p.id}`} id={`pos-item-${p.id}`} className="pos-card"
              style={{ animationDelay: `${Math.min(idx, 11) * 40}ms` }} onClick={() => tocar(p)}>
              <div className="pos-card-img"><FoodImg src={p.imagen} alt="" categoria={p.categoria} /></div>
              <div style={{ padding: "9px 12px 11px", flex: 1, display: "flex", flexDirection: "column" }}>
                <p className="pos-card-name">{p.name}</p>
                <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: G.goldBg }}>{MXN(p.price)}</span>
                  {necesitaOpciones(p) && <span style={{ fontSize: 11, color: G.textSub }}>Con opciones</span>}
                </div>
              </div>
            </button>
          ))}
          {combosVisibles.map((p, idx) => (
            <button key={`${actual}-${q}-pkg-${p.id}`} id={`pos-pkg-${p.id}`} className="pos-card" onClick={() => setCombo(p)}
              style={{ padding: 14, borderColor: G.gold, animationDelay: `${Math.min(idx, 11) * 40}ms` }}>
              <p className="pos-card-name">{p.nombre}</p>
              {(p.items || []).slice(0, 4).map((it, i) => (
                <span key={i} style={{ fontSize: 12, color: G.textSub }}>
                  {it.cantidad > 1 ? `${it.cantidad}× ` : ""}{it.nombre}</span>
              ))}
              <span style={{ marginTop: "auto", paddingTop: 8, fontFamily: FONT_DISPLAY, fontSize: 22,
                fontWeight: 700, color: G.goldBg }}>{MXN(p.precio)}</span>
            </button>
          ))}
        </div>
      </div>

      <aside id="pos-cart-panel" className={`pos-cart ${verCarrito ? "abierto" : ""}`}>
        <div className="pos-cart-head">
          {isMobile && (
            <button type="button" onClick={() => setVerCarrito(false)} style={{ position: "relative", background: "none",
              border: `1px solid ${G.goldLight}`, color: G.goldLight, borderRadius: 999, padding: "7px 14px", marginBottom: 10, cursor: "pointer" }}>
              ← Seguir agregando</button>
          )}
          <p style={{ margin: "0 0 8px", color: G.goldLight, fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, position: "relative" }}>
            Pedido actual{piezas ? ` (${piezas})` : ""}</p>
          <input id="pos-mesa" className="pos-input" value={mesa} onChange={e => setMesa(e.target.value)} readOnly={!!mesaFija}
            placeholder="Número de mesa (vacío = mostrador)" style={{ position: "relative" }} />
        </div>

        <div style={{ flex: 1, overflowY: "auto", minHeight: 90 }}>
          {ultima && (
            <div role="status" className="pos-status">
              <p style={{ margin: "0 0 4px", fontWeight: 700 }}>
                <span className="pos-status-dot" aria-hidden="true" />
                Enviado a cocina · Turno #{ultima.turno}
              </p>
              <p style={{ margin: 0, fontSize: 13 }}>Total {MXN(ultima.total)}{ultima.mesa ? ` · Mesa ${ultima.mesa}` : ""}</p>
              {ultima.cambio > 0 && <p style={{ margin: "6px 0 0", fontSize: 20, fontWeight: 700 }}>Cambio {MXN(ultima.cambio)}</p>}
            </div>
          )}
          {!cart.length && !ultima && (
            <p style={{ textAlign: "center", color: G.textSub, fontSize: 13, padding: "30px 16px" }}>
              Toca un platillo para agregarlo.</p>
          )}
          {cart.map(i => (
            <div key={i.uid} className="pos-cart-item">
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 14, color: G.dark }}>{i.nombre}</p>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: G.textSub }}>
                  {[i.preparacion, i.protein, i.salsa, i.alga === false && "Sin alga", i.bomba && "Bomba",
                    ...i.extras, ...i.platExtras.map(p => `+ ${p}`), ...(i.itemsPaquete || [])].filter(Boolean).join(", ")}
                </p>
                {i.nota && <p style={{ margin: "2px 0 0", fontSize: 12, color: "#a8620a", fontStyle: "italic" }}>{i.nota}</p>}
                {mesero ? <p style={{ margin: "3px 0 0", fontSize: 11, color: G.goldBg }}>{MXN(i.precio)} c/u</p> : editando?.uid === i.uid ? (
                  <input className="pos-input" type="number" min="0" autoFocus value={editando.valor}
                    style={{ width: 100, marginTop: 4, padding: "4px 8px" }}
                    onChange={e => setEditando({ uid: i.uid, valor: e.target.value })}
                    onBlur={guardarPrecio}
                    onKeyDown={e => { if (e.key === "Enter") guardarPrecio(); if (e.key === "Escape") setEditando(null); }} />
                ) : (
                  <button onClick={() => setEditando({ uid: i.uid, valor: String(i.precio) })} style={{ background: "none",
                    border: "none", padding: 0, marginTop: 3, fontSize: 11, color: G.goldBg, textDecoration: "underline", cursor: "pointer" }}>
                    {MXN(i.precio)} c/u · editar precio</button>
                )}
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button className="pos-qty" onClick={() => cantidad(i.uid, -1)} aria-label="Menos">−</button>
                  <strong style={{ minWidth: 18, textAlign: "center" }}>{i.cantidad}</strong>
                  <button className="pos-qty" onClick={() => cantidad(i.uid, 1)} aria-label="Más">+</button>
                </div>
                <p style={{ margin: "4px 0 0", fontWeight: 700, color: G.dark }}>{MXN(i.precio * i.cantidad)}</p>
                <button onClick={() => setCart(p => p.filter(x => x.uid !== i.uid))} style={{ background: "none",
                  border: "none", padding: 0, fontSize: 12, color: "#c0392b", cursor: "pointer" }}>Quitar</button>
              </div>
            </div>
          ))}
        </div>

        <div style={{ padding: 14, borderTop: `1px solid ${G.divider}`, background: G.offWhite }}>
          {!mesero && cart.length > 0 && (desc ? (
            <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
              {["%","$"].map(t => <Pill key={t} on={desc.tipo === t} onClick={() => setDesc({ ...desc, tipo: t })}>{t}</Pill>)}
              <input id="discount-value" className="pos-input" type="number" min="0" autoFocus value={desc.valor}
                onChange={e => setDesc({ ...desc, valor: e.target.value })} placeholder="Descuento" />
              <Pill onClick={() => setDesc(null)}>Quitar</Pill>
            </div>
          ) : (
            <button id="discount-toggle-open" onClick={() => setDesc({ tipo: "%", valor: "" })} style={{ background: "none",
              border: "none", padding: 0, marginBottom: 10, fontSize: 12, color: G.goldBg, textDecoration: "underline", cursor: "pointer" }}>
              Aplicar descuento</button>
          ))}

          {!mesero && <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            {PAGOS.map(([v, l]) => (
              <Pill key={v} id={`pos-payment-${v}`} on={pago === v} onClick={() => setPago(v)}
                style={{ flex: 1, padding: "9px 4px", fontSize: 12 }}>{l}</Pill>
            ))}
          </div>}
          {!mesero && pago === "efectivo" && cart.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <input id="pos-efectivo-recibido" className="pos-input" type="number" min="0" value={recibido}
                onChange={e => setRecibido(e.target.value)} placeholder="Paga con (vacío = exacto)" />
              {recibido !== "" && (
                <p style={{ margin: "6px 0 0", fontWeight: 700, color: falta ? "#c0392b" : "#1a7a40" }}>
                  {falta ? `Faltan ${MXN(total - (pagaCon || 0))}` : `Cambio ${MXN(pagaCon - total)}`}</p>
              )}
            </div>
          )}

          {descuento > 0 && <p style={{ margin: "0 0 4px", fontSize: 13, color: "#c0392b", textAlign: "right" }}>
            Subtotal {MXN(subtotal)} · Descuento −{MXN(descuento)}</p>}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
            <span style={{ fontWeight: 700, color: G.textSub }}>Total</span>
            <span style={{ fontFamily: FONT_DISPLAY, fontSize: 32, fontWeight: 700, color: G.dark }}>{MXN(total)}</span>
          </div>
          {error && <p role="alert" style={{ color: "#c0392b", fontWeight: 700, fontSize: 13, margin: "0 0 8px" }}>{error}</p>}
          <button id="btn-cobrar" onClick={cobrar} disabled={bloqueado} className={`pos-cta ${bloqueado ? "off" : ""}`}>
            {sending ? "Registrando…" : mesero ? "Enviar a cocina" : "Cobrar y enviar a cocina"}</button>
        </div>
      </aside>

      {isMobile && !verCarrito && (cart.length > 0 || ultima) && (
        <button id="pos-mobile-bar" className="pos-cta" style={{ position: "fixed", left: 12, right: 12, width: "auto",
          bottom: "calc(12px + env(safe-area-inset-bottom))", zIndex: 440 }} onClick={() => setVerCarrito(true)}>
          {cart.length ? `Ver pedido y ${mesero ? "enviar" : "cobrar"} (${piezas}) · ${MXN(total)}` : `Turno #${ultima.turno} enviado`}</button>
      )}
      {isMobile && <div style={{ height: 84 }} />}

      {opciones && <Opciones item={opciones} onAdd={agregar} onClose={() => setOpciones(null)} G={G} />}
      {combo && <Combo pkg={combo} onAdd={agregar} onClose={() => setCombo(null)} G={G} />}
      {verWA && <PedidoWhatsApp G={G} productos={productos} onClose={() => setVerWA(false)} />}
    </div>
  );
}

// ── Captura manual de pedidos que llegan por WhatsApp ────────────────
function PedidoWhatsApp({ G, productos, onClose }) {
  const { db, colRef, configDocRef } = useTenant();
  const vacia = () => ({ uid: uid(), desc: "", cantidad: 1, precio: "" });
  const [f, setF] = useState({ nombre: "", telefono: "", entrega: "recoger", direccion: "", pago: "efectivo", nota: "" });
  const [lineas, setLineas] = useState([vacia()]);
  const [envio, setEnvio] = useState(30);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [turnoListo, setTurnoListo] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target ? e.target.value : e });

  useEffect(() => {
    getDoc(configDocRef("general")).then(d => {
      if (d.data()?.deliveryCost != null) setEnvio(Number(d.data().deliveryCost));
    }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Si el texto coincide con un producto, se llena su precio
  const editar = (id, k, v) => setLineas(ls => ls.map(l => {
    if (l.uid !== id) return l;
    const prod = k === "desc" && productos.find(p => p.name?.toLowerCase() === v.trim().toLowerCase());
    return { ...l, [k]: v, ...(prod ? { precio: String(prod.price) } : {}) };
  }));

  const usadas = lineas.filter(l => l.desc.trim());
  const subtotal = redondear(usadas.reduce((s, l) => s + (parseFloat(l.precio) || 0) * l.cantidad, 0));
  const costoEnvio = f.entrega === "domicilio" ? envio : 0;
  const total = redondear(subtotal + costoEnvio);

  const registrar = async () => {
    if (sending) return;
    if (!f.nombre.trim()) return setError("Escribe el nombre del cliente.");
    if (!usadas.length) return setError("Agrega al menos un artículo.");
    if (usadas.some(l => !(parseFloat(l.precio) > 0))) return setError("Todos los artículos necesitan precio.");
    if (lineas.some(l => !l.desc.trim() && l.precio)) return setError("Hay un precio sin descripción.");
    if (f.entrega === "domicilio" && !f.direccion.trim()) return setError("Falta la dirección.");
    if (!navigator.onLine) return setError("Sin conexión.");
    setSending(true);
    setError("");
    try {
      const turno = await nuevoTurno(db, configDocRef);
      await addDoc(colRef("pedidos"), {
        nombre: f.nombre.trim(), telefono: f.telefono.trim(), entrega: f.entrega,
        direccion: f.entrega === "domicilio" ? f.direccion.trim() : "",
        pago: f.pago, mesa: "", costoEnvio,
        articulos: usadas.map((l, i) => {
          const nombre = sinEmoji(l.desc);
          const prod = productos.find(p => p.name?.toLowerCase() === nombre.toLowerCase());
          return {
            nombre, categoria: prod?.categoria || "Otros", cantidad: l.cantidad,
            subtotal: redondear(parseFloat(l.precio) * l.cantidad),
            protein: "", salsa: "", bomba: false, extras: [], platExtras: [], alga: null,
            preparacion: "", nota: i === 0 ? f.nota.trim() : "",
          };
        }),
        subtotal, descuentoAplicado: 0, tipoDescuento: "%", total, totalFinal: total,
        estado: "nuevo", origen: "whatsapp", turno,
        creadoEn: serverTimestamp(), ...camposPeriodo(),
      });
      setTurnoListo(turno);
    } catch (e) {
      console.error(e);
      setError("No se pudo registrar. Revisa la conexión.");
    }
    setSending(false);
  };

  if (turnoListo) return (
    <Hoja titulo="Pedido registrado" onClose={onClose} G={G}
      pie={<button className="pos-cta" onClick={onClose}>Listo</button>}>
      <p style={{ textAlign: "center", fontFamily: FONT_DISPLAY, fontSize: 40, fontWeight: 700 }}>#{turnoListo}</p>
    </Hoja>
  );

  return (
    <Hoja titulo="Pedido de WhatsApp" onClose={onClose} G={G} pie={<>
      {error && <p role="alert" style={{ color: "#c0392b", fontWeight: 700, fontSize: 13, margin: "0 0 8px" }}>{error}</p>}
      <button id="btn-registrar-wa" className={`pos-cta ${sending ? "off" : ""}`} disabled={sending} onClick={registrar}>
        {sending ? "Registrando…" : `Registrar y enviar a cocina · ${MXN(total)}`}</button>
    </>}>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        <input id="wa-nombre" className="pos-input" placeholder="Nombre" value={f.nombre} onChange={set("nombre")} />
        <input id="wa-telefono" className="pos-input" type="tel" placeholder="Teléfono" value={f.telefono} onChange={set("telefono")} />
      </div>
      <Grupo G={G} titulo="Entrega">
        <Pill on={f.entrega === "recoger"} onClick={() => set("entrega")("recoger")}>Recoger</Pill>
        <Pill on={f.entrega === "domicilio"} onClick={() => set("entrega")("domicilio")}>Domicilio (+{MXN(envio)})</Pill>
      </Grupo>
      {f.entrega === "domicilio" && <input className="pos-input" style={{ marginBottom: 14 }}
        placeholder="Dirección" value={f.direccion} onChange={set("direccion")} />}
      <Grupo G={G} titulo="Pago validado">
        {PAGOS.map(([v, l]) => <Pill key={v} on={f.pago === v} onClick={() => set("pago")(v)}>{l}</Pill>)}
      </Grupo>
      <p style={{ margin: "0 0 8px", fontWeight: 700, fontSize: 14 }}>Artículos</p>
      <datalist id="wa-productos">{productos.map(p => <option key={p.id} value={p.name} />)}</datalist>
      {lineas.map(l => (
        <div key={l.uid} style={{ display: "flex", gap: 6, marginBottom: 6 }}>
          <input className="pos-input" type="number" min="1" aria-label="Cantidad" style={{ width: 60 }} value={l.cantidad}
            onChange={e => editar(l.uid, "cantidad", Math.max(1, parseInt(e.target.value) || 1))} />
          <input className="pos-input" list="wa-productos" placeholder="Platillo" value={l.desc}
            onChange={e => editar(l.uid, "desc", e.target.value)} />
          <input className="pos-input" type="number" min="0" placeholder="Precio c/u" style={{ width: 110 }} value={l.precio}
            onChange={e => editar(l.uid, "precio", e.target.value)} />
          {lineas.length > 1 && <button className="pos-qty" aria-label="Quitar"
            onClick={() => setLineas(ls => ls.filter(x => x.uid !== l.uid))}>✕</button>}
        </div>
      ))}
      <Pill onClick={() => setLineas(ls => [...ls, vacia()])}>+ Agregar artículo</Pill>
      <textarea className="pos-input" rows={2} style={{ marginTop: 12, resize: "none" }}
        placeholder="Nota para cocina" value={f.nota} onChange={set("nota")} />
    </Hoja>
  );
}
