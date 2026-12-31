const path = "/api/v1/provider/me/membership";
const get = (id) => document.getElementById(id);
const date = new Intl.DateTimeFormat("es-GT", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "America/Guatemala",
});
let version, timer;
async function update(action) {
  clearTimeout(timer);
  get("month").hidden = get("cancel").hidden = get("refund").hidden = true;
  get("receipt").textContent = get("reconciliation").textContent = "";
  get("refresh").disabled = true;
  get("message").textContent = "Consultando…";
  try {
    const response = await fetch(
      path + (action ? "/simulation" : ""),
      action
        ? {
            method: "PUT",
            headers: {
              "X-Siryaxis-Request": "session",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              version,
              requestId: crypto.randomUUID(),
              action,
            }),
          }
        : { cache: "no-store" },
    );
    if (!response.ok)
      throw new Error(
        response.status === 404
          ? "Guardá tu perfil de proveedor antes de continuar."
          : response.status === 401
            ? "Ingresá de nuevo."
            : "Actualizá para comprobar el estado antes de reintentar.",
      );
    const data = await response.json();
    version = data.version;
    const { lastReceipt, discrepancies, refundable } = data.payments;
    get("refund").hidden = !refundable;
    if (lastReceipt) {
      get("receipt").textContent =
        "Último comprobante de prueba · " +
        lastReceipt.receiptId +
        " · " +
        (lastReceipt.refundOf ? "Devolución" : "Pago") +
        " de Q50.";
    }
    if (lastReceipt || discrepancies)
      get("reconciliation").textContent = discrepancies
        ? "Diferencias en la conciliación: " + discrepancies
        : "Cobros y devoluciones conciliados.";
    get("state").textContent = "Membresía " + data.status;
    get("message").textContent = data.notice;
    get("dates").textContent = data.endsAt
      ? "Guatemala · " +
        date.format(new Date(data.startsAt)) +
        " — " +
        date.format(new Date(data.endsAt))
      : "Aún no hay un período pagado.";
    get("rights").textContent = data.eligible
      ? "Cumplís los requisitos para recibir nuevas solicitudes."
      : "Para recibir solicitudes necesitás cuenta activa, verificación vigente, membresía y cobertura con servicios habilitados.";
    get("month").hidden = false;
    get("month").textContent =
      data.status === "activa" || data.status === "cancelada"
        ? "Simular renovación por Q50"
        : "Simular un mes por Q50";
    get("cancel").hidden = data.status !== "activa";
    if (data.endsAt && Date.parse(data.endsAt) > Date.now())
      timer = setTimeout(
        () => update(),
        Math.min(3600000, Date.parse(data.endsAt) - Date.now() + 500),
      );
  } catch (error) {
    get("message").textContent = error.message;
    get("state").textContent = "Membresía sin confirmar";
    get("rights").textContent = get("dates").textContent = "";
  } finally {
    get("refresh").disabled = false;
  }
}
get("month").onclick = () => update("mes");
get("cancel").onclick = () => update("cancelar");
get("refund").onclick = () => update("reembolsar");
get("refresh").onclick = () => update();
void update();
