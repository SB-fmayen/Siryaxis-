const get = (id) => document.getElementById(id);
const path = "/api/v1/requests";
const clock = new Intl.DateTimeFormat("es-GT", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Guatemala",
});
let busy = false;
let pending;
window.addEventListener("pagehide", () => {
  get("mine").replaceChildren();
  get("offers").replaceChildren();
  get("create").reset();
  pending = null;
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) void run();
});
async function call(url, method = "GET", body) {
  const headers = { "X-Siryaxis-Request": "session" };
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const res = await fetch(url, {
    method,
    headers,
    body,
    cache: "no-store",
    redirect: "error",
  });
  if (!res.ok)
    throw new Error(
      {
        401: "Ingresá al piloto para continuar.",
        403: "Verificá el teléfono +502 de prueba y volvé a ingresar antes de publicar.",
        409: "La solicitud cambió o ya tiene tres fotos. Actualizá la lista.",
        400: "Revisá el horario futuro, los datos de prueba sin contacto en la descripción y el formato de la imagen.",
        413: "La imagen supera 2 MiB.",
      }[res.status] ??
        "No se pudo completar la operación. Actualizá antes de reintentar.",
    );
  return res.status === 204 ? null : res.json();
}
function node(tag, value) {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
}
function button(label, action) {
  const el = node("button", label);
  el.type = "button";
  el.onclick = () => run(action);
  return el;
}
function render(box, rows, own) {
  box.replaceChildren();
  if (!rows.length)
    box.append(
      node(
        "p",
        own
          ? "Todavía no creaste solicitudes."
          : "No hay oportunidades disponibles para tu perfil.",
      ),
    );
  for (const row of rows) {
    const card = document.createElement("section");
    card.append(
      node("h3", row.service + " · " + row.municipality),
      node("p", clock.format(new Date(row.scheduledAt)) + " · Guatemala"),
      node("p", row.description),
    );
    if (own) {
      const base = path + "/" + row.id;
      const draft = row.status === "borrador";
      card.append(
        node("strong", row.status),
        node("p", "Dirección privada: " + row.address),
      );
      for (const id of row.photos) {
        const img = document.createElement("img");
        img.src = base + "/photos/" + id;
        img.alt = "Foto privada de prueba";
        img.width = 150;
        card.append(img);
        if (draft)
          card.append(button("Quitar foto", () => call(img.src, "DELETE")));
      }
      if (draft) {
        if (row.photos.length < 3) {
          const label = node(
            "label",
            "Agregar foto privada · Hasta 3 de 2 MiB cada una",
          );
          const file = document.createElement("input");
          file.type = "file";
          file.accept = "image/png,image/jpeg,image/webp";
          file.onchange = () => {
            const image = file.files[0];
            if (!image) return;
            const data = new FormData();
            data.set("image", image);
            void run(() => call(base + "/photos", "POST", data));
          };
          label.append(file);
          card.append(label);
        }
        card.append(
          button("Publicar solicitud", () => call(base + "/publish", "PUT")),
        );
      }
      if (row.status !== "cancelada")
        card.append(
          button("Cancelar solicitud", () => call(base + "/cancel", "PUT")),
        );
    }
    box.append(card);
  }
}
async function run(action) {
  if (busy) return;
  busy = true;
  get("message").textContent = "Actualizando…";
  document
    .querySelectorAll("button,select,input,textarea")
    .forEach((el) => (el.disabled = true));
  try {
    if (action) await action();
    const [mine, offers] = await Promise.all([
      call(path),
      call(path + "/opportunities"),
    ]);
    render(get("mine"), mine, true);
    render(get("offers"), offers, false);
    get("message").textContent = "Datos actualizados.";
  } catch (error) {
    get("mine").replaceChildren();
    get("offers").replaceChildren();
    get("message").textContent =
      error instanceof TypeError
        ? "Revisá la conexión local y actualizá."
        : error.message;
  } finally {
    busy = false;
    document
      .querySelectorAll("button,select,input,textarea")
      .forEach((el) => (el.disabled = false));
  }
}
async function catalog() {
  const [categories, places, departments] = await Promise.all(
    ["categories", "municipalities", "departments"].map((key) =>
      call("/api/v1/" + key),
    ),
  );
  const services = get("service"),
    municipalities = get("place");
  services.replaceChildren();
  municipalities.replaceChildren();
  for (const c of categories.filter((c) => c.active))
    for (const s of c.services.filter((s) => s.active))
      services.add(new Option(c.name + " · " + s.name, s.id));
  for (const m of places)
    municipalities.add(
      new Option(
        m.name +
          " · " +
          departments.find((d) => d.code === m.departmentCode).name,
        m.code,
      ),
    );
  const params = new URLSearchParams(location.search);
  const code = params.get("municipality") ?? "0135";
  if ([...municipalities.options].some((o) => o.value === code))
    municipalities.value = code;
  const current = categories.find(
    (c) => c.active && c.slug === params.get("category"),
  );
  const first = current?.services.find((s) => s.active);
  if (first) services.value = first.id;
}
get("create").onsubmit = (event) => {
  event.preventDefault();
  const fields = {
    serviceId: get("service").value,
    municipalityCode: get("place").value,
    description: get("description").value,
    address: get("address").value,
    scheduledAt: new Date(get("time").value + ":00-06:00").toISOString(),
  };
  const signature = JSON.stringify(fields);
  if (pending?.signature !== signature)
    pending = { signature, requestId: crypto.randomUUID() };
  void run(async () => {
    await call(path, "POST", { ...fields, requestId: pending.requestId });
    pending = null;
    get("create").reset();
  });
};
get("refresh").onclick = () =>
  run(get("service").options.length ? null : catalog);
void run(catalog);
