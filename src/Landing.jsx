import { useEffect, useRef, useState } from "react";
import { useTenant, useTenantConfig } from "./TenantContext";

// ── Tipografía del sitio (se carga desde Google Fonts en App.jsx) ─────
export const FONT_DISPLAY = "'Cormorant Garamond', Georgia, serif";
export const FONT_BODY    = "'Jost', 'Segoe UI', system-ui, sans-serif";

// ═══════════════════════════════════════════════════════════════════════
//  CONTENIDO DEL SITIO  (edita aquí los textos, fotos y datos reales)
//  Lo que dejes vacío ("" o []) se oculta o se muestra como espacio de foto.
// ═══════════════════════════════════════════════════════════════════════
//
//  FOTOS: copia tus imágenes a  public/img/  con estos nombres y aparecen solas.
//  Si un archivo no existe, se muestra la flama del logo como espacio de foto.
//    hero.jpg · nosotros.jpg · galeria-1.jpg … galeria-8.jpg
//    cat-botanas.jpg · cat-sushi.jpg · cat-platillos.jpg · cat-entradas.jpg
//    cat-hamburguesas.jpg · cat-paquetes.jpg · cat-bebidas.jpg  (foto por defecto de cada categoría)
//  La foto de cada platillo (campo "imagen" en Firestore) siempre tiene prioridad.
const SITE = {
  heroImage:  "/img/hero.jpg",
  aboutImage: "/img/nosotros.jpg",

  about: [
    "Cocinamos cada pedido pensando en que lo disfrutes en familia, en pareja o con amigos.",
    "Cuidamos los ingredientes y el sabor de la casa para que cada platillo llegue como debe.",
  ],
  mision: "Ofrecer platillos de calidad con un servicio cercano y rápido.",
  vision: "Ser el lugar al que siempre quieres volver a pedir.",

  razones: [
    { icono:"01", titulo:"Hecho al momento",
      texto:"Cada platillo se prepara cuando lo pides, para que llegue como debe." },
    { icono:"02", titulo:"Pides como quieras",
      texto:"Recoge en el restaurante o pide a domicilio. Paga en línea, en efectivo o por transferencia." },
    { icono:"03", titulo:"Sigue tu pedido en vivo",
      texto:"Mira cada etapa, desde que lo recibimos hasta que sale hacia ti." },
  ],

  galeria: Array.from({ length: 8 }, (_, i) => `/img/galeria-${i + 1}.jpg`),

  resenas: [],        // [{ nombre:"Ana", texto:"Todo muy rico." }]  vacío = se oculta la sección

  // Una tarjeta por sucursal. Si no pones dirección, no sale el botón "Cómo llegar".
  sucursales: [
    { nombre:"", direccion:"", telefono:"", whatsapp:"", horario:"" },
  ],

  redes:     { facebook:"", instagram:"https://www.instagram.com/shekinahsushiobregon/" },
  mapaEmbed: "",      // URL de "insertar mapa" de Google Maps (opcional)
};

export const LOGO_URL   = "/logo-shekinah.png";   // logo completo (fondo transparente)
export const LOGO_FLAMA = "/logo-flama.png";      // solo la flama
export const CAT_FOTOS = {
  Botanas:"/img/cat-botanas.jpg", Sushi:"/img/cat-sushi.jpg", Platillos:"/img/cat-platillos.jpg",
  Entradas:"/img/cat-entradas.jpg", Hamburguesas:"/img/cat-hamburguesas.jpg",
  Paquetes:"/img/cat-paquetes.jpg", Bebidas:"/img/cat-bebidas.jpg",
};
const GALERIA_N = 8;

const fmt12 = (hhmm = "00:00") => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
};

// ── Logo del tenant: el de Firestore, o el de Shekinah si es el tenant por defecto
export function useLogo() {
  const { tenantId } = useTenant();
  const { brand } = useTenantConfig();
  return brand?.logoUrl || (tenantId === "shekinah" ? LOGO_URL : null);
}

// ── Devuelve la URL solo si la imagen realmente carga
export function useImgOk(url) {
  const [ok, setOk] = useState(null);
  useEffect(() => {
    if (!url) { setOk(null); return; }
    let alive = true;
    const im = new Image();
    im.onload  = () => alive && setOk(url);
    im.onerror = () => alive && setOk(null);
    im.src = url;
    return () => { alive = false; };
  }, [url]);
  return ok;
}

// ── Foto de platillo: foto propia → foto de la categoría → flama del logo
export function FoodImg({ src, alt = "", categoria }) {
  const subidas = useTenant()?.imagenes;
  const lista = [src, subidas?.[`cat-${String(categoria).toLowerCase()}`], CAT_FOTOS[categoria]].filter(Boolean);
  const [i, setI] = useState(0);
  useEffect(() => { setI(0); }, [lista.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  if (i < lista.length) {
    return <img src={lista[i]} alt={alt} loading="lazy" onError={() => setI(n => n + 1)} />;
  }
  return (
    <div aria-hidden="true" style={{
      position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center",
      background:"radial-gradient(circle at 50% 40%, #1d1913, #0A0A0A 75%)" }}>
      <img src={LOGO_FLAMA} alt="" style={{
        position:"static", width:"auto", height:"58%", opacity:.7, objectFit:"contain" }} />
    </div>
  );
}

// ── Aparece al entrar en pantalla ────────────────────────────────────
function Reveal({ children, delay = 0, className = "", style }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setOn(true); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`lp-reveal ${on ? "in" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms`, ...style }}>
      {children}
    </div>
  );
}

function Titulo({ children, sub, center }) {
  return (
    <Reveal className={center ? "lp-center" : ""}>
      <h2 className="lp-h2">{children}</h2>
      {sub && <p className="lp-sub">{sub}</p>}
    </Reveal>
  );
}

export default function Landing({
  brand, isDisabled, pausado, horario, menu,
  cartCount, cartTotal, onOpenMenu, onOpenCart, whatsapp,
}) {
  const { colors: G } = useTenantConfig();
  const logo      = useLogo();
  const { imagenes } = useTenant();
  const heroOk    = useImgOk(imagenes?.hero || SITE.heroImage);
  const aboutOk   = useImgOk(imagenes?.nosotros || SITE.aboutImage);
  const [scrolled, setScrolled]   = useState(false);
  const [scrolledFar, setFar]     = useState(false);
  const [cNombre, setCNombre]     = useState("");
  const [cMsg, setCMsg]           = useState("");

  useEffect(() => {
    const on = () => { setScrolled(window.scrollY > 40); setFar(window.scrollY > 520); };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const nombre = brand?.nombre || "Shekinah";
  const slogan = brand?.slogan || "";

  // Destacados: los marcados como "Popular"; si no hay, los primeros del menú
  const todos = Object.values(menu || {}).flat();
  const populares = todos.filter(i => (i.tags || []).includes("Popular"));
  const destacados = (populares.length ? populares : todos).slice(0, 6);

  const estado = pausado ? "Cocina en pausa" : isDisabled ? "Cerrado por ahora" : "Abierto ahora";
  const estadoColor = isDisabled ? "#ff8a7a" : "#7be3a0";

  const sucursales = SITE.sucursales.map(s => ({
    ...s,
    nombre:   s.nombre   || nombre,
    whatsapp: s.whatsapp || whatsapp,
    horario:  s.horario  || `${fmt12(horario?.abre)} a ${fmt12(horario?.cierra)}`,
  }));

  const enviarContacto = () => {
    if (!cMsg.trim()) return;
    const txt = encodeURIComponent(`Hola, soy ${cNombre.trim() || "un cliente"}. ${cMsg.trim()}`);
    window.open(`https://wa.me/${String(whatsapp).replace(/\D/g, "")}?text=${txt}`, "_blank");
  };

  const css = `
    .lp-root { font-family:${FONT_BODY}; color:${G.dark}; overflow-x:hidden; }
    .lp-root h1, .lp-root h2, .lp-root h3 { font-family:${FONT_DISPLAY}; margin:0; font-weight:700; }
    .lp-root button, .lp-root input, .lp-root textarea { font-family:inherit; }
    .lp-wrap { max-width:1120px; margin:0 auto; padding:0 20px; }
    .lp-sec  { padding:96px 0; position:relative; scroll-margin-top:60px; }

    /* Navegación */
    .lp-nav { position:fixed; top:0; left:0; right:0; z-index:300; padding:16px 0;
      transition:background .3s, box-shadow .3s, padding .3s; }
    .lp-nav.sc { background:rgba(10,10,10,.94); backdrop-filter:blur(8px);
      box-shadow:0 2px 18px rgba(0,0,0,.35); padding:10px 0; }
    .lp-nav-row { display:flex; align-items:center; gap:22px; }
    .lp-brand img { height:46px; width:auto; display:block; transition:height .3s; }
    .lp-nav.sc .lp-brand img { height:38px; }
    .lp-hero-logo { width:clamp(190px,34vw,300px); height:auto; display:block; margin:0 auto;
      filter:drop-shadow(0 10px 40px rgba(194,142,67,.28)); }
    .lp-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
    .lp-foot-logo { height:96px; width:auto; display:block; margin:0 auto 14px; }
    .lp-brand { font-family:${FONT_DISPLAY}; font-size:28px; font-weight:700; letter-spacing:2px;
      color:${G.goldLight}; background:none; border:none; cursor:pointer; padding:0; }
    .lp-links { display:none; gap:24px; margin-left:auto; }
    .lp-links button { background:none; border:none; color:#ece8df; font-size:14px; cursor:pointer;
      padding:4px 0; position:relative; }
    .lp-links button::after { content:""; position:absolute; left:0; bottom:-2px; height:2px; width:100%;
      background:${G.goldLight}; transform:scaleX(0); transform-origin:left; transition:transform .3s; }
    .lp-links button:hover::after { transform:scaleX(1); }
    .lp-nav-actions { margin-left:auto; display:flex; gap:10px; align-items:center; }
    .lp-pill { border:none; border-radius:999px; background:${G.gold}; color:${G.dark}; font-weight:700;
      font-size:13px; padding:9px 18px; cursor:pointer; transition:transform .2s, filter .2s; }
    .lp-pill:hover { transform:translateY(-2px); filter:brightness(1.1); }
    .lp-pill.ghost { background:transparent; color:${G.goldLight}; border:1.5px solid ${G.goldLight}; }

    /* Portada */
    .lp-hero { position:relative; min-height:100vh; display:flex; align-items:center; justify-content:center;
      text-align:center; color:#fff; overflow:hidden; padding:120px 0 80px;
      background:
        radial-gradient(ellipse at 50% 18%, rgba(194,142,67,.22), transparent 55%),
        radial-gradient(ellipse at 90% 90%, rgba(138,90,43,.32), transparent 55%),
        ${G.dark}; }
    .lp-hero-bg { position:absolute; inset:0; background-size:cover; background-position:center; }
    .lp-hero-bg::after { content:""; position:absolute; inset:0; background:linear-gradient(180deg,rgba(10,10,10,.82),rgba(10,10,10,.6) 45%,rgba(10,10,10,.9)); }
    .lp-glow { position:absolute; width:520px; height:520px; border-radius:50%; filter:blur(70px);
      background:rgba(226,188,126,.24); top:-140px; left:-140px; animation:lpDrift 14s ease-in-out infinite alternate; }
    .lp-glow.b { background:rgba(138,90,43,.55); top:auto; left:auto; bottom:-180px; right:-140px;
      animation-duration:19s; animation-direction:alternate-reverse; }
    .lp-ring { position:absolute; border:1.5px solid rgba(226,188,126,.3); border-radius:50%;
      animation:lpFloat 9s ease-in-out infinite; }
    @keyframes lpDrift { from{transform:translate(0,0) scale(1)} to{transform:translate(70px,50px) scale(1.18)} }
    @keyframes lpFloat { 0%,100%{transform:translateY(0) rotate(0)} 50%{transform:translateY(-24px) rotate(10deg)} }
    @keyframes lpRise  { from{opacity:0;transform:translateY(26px)} to{opacity:1;transform:none} }
    .lp-rise { animation:lpRise .9s cubic-bezier(.2,.7,.2,1) both; }

    .lp-status { display:inline-flex; align-items:center; gap:8px; padding:7px 16px; border-radius:999px;
      background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.18); font-size:13px; }
    .lp-dot { width:9px; height:9px; border-radius:50%; animation:lpBlink 1.8s ease-in-out infinite; }
    @keyframes lpBlink { 0%,100%{opacity:1} 50%{opacity:.35} }
    .lp-hero h1 { font-size:clamp(56px,12vw,136px); line-height:.95; letter-spacing:4px; color:${G.offWhite};
      margin:22px 0 10px; text-shadow:0 6px 40px rgba(0,0,0,.4); }
    .lp-slogan { color:${G.goldLight}; letter-spacing:4px; font-size:clamp(11px,1.6vw,14px); font-weight:500; margin:0 0 26px; }
    .lp-lead { max-width:520px; margin:0 auto 38px; color:#ece8df; font-size:17px; line-height:1.6; }

    /* Botón grande del menú */
    .lp-cta-wrap { position:relative; display:inline-block; }
    .lp-cta-wrap::after { content:""; position:absolute; inset:-6px; border-radius:999px;
      border:2px solid rgba(226,188,126,.75); animation:lpPulse 2.4s ease-out infinite; pointer-events:none; }
    .lp-cta { position:relative; display:inline-flex; flex-direction:column; align-items:center; gap:2px;
      padding:20px 58px; border:none; border-radius:999px; cursor:pointer; overflow:hidden;
      background:linear-gradient(135deg,${G.gold},${G.goldLight} 50%,${G.gold}); background-size:200% 100%;
      color:${G.dark}; font-family:${FONT_DISPLAY}; font-size:32px; font-weight:700; line-height:1.1;
      box-shadow:0 10px 40px rgba(194,142,67,.5);
      transition:transform .25s, box-shadow .25s; animation:lpSlide 3.2s ease-in-out infinite; }
    .lp-cta small { font-family:${FONT_BODY}; font-size:12px; font-weight:500; letter-spacing:.5px; opacity:.8; }
    .lp-cta::before { content:""; position:absolute; top:0; left:-60%; width:40%; height:100%;
      background:linear-gradient(100deg,transparent,rgba(255,255,255,.6),transparent);
      transform:skewX(-20deg); animation:lpShine 3.6s ease-in-out infinite; }
    .lp-cta:hover { transform:translateY(-3px) scale(1.04); box-shadow:0 16px 52px rgba(226,188,126,.7); }
    .lp-cta:active { transform:scale(.98); }
    .lp-cta.alt { background:${G.dark}; color:${G.goldLight}; border:1.5px solid ${G.goldLight}; box-shadow:0 10px 30px rgba(0,0,0,.35); animation:none; }
    .lp-cta.alt::before { background:linear-gradient(100deg,transparent,rgba(226,188,126,.45),transparent); }
    @keyframes lpShine { 0%{left:-60%} 55%,100%{left:130%} }
    @keyframes lpPulse { 0%{transform:scale(1);opacity:.9} 100%{transform:scale(1.16,1.5);opacity:0} }
    @keyframes lpSlide { 0%,100%{background-position:0% 50%} 50%{background-position:100% 50%} }
    .lp-more { display:block; margin:26px auto 0; background:none; border:none; color:#ece8df; font-size:14px; cursor:pointer; opacity:.85; }
    .lp-more:hover { color:${G.goldLight}; }
    .lp-scroll { position:absolute; bottom:22px; left:50%; width:22px; height:36px; margin-left:-11px;
      border:2px solid rgba(255,255,255,.4); border-radius:12px; }
    .lp-scroll::after { content:""; position:absolute; top:6px; left:50%; width:3px; height:7px; margin-left:-1.5px;
      border-radius:2px; background:${G.goldLight}; animation:lpWheel 1.8s ease-in-out infinite; }
    @keyframes lpWheel { 0%{opacity:0;transform:translateY(0)} 40%{opacity:1} 100%{opacity:0;transform:translateY(12px)} }

    /* Títulos y reveal */
    .lp-reveal { opacity:0; transform:translateY(20px);
      transition:opacity .75s ease, transform .75s cubic-bezier(.2,.7,.2,1); }
    .lp-reveal.in { opacity:1; transform:none; }
    .lp-h2 { font-size:clamp(36px,5vw,56px); line-height:1.02; position:relative; padding-bottom:20px; margin-bottom:22px; }
    .lp-h2::after { content:""; position:absolute; left:0; bottom:0; height:3px; width:0; border-radius:3px;
      background:linear-gradient(90deg,${G.gold},${G.goldLight}); transition:width .9s .25s cubic-bezier(.2,.7,.2,1); }
    .lp-reveal.in .lp-h2::after { width:76px; }
    .lp-center { text-align:center; }
    .lp-center .lp-h2::after { left:50%; margin-left:-38px; }
    .lp-sub { color:${G.textSub}; font-size:17px; line-height:1.65; max-width:560px; margin:0 0 30px; }
    .lp-center .lp-sub { margin-left:auto; margin-right:auto; }

    /* Nosotros */
    .lp-about { background:${G.offWhite}; }
    .lp-two { display:grid; grid-template-columns:1fr; gap:48px; align-items:center; }
    .lp-photo { position:relative; aspect-ratio:4/5; border-radius:26px; margin:0 14px 14px 0;
      background:linear-gradient(150deg,#0A0A0A,#2a1e10); display:flex; align-items:center; justify-content:center;
      font-size:96px; background-size:cover; background-position:center; }
    .lp-photo::before { content:""; position:absolute; inset:0; border-radius:26px; border:2px solid ${G.gold};
      transform:translate(14px,14px); z-index:-1; transition:transform .45s ease; }
    .lp-photo:hover::before { transform:translate(6px,6px); }
    .lp-mv { display:grid; grid-template-columns:1fr; gap:14px; margin-top:8px; }
    .lp-mv div { background:${G.cardBg}; border-radius:14px; padding:16px 18px; border-left:4px solid ${G.gold};
      transition:transform .3s, box-shadow .3s; }
    .lp-mv div:hover { transform:translateX(6px); box-shadow:0 8px 24px rgba(10,10,10,.1); }
    .lp-mv h3 { font-size:22px; color:${G.goldBg}; margin-bottom:4px; }
    .lp-mv p { margin:0; color:${G.textSub}; font-size:15px; line-height:1.55; }

    /* Razones */
    .lp-why { background:linear-gradient(160deg,#0A0A0A,#1d1710 60%,#3a2812); color:${G.offWhite}; }
    .lp-why .lp-sub { color:#d9d0bf; }
    .lp-cards3 { display:grid; grid-template-columns:1fr; gap:20px; margin-top:40px; }
    .lp-why-card { background:rgba(255,255,255,.06); border:1px solid rgba(226,188,126,.28); border-radius:20px;
      padding:30px 26px; transition:transform .35s cubic-bezier(.2,.7,.2,1), background .35s, border-color .35s, box-shadow .35s; }
    .lp-why-card:hover { transform:translateY(-10px); background:rgba(226,188,126,.16); border-color:${G.goldLight};
      box-shadow:0 18px 44px rgba(0,0,0,.35); }
    .lp-why-ico { width:58px; height:58px; border-radius:50%; background:${G.gold}; display:flex; align-items:center;
      justify-content:center; font-family:${FONT_DISPLAY}; font-weight:700; color:${G.dark}; font-size:24px; margin-bottom:18px; transition:transform .45s cubic-bezier(.3,1.6,.5,1); }
    .lp-why-card:hover .lp-why-ico { transform:rotate(-12deg) scale(1.15); }
    .lp-why-card h3 { font-size:28px; margin-bottom:8px; color:${G.goldLight}; }
    .lp-why-card p { margin:0; color:#ece8df; font-size:15px; line-height:1.6; }

    /* Destacados */
    .lp-feat { background:${G.warmGray}; }
    .lp-dishes { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; margin-top:36px; }
    .lp-dish { position:relative; background:${G.cardBg}; border:1px solid ${G.divider}; border-radius:18px; overflow:hidden;
      cursor:pointer; text-align:left; padding:0; display:flex; flex-direction:column;
      transition:transform .35s cubic-bezier(.2,.7,.2,1), box-shadow .35s, border-color .35s; }
    .lp-dish::before { content:""; position:absolute; inset:0; opacity:0; transition:opacity .4s;
      background:linear-gradient(160deg,${G.gold}00 25%,${G.gold}38 100%); pointer-events:none; }
    .lp-dish::after { content:""; position:absolute; left:0; bottom:0; width:100%; height:4px;
      background:linear-gradient(90deg,${G.gold},${G.goldLight}); transform:scaleX(0); transform-origin:left;
      transition:transform .45s ease; }
    .lp-dish:hover { transform:translateY(-8px); border-color:${G.gold}; box-shadow:0 20px 44px rgba(10,10,10,.18); }
    .lp-dish:hover::before { opacity:1; }
    .lp-dish:hover::after { transform:scaleX(1); }
    .lp-dish-img { position:relative; aspect-ratio:4/3; background:${G.offWhite}; display:flex; align-items:center; justify-content:center;
      font-size:54px; overflow:hidden; }
    .lp-dish-img img { width:100%; height:100%; object-fit:cover; transition:transform .5s ease; }
    .lp-dish-img span { transition:transform .45s cubic-bezier(.3,1.6,.5,1); }
    .lp-dish:hover .lp-dish-img img { transform:scale(1.1); }
    .lp-dish:hover .lp-dish-img span { transform:scale(1.25) rotate(-8deg); }
    .lp-dish-body { padding:14px 16px 16px; position:relative; z-index:1; }
    .lp-dish-name { font-family:${FONT_DISPLAY}; font-size:21px; font-weight:700; color:${G.dark}; margin:0 0 4px; transition:color .3s; }
    .lp-dish:hover .lp-dish-name { color:${G.goldBg}; }
    .lp-dish-price { font-family:${FONT_DISPLAY}; font-size:22px; font-weight:700; color:${G.goldBg}; }

    /* Banda de llamada */
    .lp-band { background:linear-gradient(120deg,${G.goldLight},${G.gold} 45%,${G.goldBg}); text-align:center; color:${G.dark}; padding:84px 0; overflow:hidden; }
    .lp-band h2 { font-size:clamp(34px,5.4vw,60px); margin-bottom:12px; }
    .lp-band p { margin:0 auto 32px; max-width:480px; font-size:17px; color:#241a0c; }

    /* Galería */
    .lp-gal { background:${G.dark}; color:${G.offWhite}; }
    .lp-gal .lp-sub { color:#c4baa5; }
    .lp-tiles { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; margin-top:36px; }
    .lp-tile { position:relative; aspect-ratio:1; border-radius:18px; overflow:hidden; border:1.5px solid rgba(226,188,126,.18);
      background:linear-gradient(110deg,#161412 30%,#221d18 50%,#161412 70%); background-size:220% 100%;
      animation:lpShimmer 3.6s linear infinite; display:flex; align-items:center; justify-content:center; font-size:46px;
      transition:transform .4s cubic-bezier(.2,.7,.2,1), border-color .4s; }
    .lp-tile img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; transition:transform .6s ease; }
    .lp-tile:hover { transform:scale(1.04); border-color:${G.goldLight}; z-index:2; }
    .lp-tile:hover img { transform:scale(1.12); }
    @keyframes lpShimmer { from{background-position:120% 0} to{background-position:-100% 0} }

    /* Reseñas */
    .lp-rev { background:${G.offWhite}; }
    .lp-rev-card { background:${G.cardBg}; border-radius:18px; padding:24px; border:1px solid ${G.divider};
      transition:transform .3s, box-shadow .3s; }
    .lp-rev-card:hover { transform:translateY(-6px); box-shadow:0 14px 34px rgba(10,10,10,.12); }

    /* Sucursales */
    .lp-loc { background:${G.warmGray}; }
    .lp-loc-card { background:${G.cardBg}; border:1px solid ${G.divider}; border-radius:20px; padding:26px;
      transition:transform .35s cubic-bezier(.2,.7,.2,1), box-shadow .35s, border-color .35s; }
    .lp-loc-card:hover { transform:translateY(-8px); border-color:${G.gold}; box-shadow:0 18px 40px rgba(10,10,10,.15); }
    .lp-locs { display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,420px)); justify-content:center; gap:20px; margin-top:36px; }
    .lp-loc-card h3 { font-size:30px; color:${G.goldBg}; margin-bottom:10px; }
    .lp-loc-card p { margin:0 0 6px; color:${G.textSub}; font-size:15px; line-height:1.5; }
    .lp-btn-row { display:flex; gap:8px; flex-wrap:wrap; margin-top:16px; }
    .lp-lbtn { padding:9px 16px; border-radius:999px; border:1.5px solid ${G.gold}; background:transparent; color:${G.goldBg};
      font-weight:700; font-size:13px; cursor:pointer; text-decoration:none; transition:background .2s, color .2s, transform .2s; }
    .lp-lbtn:hover { background:${G.gold}; color:${G.dark}; transform:translateY(-2px); }

    /* Contacto */
    .lp-contact { background:linear-gradient(160deg,#3a2812,#0A0A0A); color:${G.offWhite}; }
    .lp-contact .lp-sub { color:#e6dfcf; }
    .lp-form { background:${G.cardBg}; border-radius:22px; padding:26px; color:${G.dark}; box-shadow:0 20px 50px rgba(0,0,0,.35); }
    .lp-form label { display:block; font-weight:600; font-size:14px; margin:0 0 6px; }
    .lp-form input, .lp-form textarea { width:100%; box-sizing:border-box; border:1.5px solid ${G.divider}; border-radius:12px;
      padding:12px 14px; font-size:15px; background:${G.cardBg}; color:${G.dark}; outline:none; margin-bottom:16px;
      transition:border-color .2s, box-shadow .2s; }
    .lp-form input:focus, .lp-form textarea:focus { border-color:${G.gold}; box-shadow:0 0 0 3px ${G.gold}33; }
    .lp-send { width:100%; padding:14px; border:none; border-radius:12px; background:${G.green}; color:#fff; font-weight:700;
      font-size:16px; cursor:pointer; transition:transform .2s, filter .2s; }
    .lp-send:hover { transform:translateY(-2px); filter:brightness(1.07); }

    /* Pie */
    .lp-foot { background:${G.dark}; color:#c4baa5; padding:44px 0 90px; border-top:3px solid ${G.gold}; text-align:center; }
    .lp-foot a { color:${G.goldLight}; text-decoration:none; margin:0 10px; font-size:14px; }
    .lp-foot a:hover { text-decoration:underline; }

    /* Botón flotante del menú (celular) */
    .lp-fab { position:fixed; left:50%; bottom:18px; z-index:290; transform:translate(-50%,120px); opacity:0;
      transition:transform .4s cubic-bezier(.2,.7,.2,1), opacity .3s; }
    .lp-fab.show { transform:translate(-50%,0); opacity:1; }
    .lp-fab .lp-cta { padding:14px 40px; font-size:22px; }

    :focus-visible { outline:2px solid ${G.goldLight}; outline-offset:2px; }

    @media (min-width:640px) {
      .lp-dishes { grid-template-columns:repeat(3,minmax(0,1fr)); gap:18px; }
      .lp-tiles  { grid-template-columns:repeat(4,minmax(0,1fr)); }
      .lp-mv     { grid-template-columns:1fr 1fr; }
    }
    @media (min-width:820px) {
      .lp-links { display:flex; }
      .lp-nav-actions { margin-left:0; }
      .lp-cards3 { grid-template-columns:repeat(3,minmax(0,1fr)); }
      .lp-fab { display:none; }
    }
    @media (min-width:900px) {
      .lp-two { grid-template-columns:1.05fr .95fr; gap:72px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .lp-root *, .lp-root *::before, .lp-root *::after { animation:none !important; transition:none !important; }
      .lp-reveal { opacity:1; transform:none; }
      .lp-reveal .lp-h2::after { width:76px; }
    }
  `;

  return (
    <div className="lp-root">
      <style>{css}</style>

      {/* Navegación */}
      <nav className={`lp-nav ${scrolled ? "sc" : ""}`}>
        <div className="lp-wrap lp-nav-row">
          <button className="lp-brand" onClick={()=>go("inicio")} aria-label={nombre}>
            {logo ? <img src={logo} alt={nombre} /> : nombre.toUpperCase()}
          </button>
          <div className="lp-links">
            <button onClick={()=>go("nosotros")}>Nosotros</button>
            <button onClick={()=>go("destacados")}>Destacados</button>
            <button onClick={()=>go("galeria")}>Galería</button>
            <button onClick={()=>go("sucursales")}>Dónde estamos</button>
            <button onClick={()=>go("contacto")}>Contacto</button>
          </div>
          <div className="lp-nav-actions">
            {cartCount > 0 && (
              <button className="lp-pill ghost" onClick={onOpenCart}>Pedido: {cartCount} · ${cartTotal}</button>
            )}
            <button className="lp-pill" onClick={()=>onOpenMenu()}>Ver menú</button>
          </div>
        </div>
      </nav>

      {/* Portada */}
      <header id="inicio" className="lp-hero">
        {heroOk && <div className="lp-hero-bg" style={{backgroundImage:`url(${heroOk})`}} />}
        <div className="lp-glow" />
        <div className="lp-glow b" />
        <div className="lp-ring" style={{width:240,height:240,top:"16%",right:"8%"}} />
        <div className="lp-ring" style={{width:130,height:130,bottom:"20%",left:"9%",animationDelay:"-3s"}} />
        <div className="lp-ring" style={{width:70,height:70,top:"30%",left:"18%",animationDelay:"-6s"}} />

        <div className="lp-wrap" style={{position:"relative",zIndex:2}}>
          <div className="lp-rise" style={{animationDelay:".05s"}}>
            <span className="lp-status">
              <span className="lp-dot" style={{background:estadoColor}} />
              {estado}
              <span style={{opacity:.7}}>de {fmt12(horario?.abre)} a {fmt12(horario?.cierra)}</span>
            </span>
          </div>
          {logo ? (
            <h1 className="lp-rise" style={{animationDelay:".18s",margin:"26px 0 28px",fontSize:0,lineHeight:0}}>
              <img className="lp-hero-logo" src={logo} alt={nombre} />
              <span className="lp-sr">{nombre}</span>
            </h1>
          ) : (<>
            <h1 className="lp-rise" style={{animationDelay:".18s"}}>{nombre.toUpperCase()}</h1>
            {slogan && <p className="lp-slogan lp-rise" style={{animationDelay:".3s"}}>{slogan}</p>}
          </>)}
          <p className="lp-lead lp-rise" style={{animationDelay:".42s"}}>
            Elige tus platillos, personalízalos y pide a domicilio o para recoger.
          </p>
          <div className="lp-rise" style={{animationDelay:".58s"}}>
            <span className="lp-cta-wrap">
              <button id="btn-abrir-menu" className="lp-cta" onClick={()=>onOpenMenu()}>
                Ver el menú y pedir
                <small>Domicilio o para recoger</small>
              </button>
            </span>
            <button className="lp-more" onClick={()=>go("nosotros")}>Conócenos primero</button>
          </div>
        </div>
        <div className="lp-scroll" aria-hidden="true" />
      </header>

      {/* Nosotros */}
      <section id="nosotros" className="lp-sec lp-about">
        <div className="lp-wrap lp-two">
          <div>
            <Titulo>Quiénes somos</Titulo>
            {SITE.about.map((p, i) => (
              <Reveal key={i} delay={100 + i * 90}>
                <p className="lp-sub" style={{maxWidth:520}}>{p}</p>
              </Reveal>
            ))}
            <Reveal delay={300}>
              <div className="lp-mv">
                <div><h3>Misión</h3><p>{SITE.mision}</p></div>
                <div><h3>Visión</h3><p>{SITE.vision}</p></div>
              </div>
            </Reveal>
          </div>
          <Reveal delay={150}>
            <div className="lp-photo"
              style={aboutOk ? {backgroundImage:`url(${aboutOk})`} : undefined}>
              {!aboutOk && <img src={LOGO_FLAMA} alt="" aria-hidden="true" style={{height:"46%",width:"auto",opacity:.85}} />}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Por qué elegirnos */}
      <section className="lp-sec lp-why">
        <div className="lp-wrap">
          <Titulo center sub="Lo que hace que pedir con nosotros sea fácil.">Por qué elegirnos</Titulo>
          <div className="lp-cards3">
            {SITE.razones.map((r, i) => (
              <Reveal key={r.titulo} delay={i * 120}>
                <div className="lp-why-card">
                  <div className="lp-why-ico" aria-hidden="true">{r.icono}</div>
                  <h3>{r.titulo}</h3>
                  <p>{r.texto}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Destacados */}
      {destacados.length > 0 && (
        <section id="destacados" className="lp-sec lp-feat">
          <div className="lp-wrap">
            <Titulo center sub="Lo que más se pide. Toca uno para armarlo a tu gusto.">Nuestros destacados</Titulo>
            <div className="lp-dishes">
              {destacados.map((it, i) => (
                <Reveal key={it.id} delay={(i % 3) * 110}>
                  <button className="lp-dish" style={{width:"100%"}} onClick={()=>onOpenMenu(it)}>
                    <div className="lp-dish-img">
                      <FoodImg src={it.imagen} alt={it.name} categoria={it.categoria} />
                    </div>
                    <div className="lp-dish-body">
                      <p className="lp-dish-name">{it.name}</p>
                      <span className="lp-dish-price">${it.price}</span>
                    </div>
                  </button>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Banda de llamada */}
      <section className="lp-band">
        <div className="lp-wrap">
          <Reveal>
            <h2>¿Ya sabes qué se te antoja?</h2>
            <p>Mira el menú completo y arma tu pedido en un par de minutos.</p>
            <span className="lp-cta-wrap">
              <button className="lp-cta alt" onClick={()=>onOpenMenu()}>
                Ver el menú completo
                <small>Elige, personaliza y pide</small>
              </button>
            </span>
          </Reveal>
        </div>
      </section>

      {/* Galería */}
      <section id="galeria" className="lp-sec lp-gal">
        <div className="lp-wrap">
          <Titulo center sub="Un vistazo a lo que te espera en la mesa.">Galería</Titulo>
          <div className="lp-tiles">
            {Array.from({ length: GALERIA_N }, (_, i) => (
              <Reveal key={i} delay={(i % 4) * 90}>
                <div className="lp-tile">
                  <FoodImg src={imagenes?.[`galeria-${i+1}`] || SITE.galeria[i]} />
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Reseñas (solo si hay) */}
      {SITE.resenas.length > 0 && (
        <section className="lp-sec lp-rev">
          <div className="lp-wrap">
            <Titulo center>Lo que dicen nuestros clientes</Titulo>
            <div className="lp-cards3">
              {SITE.resenas.map((r, i) => (
                <Reveal key={i} delay={i * 110}>
                  <div className="lp-rev-card">
                    <p style={{margin:"0 0 12px",color:G.textSub,lineHeight:1.6}}>{r.texto}</p>
                    <p style={{margin:0,fontWeight:700,color:G.goldBg}}>{r.nombre}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Sucursales */}
      <section id="sucursales" className="lp-sec lp-loc">
        <div className="lp-wrap">
          <Titulo center sub="Pide a domicilio o pasa por tu pedido.">Dónde estamos</Titulo>
          <div className="lp-locs">
            {sucursales.map((s, i) => (
              <Reveal key={i} delay={i * 110}>
                <div className="lp-loc-card">
                  <h3>{s.nombre}</h3>
                  {s.direccion && <p>{s.direccion}</p>}
                  <p>Horario: {s.horario}</p>
                  {s.telefono && <p>Teléfono: {s.telefono}</p>}
                  <div className="lp-btn-row">
                    {s.direccion && (
                      <a className="lp-lbtn" target="_blank" rel="noreferrer"
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.direccion)}`}>Cómo llegar</a>
                    )}
                    {s.telefono && <a className="lp-lbtn" href={`tel:${s.telefono.replace(/\D/g,"")}`}>Llamar</a>}
                    {s.whatsapp && (
                      <a className="lp-lbtn" target="_blank" rel="noreferrer"
                        href={`https://wa.me/${String(s.whatsapp).replace(/\D/g,"")}`}>WhatsApp</a>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          {SITE.mapaEmbed && (
            <Reveal delay={150} style={{marginTop:28}}>
              <iframe title="Mapa" src={SITE.mapaEmbed} loading="lazy"
                style={{width:"100%",height:340,border:0,borderRadius:20}} />
            </Reveal>
          )}
        </div>
      </section>

      {/* Contacto */}
      <section id="contacto" className="lp-sec lp-contact">
        <div className="lp-wrap lp-two">
          <div>
            <Titulo sub="Cuéntanos tu duda o tu pedido especial y te respondemos por WhatsApp.">Contáctanos</Titulo>
          </div>
          <Reveal delay={120}>
            <div className="lp-form">
              <label htmlFor="c-nombre">Tu nombre</label>
              <input id="c-nombre" value={cNombre} onChange={e=>setCNombre(e.target.value)} placeholder="Ej. Juan García" />
              <label htmlFor="c-msg">Mensaje</label>
              <textarea id="c-msg" rows={4} value={cMsg} onChange={e=>setCMsg(e.target.value)}
                placeholder="¿En qué te ayudamos?" />
              <button className="lp-send" onClick={enviarContacto} disabled={!cMsg.trim()}
                style={{opacity:cMsg.trim()?1:.55,cursor:cMsg.trim()?"pointer":"not-allowed"}}>
                Enviar por WhatsApp
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Pie */}
      <footer className="lp-foot">
        <div className="lp-wrap">
          {logo ? (
            <img className="lp-foot-logo" src={logo} alt={nombre} />
          ) : (<>
            <p style={{fontFamily:FONT_DISPLAY,fontSize:30,fontWeight:700,letterSpacing:3,color:G.goldLight,margin:"0 0 6px"}}>
              {nombre.toUpperCase()}
            </p>
            {slogan && <p style={{margin:"0 0 16px",fontSize:12,letterSpacing:3}}>{slogan}</p>}
          </>)}
          <p style={{margin:"0 0 14px"}}>
            {SITE.redes.facebook && <a href={SITE.redes.facebook} target="_blank" rel="noreferrer">Facebook</a>}
            {SITE.redes.instagram && <a href={SITE.redes.instagram} target="_blank" rel="noreferrer">Instagram</a>}
            <a href="#inicio" onClick={e=>{e.preventDefault();go("inicio");}}>Volver arriba</a>
          </p>
          <p style={{margin:0,fontSize:12,opacity:.7}}>© {new Date().getFullYear()} {nombre}. Todos los derechos reservados.</p>
        </div>
      </footer>

      {/* Botón flotante del menú (solo celular, después de la portada) */}
      <div className={`lp-fab ${scrolledFar ? "show" : ""}`}>
        <span className="lp-cta-wrap">
          <button className="lp-cta" onClick={()=>onOpenMenu()}>Ver el menú</button>
        </span>
      </div>
    </div>
  );
}
