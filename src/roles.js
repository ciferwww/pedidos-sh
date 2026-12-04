// Qué ve cada puesto. Para cambiar permisos de pantalla se edita solo aquí.
export const ROLES = {
  jefe:        { label: "Jefe",           titulo: "Panel de control total",    color: "#E2BC7E",
    tabs: ["pedidos","mesas","cocina","pos","historial","menu","imagenes","inventario","config","dash","nomina"] },
  cajero:      { label: "Cajero",         titulo: "Caja y cobros",             color: "#6FB1FF",
    tabs: ["pos","estado","mesas"] },
  cocinero:    { label: "Cocinero",       titulo: "Comandas",                  color: "#FF8A65", tabs: [] },
  jefe_cocina: { label: "Jefe de cocina", titulo: "Cocina, ventas e insumos",  color: "#FFB74D",
    tabs: ["cocina","pos","inventario"] },
  mesero:      { label: "Mesero",         titulo: "Mesas y comandas",          color: "#7BE3A0", tabs: ["mesas"] },
  contadora:   { label: "Contadora",      titulo: "Números y nómina",          color: "#C5A3FF",
    tabs: ["dash","historial","nomina"] },
  repartidor:  { label: "Repartidor",     titulo: "Asistencia",                color: "#B9B0A0", tabs: [] },
  limpieza:    { label: "Limpieza",       titulo: "Asistencia",                color: "#B9B0A0", tabs: [] },
};

export const TAB_LABELS = {
  pedidos: "Pedidos", mesas: "Mesas", cocina: "Cocina", pos: "Punto de Venta", estado: "Estado de pedidos",
  historial: "Historial", menu: "Menú", imagenes: "Imágenes", inventario: "Inventario", config: "Config",
  dash: "Dashboard Gerencial", nomina: "Nómina",
};

// Tolera mayúsculas, acentos y espacios en lo guardado en Firebase
export function normalizarRol(rol) {
  const r = String(rol || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, "_").replace("jefe_de_cocina", "jefe_cocina");
  const alias = { mesera: "mesero", cajera: "cajero", cocinera: "cocinero", contador: "contadora" };
  return alias[r] || r;
}

export const etiquetaRol = (rol) => ROLES[normalizarRol(rol)]?.label || rol || "—";
