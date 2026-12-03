// Lógica del checador. Registros en /tenants/{id}/asistencia:
//   { empleadoId, empleadoNombre, tipo, creadoEn, semanaKey, origen }
//   tipo: "entrada" | "comida_inicio" | "comida_fin" | "salida" | "falta"
// Un checador externo solo necesita escribir documentos con esta misma forma.

export const COMIDA_MIN = 30;
const MAX_JORNADA_MS = 16 * 3600 * 1000;

export const TIPOS = {
  entrada:       "Entrada",
  comida_inicio: "Salida a comer",
  comida_fin:    "Regreso de comer",
  salida:        "Salida",
  falta:         "Falta",
};

const fecha = (r) => r?.creadoEn?.toDate?.() || null;
export const minutosEntre = (a, b) => Math.max(0, Math.round((b - a) / 60000));

// Agrupa los registros de UN empleado en jornadas. Un turno que termina
// después de medianoche pertenece al día en que se marcó la entrada.
export function jornadasDe(registros) {
  const orden = registros.filter(r => r.tipo !== "falta" && fecha(r))
    .sort((a, b) => fecha(a) - fecha(b));
  const jornadas = [];
  let actual = null;
  for (const r of orden) {
    const vencida = actual && fecha(r) - fecha(actual.entrada) > MAX_JORNADA_MS;
    if (r.tipo === "entrada") {
      if (actual && !actual.salida && !vencida) continue; // entrada repetida
      actual = { entrada: r };
      jornadas.push(actual);
    } else if (actual && !vencida && !actual.salida) {
      const campo = { comida_inicio: "comidaInicio", comida_fin: "comidaFin", salida: "salida" }[r.tipo];
      if (campo && !actual[campo]) actual[campo] = r;
    }
  }
  return jornadas.map(j => {
    const comidaMin = j.comidaInicio && j.comidaFin
      ? minutosEntre(fecha(j.comidaInicio), fecha(j.comidaFin)) : 0;
    const trabajadoMin = j.salida
      ? Math.max(0, minutosEntre(fecha(j.entrada), fecha(j.salida)) - comidaMin) : 0;
    return {
      ...j, inicio: fecha(j.entrada), comidaMin, trabajadoMin,
      excesoComidaMin: Math.max(0, comidaMin - COMIDA_MIN),
    };
  });
}

// Qué puede marcar el empleado en este momento
export function estadoActual(registros, ahora = new Date()) {
  const j = jornadasDe(registros).at(-1);
  const abierta = j && !j.salida && ahora - j.inicio <= MAX_JORNADA_MS;
  if (!abierta) {
    if (j?.salida && j.inicio.toDateString() === ahora.toDateString())
      return { estado: "terminado", jornada: j, acciones: [] };
    return { estado: "fuera", jornada: null, acciones: ["entrada"] };
  }
  if (j.comidaInicio && !j.comidaFin)
    return { estado: "comida", jornada: j, acciones: ["comida_fin"] };
  return {
    estado: "trabajando", jornada: j,
    acciones: j.comidaInicio ? ["salida"] : ["comida_inicio", "salida"],
  };
}
