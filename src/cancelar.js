import { updateDoc, serverTimestamp } from "firebase/firestore";

// Cancelado = deja de contar como venta (ver esVenta en pedidos.js)
export async function cancelarPedido(ref, pedido, empleado) {
  const aviso = pedido.pagado === false ? "" : "\nSi ya se cobró, devuelve el dinero.";
  if (!window.confirm(`¿Cancelar el pedido de ${pedido.nombre}? Ya no contará como venta.${aviso}`)) return;
  try {
    await updateDoc(ref, { estado: "cancelado", canceladoPor: empleado.nombre, canceladoEn: serverTimestamp() });
  } catch (e) {
    console.error(e);
    alert("No se pudo cancelar el pedido.");
  }
}
