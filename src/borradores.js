// Tickets sin enviar: sobreviven al cambiar de pestaña, se borran al salir.
export const borradores = new Map();
export const limpiarBorradores = () => borradores.clear();
