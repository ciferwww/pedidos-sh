// Reglas compartidas de pedidos: opciones del menú, turnos, fechas y ventas.
import { runTransaction } from "firebase/firestore";

// ── Opciones y precios (los usan el menú del cliente y el punto de venta) ──
export const PROTEINS_SUSHI  = ["Camarón","Res","Pollo","Tocino","Surimi","Tampico"];
export const PROTEINS_BURGER = ["Res","Pollo","Camarón"];
export const PROTEINS_PLAT   = ["Res","Pollo","Camarón"];
export const SAUCES_BONELESS = ["BBQ","Mitad y Mitad","Búfalo","Mixto"];
export const SAUCES_ROLL     = ["BBQ","Búfalo","Mixto"];
export const SUSHI_EXTRAS    = ["Philadelphia","Gratinado","Ingrediente extra"];
export const BOMBA_PRICE     = 165;
export const EXTRA_SUSHI     = 20;
export const EXTRA_PLAT      = 30;

export const esPlatilloSushi = (item) =>
  Boolean(item?.isSushi || String(item?.categoria || "").trim().toLowerCase() === "sushi");

export const EXTRAS_MENU_ITEMS = [
  { id: "extra-orden-tampico",   name: "Orden de tampico", price: 10, categoria: "Extras", orden: 1, desc: "Porción extra de tampico preparado." },
  { id: "extra-aderezo-serrano", name: "Aderezo serrano",  price: 10, categoria: "Extras", orden: 2, desc: "Aderezo cremoso con chile serrano." },
  { id: "extra-aderezo-chipotle",name: "Aderezo chipotle", price: 10, categoria: "Extras", orden: 3, desc: "Aderezo cremoso de chipotle." },
  { id: "extra-salsa-anguila",   name: "Salsa anguila",    price: 10, categoria: "Extras", orden: 4, desc: "Salsa dulce estilo anguila." },
  { id: "extra-soya",            name: "Soya",             price: 10, categoria: "Extras", orden: 5, desc: "Porción de salsa soya." },
  { id: "extra-aderezo-pina",    name: "Aderezo piña",     price: 10, categoria: "Extras", orden: 6, desc: "Aderezo dulce con toque de piña." },
].map(item => ({
  ...item,
  disponible: true,
  tags: [],
  hasProtein: false,
  hasBurgerProtein: false,
  sauceOptions: "",
  isSushi: false,
  hasExtras: false,
  imagen: null,
}));

export function fusionarExtrasMenu(docs = []) {
  const existentes = new Set(docs.map(d => String(d.name || "").trim().toLowerCase()));
  const faltantes = EXTRAS_MENU_ITEMS.filter(it => !existentes.has(it.name.toLowerCase()));
  return [...docs, ...faltantes];
}

export const redondear = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const MXN = (n) =>
  `$${(Number(n) || 0).toLocaleString("es-MX", { maximumFractionDigits: 2 })}`;

// Quita emojis de datos viejos (por ejemplo paquetes guardados con icono)
export const sinEmoji = (s) =>
  String(s || "").replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "").trim();

// ── Ventas ───────────────────────────────────────────────────────────
// Un pedido con tarjeta sin confirmar, rechazado o cancelado NO es venta.
const NO_VENTA = ["pendiente_pago", "pago_rechazado", "cancelado"];
export const esVenta = (p) => !NO_VENTA.includes(p.estado);
export const totalDe = (p) => Number(p.totalFinal ?? p.total ?? 0);
export const fechaDe = (p) => (p.creadoEn?.toDate ? p.creadoEn.toDate() : null);

// ── Fechas (siempre en hora local, nunca con toISOString) ────────────
const pad = (n, l = 2) => String(n).padStart(l, "0");
export const claveDia = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function inicioDe(periodo, d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  if (periodo === "semana") x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // lunes
  if (periodo === "mes") x.setDate(1);
  if (periodo === "anio") x.setMonth(0, 1);
  return x;
}

export function moverPeriodo(periodo, d, delta) {
  const x = inicioDe(periodo, d);
  if (periodo === "dia") x.setDate(x.getDate() + delta);
  if (periodo === "semana") x.setDate(x.getDate() + delta * 7);
  if (periodo === "mes") x.setMonth(x.getMonth() + delta);
  if (periodo === "anio") x.setFullYear(x.getFullYear() + delta);
  return x;
}

// Campos que se guardan en cada pedido para agrupar por día, semana, mes y año
export function camposPeriodo(d = new Date()) {
  return {
    fechaKey:  claveDia(d),
    semanaKey: claveDia(inicioDe("semana", d)),
    mesKey:    claveDia(d).slice(0, 7),
    anio:      d.getFullYear(),
  };
}

// ── Turnos ───────────────────────────────────────────────────────────
// Consecutivo compartido entre todas las cajas (se reinicia cada día).
export async function nuevoTurno(db, configDocRef) {
  const dia = claveDia(new Date());
  const mmdd = dia.slice(5).replace("-", "");
  try {
    const n = await runTransaction(db, async (tx) => {
      const ref = configDocRef("turno");
      const data = (await tx.get(ref)).data() || {};
      const sig = data.fecha === dia ? (data.ultimo || 0) + 1 : 1;
      tx.set(ref, { fecha: dia, ultimo: sig }, { merge: true });
      return sig;
    });
    return `${mmdd}-${pad(n, 3)}`;
  } catch (e) {
    console.warn("No se pudo usar el contador compartido:", e);
    return `${mmdd}-X${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }
}

// Referencia para pedidos web: no compite con los turnos de caja
export function referenciaWeb() {
  const mmdd = claveDia(new Date()).slice(5).replace("-", "");
  return `W${mmdd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}
