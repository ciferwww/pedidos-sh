// Sonidos generados en el navegador (sin archivos). Un solo motor para toda la app.
let ctx = null, salida = null;
const CLAVE = "shkSonido";

export const sonidoActivo = () => { try { return localStorage.getItem(CLAVE) !== "no"; } catch { return true; } };
export const guardarSonido = (si) => { try { localStorage.setItem(CLAVE, si ? "si" : "no"); } catch { /* sin almacenamiento */ } };

export function desbloquear() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      salida = ctx.createDynamicsCompressor(); // evita distorsión cuando suenan varias notas
      salida.connect(ctx.destination);
      // iPad y celulares duermen el audio: se despierta con cualquier toque
      window.addEventListener("pointerdown", () => ctx.state !== "running" && ctx.resume());
    }
    if (ctx.state !== "running") ctx.resume();
  } catch { /* equipo sin audio */ }
}

function parcial(freq, inicio, dur, vol) {
  const t = ctx.currentTime + inicio;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(salida);
  o.start(t); o.stop(t + dur + 0.05);
}
// Marimba: nota redonda y corta. Campana: brillante y con cola.
const marimba = (f, t, v = 0.3, d = 0.35) => { parcial(f, t, d, v); parcial(f * 3.98, t, d * 0.25, v * 0.25); };
const campana = (f, t, v = 0.3, d = 1.1) => {
  parcial(f, t, d, v); parcial(f * 2.01, t, d * 0.6, v * 0.45); parcial(f * 3.02, t, d * 0.35, v * 0.2);
};

const DO = 523.25, MI = 659.25, SOL = 783.99, LA = 880, DO2 = 1046.5, MI2 = 1318.5;

const SONIDOS = {
  agregar:    () => marimba(SOL, 0, 0.22, 0.22),
  confirmado: () => [DO, MI, SOL, DO2].forEach((f, i) => marimba(f, i * 0.09, 0.28, 0.45)),
  // El más fuerte y repetido: tiene que oírse en la cocina
  nuevoPedido: () => [0, 0.9].forEach(ini => [MI, SOL, DO2].forEach((f, i) => campana(f, ini + i * 0.16, 0.55, 0.9))),
  listo:      () => { campana(LA, 0, 0.35); campana(MI2, 0.18, 0.35, 1.3); },
  cobro:      () => { marimba(DO2, 0, 0.25, 0.15); campana(MI2, 0.08, 0.3, 0.7); campana(MI2 * 1.5, 0.14, 0.18, 0.6); },
  error:      () => { marimba(233, 0, 0.35, 0.25); marimba(196, 0.15, 0.35, 0.35); },
  entrada:    () => [DO, SOL, DO2].forEach((f, i) => campana(f, i * 0.12, 0.28, 0.8)),
  salida:     () => [DO2, SOL, DO].forEach((f, i) => campana(f, i * 0.14, 0.26, 0.8)),
};

export function sonar(nombre) {
  if (!sonidoActivo()) return;
  desbloquear();
  if (!ctx) return;
  try { SONIDOS[nombre]?.(); } catch { /* el sonido nunca debe romper la app */ }
}
