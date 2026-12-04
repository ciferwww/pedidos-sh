// Formas de pago en línea del menú. Se editan AQUÍ y se vuelve a publicar.
// Van en el código (y no en el panel) a propósito: la base de datos todavía es
// abierta y alguien podría cambiar la CLABE para quedarse con los pagos.
export const PAGOS_EN_LINEA = {
  // true solo si tienes funcionando /api/create-preference de Mercado Pago
  mercadoPago: false,

  // Link de cobro de cualquier proveedor (Clip, Stripe, PayPal, tu banco…).
  // Vacío = no se ofrece.
  linkDePago: "",

  // Datos para transferencia. Sin CLABE, el cliente los pide por WhatsApp.
  transferencia: { banco: "", titular: "", clabe: "" },
};

export const hayCLABE = () => !!PAGOS_EN_LINEA.transferencia.clabe.trim();
export const hayLink = () => /^https:\/\//.test(PAGOS_EN_LINEA.linkDePago.trim());

export const NOMBRE_PAGO = {
  efectivo: "Efectivo", transferencia: "Transferencia", terminal: "Terminal bancaria",
  link: "Tarjeta por link de pago", tarjeta: "Tarjeta",
};
