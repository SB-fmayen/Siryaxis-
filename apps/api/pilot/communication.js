const el = (id) => document.getElementById(id);
const booking = new URLSearchParams(location.search).get("visita");
const base = booking ? "/api/v1/bookings/" + encodeURIComponent(booking) : null;
const clock = new Intl.DateTimeFormat("es-GT", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Guatemala",
});
let before = null,
  pending = null,
  busy = false,
  blocked = false;
function line(text) {
  const p = document.createElement("p");
  p.textContent = text;
  return p;
}
async function request(url, body) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    redirect: "error",
    headers: {
      "X-Siryaxis-Request": "session",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw Object.assign(
      new Error(
        res.status === 401
          ? "Ingresá al piloto para consultar."
          : res.status === 404
            ? "Visita no disponible."
            : typeof err.message === "string"
              ? err.message
              : "Actualizá y volvé a intentar.",
      ),
      { status: res.status },
    );
  }
  return res.json();
}
async function refresh(older = false) {
  const suffix = older && before ? "?before=" + encodeURIComponent(before) : "";
  const data = await request(
    (base ? base + "/conversation" : "/api/v1/notifications") + suffix,
  );
  before = data.before;
  el("older").hidden = !before;
  if (base) {
    blocked = data.blocked;
    el("chat").hidden = false;
    const lines = data.messages.map((m) =>
      line(
        (m.mine ? "Vos" : "Otra parte") +
          " · " +
          clock.format(new Date(m.at)) +
          " · " +
          m.text,
      ),
    );
    if (older) el("messages").prepend(...lines);
    else
      el("messages").replaceChildren(
        ...(lines.length ? lines : [line("Todavía no hay mensajes.")]),
      );
    el("compose").hidden = blocked;
    el("block").hidden = blocked;
    el("restriction").textContent = blocked
      ? "Mensajes bloqueados entre ambas cuentas. Podés consultar el historial y reportar a soporte."
      : "";
    el("receipts").replaceChildren(
      ...data.reports.map((r) =>
        line("Reporte recibido · " + r.reason + " · " + r.id),
      ),
    );
  } else {
    if (!older) el("inbox").replaceChildren();
    for (const n of data.notices) {
      const link = document.createElement("a");
      link.href =
        "./communication.html?visita=" + encodeURIComponent(n.bookingId);
      link.textContent =
        "Mensaje de una visita · " + clock.format(new Date(n.at));
      const p = line("");
      p.append(link);
      el("inbox").append(p);
    }
    if (!data.notices.length && !older)
      el("inbox").append(line("Todavía no tenés avisos."));
  }
}
async function run(action) {
  if (busy) return;
  busy = true;
  el("body").readOnly = true;
  document.querySelectorAll("button").forEach((b) => (b.disabled = true));
  try {
    el("status").textContent = "";
    await action();
  } catch (error) {
    el("status").textContent =
      error instanceof TypeError
        ? "Revisá la conexión. Podés reintentar el envío."
        : error.message;
    if ([401, 403, 404].includes(error.status)) clear();
  } finally {
    busy = false;
    el("body").readOnly = false;
    document.querySelectorAll("button").forEach((b) => (b.disabled = false));
  }
}
function clear() {
  el("messages").replaceChildren();
  el("receipts").replaceChildren();
  el("inbox").replaceChildren();
  el("chat").hidden = true;
  el("older").hidden = true;
  el("body").value = "";
  pending = null;
  before = null;
}
el("title").textContent = booking ? "Chat de la visita" : "Mis avisos";
el("refresh").onclick = () => run(() => refresh());
el("older").onclick = () => run(() => refresh(true));
el("compose").onsubmit = (event) => {
  event.preventDefault();
  void run(async () => {
    const text = el("body").value.trim();
    if (!text || blocked) return;
    if (pending?.text !== text)
      pending = { text, operationId: crypto.randomUUID() };
    await request(base + "/messages", pending);
    pending = null;
    el("body").value = "";
    await refresh();
  });
};
el("block").onclick = () =>
  run(async () => {
    if (
      window.confirm(
        "¿Bloquear los mensajes con esta cuenta en todas sus visitas? El historial y los reportes seguirán disponibles.",
      )
    ) {
      await request(base + "/block", {});
      el("body").value = "";
      pending = null;
      await refresh();
    }
  });
el("report").onsubmit = (event) => {
  event.preventDefault();
  void run(async () => {
    await request(base + "/reports", { reason: el("reason").value });
    await refresh();
  });
};
window.addEventListener("pagehide", clear);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) void run(() => refresh());
});
void run(() => refresh());
