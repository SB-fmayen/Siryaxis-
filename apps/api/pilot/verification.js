const myCase = "/api/v1/provider/me/verification";
const queuePath = "/api/v1/admin/verifications";
const get = (id) => document.getElementById(id);
const labels = {
  pendiente: "Pendiente",
  en_revision: "En revisión",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
  revocado: "Revocado",
  expirado: "Expirado",
  inicio_revision: "Revisión iniciada",
  evidencia_demo_conforme: "Ficha conforme",
  evidencia_demo_incompleta: "Ficha incompleta",
  evidencia_demo_inconsistente: "Ficha inconsistente",
  revision_posterior_inconsistente: "Inconsistencia en revisión posterior",
};
let next = null;
let requestId = crypto.randomUUID();
async function call(url, options = {}) {
  const res = await fetch(url, { cache: "no-store", ...options });
  if (!res.ok) {
    const message = (await res.json().catch(() => ({}))).message;
    if (res.status === 401) throw new Error("Ingresá con tu cuenta de prueba.");
    throw new Error(
      typeof message === "string" && message !== "Forbidden resource"
        ? message
        : "Tu sesión no tiene acceso a esta operación.",
    );
  }
  return res;
}
function run(action) {
  return async () => {
    try {
      get("message").textContent = "";
      await action();
    } catch (error) {
      get("message").textContent = error.message;
    }
  };
}
function describe(item) {
  return [
    labels[item.status],
    labels[item.reason],
    item.expiresAt &&
      "Vence el " + new Date(item.expiresAt).toLocaleString("es-GT"),
  ]
    .filter(Boolean)
    .join(" · ");
}
function button(parent, label, action) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.addEventListener("click", run(action));
  parent.append(el);
}
function reviewCard(item) {
  const card = document.createElement("section");
  const heading = document.createElement("h3");
  heading.textContent = "Expediente " + item.id;
  card.append(heading);
  const line = document.createElement("p");
  line.textContent = describe(item);
  card.append(line);
  const path = queuePath + "/" + item.id;
  async function decide(status, reason, expiresAt) {
    await call(path + "/decision", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Siryaxis-Request": "session",
      },
      body: JSON.stringify({ status, reason, expiresAt }),
    });
    await refresh();
    get("message").textContent = "Decisión registrada.";
  }
  if (item.status === "pendiente")
    button(card, "Tomar expediente", () =>
      decide("en_revision", "inicio_revision"),
    );
  if (item.status === "en_revision") {
    const evidence = document.createElement("pre");
    card.append(evidence);
    button(card, "Consultar ficha privada", async () => {
      evidence.textContent = "";
      evidence.textContent = await (await call(path + "/evidence")).text();
    });
    const label = document.createElement("label");
    label.textContent = "Vencimiento de la aprobación (hora local)";
    const date = document.createElement("input");
    date.type = "datetime-local";
    label.append(date);
    card.append(label);
    button(card, "Aprobar por ficha conforme", () => {
      if (!date.value || new Date(date.value) <= new Date())
        throw new Error("Seleccioná un vencimiento futuro.");
      return decide(
        "aprobado",
        "evidencia_demo_conforme",
        new Date(date.value).toISOString(),
      );
    });
    button(card, "Rechazar por ficha incompleta", () =>
      decide("rechazado", "evidencia_demo_incompleta"),
    );
    button(card, "Rechazar por ficha inconsistente", () =>
      decide("rechazado", "evidencia_demo_inconsistente"),
    );
  }
  if (item.status === "aprobado")
    button(card, "Revocar por inconsistencia posterior", () =>
      decide("revocado", "revision_posterior_inconsistente"),
    );
  return card;
}
async function page(cursor) {
  const response = await fetch(
    queuePath + (cursor ? "?after=" + encodeURIComponent(cursor) : ""),
    { cache: "no-store" },
  );
  if (response.status === 403) {
    get("review").hidden = true;
    get("queue").replaceChildren();
    return;
  }
  if (!response.ok) throw new Error("La bandeja no está disponible.");
  const result = await response.json();
  get("review").hidden = false;
  if (!cursor) get("queue").replaceChildren();
  for (const item of result.items) get("queue").append(reviewCard(item));
  if (!cursor && !result.items.length)
    get("queue").textContent = "No hay expedientes para revisar.";
  next = result.next;
  get("more").hidden = !next;
}
async function refresh() {
  get("submission").hidden = true;
  get("review").hidden = true;
  get("queue").replaceChildren();
  get("current").textContent = "";
  const { current } = await (await call(myCase)).json();
  get("current").textContent = current
    ? describe(current)
    : "Aún no has enviado una ficha.";
  get("submission").hidden = Boolean(
    current && !["rechazado", "revocado", "expirado"].includes(current.status),
  );
  await page(null);
}
get("submission").addEventListener("submit", (event) => {
  event.preventDefault();
  void run(async () => {
    const form = event.currentTarget;
    const data = new FormData();
    data.set("requestId", requestId);
    data.set("consentVersion", "verificacion-demo-v1");
    data.set("evidence", form.elements.evidence.files[0]);
    await call(myCase, {
      method: "POST",
      headers: { "X-Siryaxis-Request": "session" },
      body: data,
    });
    requestId = crypto.randomUUID();
    form.reset();
    await refresh();
    get("message").textContent = "Ficha enviada.";
  })();
});
get("refresh").addEventListener("click", run(refresh));
get("more").addEventListener(
  "click",
  run(() => page(next)),
);
void run(refresh)();
