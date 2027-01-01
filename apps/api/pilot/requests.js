const get = (id) => document.getElementById(id);
const path = "/api/v1/requests";
const clock = new Intl.DateTimeFormat("es-GT", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Guatemala",
});
const quotes = "/api/v1/quotes";
const amounts = [
  ["labor", "Mano de obra"],
  ["materials", "Materiales"],
  ["travel", "Traslado"],
  ["taxes", "Impuestos"],
];
const money = (cents) =>
  "Q" + Math.floor(cents / 100) + "." + String(cents % 100).padStart(2, "0");
function cents(raw, max = 10000000) {
  const match = /^(0|[1-9][0-9]{0,5})(?:[.,]([0-9]{1,2}))?$/.exec(raw.trim());
  if (!match) throw new Error("Usá quetzales con hasta dos decimales.");
  const value =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (value > max) throw new Error("El máximo es " + money(max) + ".");
  return value;
}
function quoteCard(q, provider) {
  const card = document.createElement("section");
  const available = q.comparable && Date.parse(q.expiresAt) > Date.now();
  const state =
    q.status === "vigente" && !available
      ? "vencida"
      : q.status.replace("_", " ");
  card.append(
    node("h3", provider ? q.service + " · " + q.municipality : q.provider),
    node("strong", money(q.total) + " GTQ · " + state),
    node("p", "Vence: " + clock.format(new Date(q.expiresAt)) + " · Guatemala"),
    node(
      "p",
      amounts
        .map(([field, title]) => title + ": " + money(q[field]))
        .join(" · "),
    ),
    node("p", q.conditions),
  );
  if (provider) {
    card.append(
      node(
        "p",
        "Servicio: " + clock.format(new Date(q.scheduledAt)) + " · Guatemala",
      ),
    );
    if (!["retirada", "aceptada", "cerrada"].includes(q.status))
      card.append(
        button("Retirar cotización", () =>
          call(quotes + "/" + q.id + "/withdraw", "PUT"),
        ),
      );
  } else if (available) {
    card.append(
      button("Aceptar por " + money(q.total), async () => {
        if (
          window.confirm(
            "¿Contratar a " +
              q.provider +
              " por " +
              money(q.total) +
              " simulados? Las demás ofertas se cerrarán.",
          )
        )
          await call(quotes + "/" + q.id + "/accept", "POST");
      }),
    );
  }
  return card;
}
function quoteEditor(row) {
  const details = document.createElement("details");
  details.append(node("summary", "Cotizar en GTQ"));
  const form = document.createElement("form");
  const output = node("p", "Total estimado: Q0.00");
  output.setAttribute("role", "status");
  const fields = {};
  function field(key, label, type, initial) {
    const wrap = node("label", label);
    const el = document.createElement(
      type === "textarea" ? "textarea" : "input",
    );
    if (type !== "textarea") el.type = type;
    el.required = true;
    el.value = initial;
    el.autocomplete = "off";
    fields[key] = el;
    wrap.append(el);
    form.append(wrap);
  }
  for (const [key, label] of amounts) {
    field(key, label + " (Q)", "text", key === "labor" ? "" : "0.00");
    fields[key].inputMode = "decimal";
    fields[key].maxLength = 9;
  }
  function prices() {
    return Object.fromEntries(
      amounts.map(([k]) => [k, cents(fields[k].value)]),
    );
  }
  const last = new Date(Date.parse(row.scheduledAt) - 6 * 3600000)
    .toISOString()
    .slice(0, 16);
  field("expiry", "Vigencia hasta · hora de Guatemala", "datetime-local", last);
  fields.expiry.max = last;
  field(
    "conditions",
    "Condiciones de prueba sin contacto ni dirección",
    "textarea",
    "",
  );
  fields.conditions.maxLength = 400;
  fields.conditions.minLength = 5;
  form.oninput = () => {
    try {
      output.textContent =
        "Total estimado: " +
        money(Object.values(prices()).reduce((a, b) => a + b, 0)) +
        " GTQ";
    } catch {
      output.textContent = "Completá los importes en quetzales.";
    }
  };
  const submit = node("button", "Enviar cotización de prueba");
  submit.type = "submit";
  const warning = node("p", "");
  warning.setAttribute("role", "alert");
  form.append(output, warning, submit);
  const operationId = crypto.randomUUID();
  form.onsubmit = (event) => {
    event.preventDefault();
    warning.textContent = "";
    void run(async () => {
      const values = prices();
      if (!values.labor) throw new Error("Ingresá el monto de mano de obra.");
      await call(quotes + "/request/" + row.id, "PUT", {
        ...values,
        currency: "GTQ",
        operationId,
        conditions: fields.conditions.value.trim(),
        expiresAt: new Date(fields.expiry.value + ":00-06:00").toISOString(),
      });
    }, warning);
  };
  details.append(form);
  return details;
}
let busy = false;
let pending;
window.addEventListener("pagehide", () => {
  get("mine").replaceChildren();
  get("offers").replaceChildren();
  get("submitted").replaceChildren();
  get("agenda").replaceChildren();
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
  if (
    !res.ok &&
    (url.startsWith("/api/v1/bookings") || url.endsWith("/accept"))
  ) {
    const error = await res.json().catch(() => ({}));
    throw new Error(
      typeof error.message === "string"
        ? error.message
        : "Actualizá la agenda y revisá la sesión.",
    );
  }
  if (!res.ok)
    throw new Error(
      {
        401: "Ingresá al piloto para continuar.",
        403: url.startsWith(quotes)
          ? "Necesitás una cuenta de proveedor elegible."
          : "Verificá el teléfono +502 de prueba y volvé a ingresar antes de publicar.",
        409: url.startsWith(quotes)
          ? "Revisá la vigencia y la cobertura. Solo se admite una oferta por proveedor y solicitud."
          : "La solicitud cambió o ya tiene tres fotos. Actualizá la lista.",
        400: url.startsWith(quotes)
          ? "Revisá los montos y las condiciones sin datos privados."
          : "Revisá el horario futuro, los datos de prueba sin contacto en la descripción y el formato de la imagen.",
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
function render(box, rows, own, sent) {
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
      if (["publicada", "borrador"].includes(row.status))
        card.append(
          button("Cancelar solicitud", () => call(base + "/cancel", "PUT")),
        );
    }
    if (own && ["publicada", "asignada"].includes(row.status)) {
      const comparison = document.createElement("div");
      const compare = node("button", "Comparar cotizaciones");
      compare.type = "button";
      compare.onclick = async () => {
        compare.disabled = true;
        comparison.replaceChildren(node("p", "Consultando vigencia…"));
        try {
          const list = await call(quotes + "/request/" + row.id);
          comparison.replaceChildren(
            node(
              "p",
              list.length
                ? "Vigentes primero, de menor a mayor total."
                : "Todavía no recibiste cotizaciones.",
            ),
          );
          for (const item of list) comparison.append(quoteCard(item, false));
        } catch {
          comparison.replaceChildren(
            node("p", "No se pudo consultar. Volvé a ingresar o actualizá."),
          );
        } finally {
          compare.disabled = false;
        }
      };
      card.append(compare, comparison);
    } else if (!own) {
      const existing = sent.find((q) => q.requestId === row.id);
      card.append(
        existing
          ? node("p", "Cotización enviada · " + money(existing.total))
          : quoteEditor(row),
      );
    }
    box.append(card);
  }
}
function bookingCard(row) {
  const card = document.createElement("section");
  card.append(
    node("h3", row.service + " · " + row.provider),
    node("p", clock.format(new Date(row.scheduledAt)) + " · Guatemala"),
    node("strong", money(row.total) + " · " + row.status.replaceAll("_", " ")),
  );
  const panel = document.createElement("div");
  const detail = node("button", "Ver visita");
  const url = "/api/v1/bookings/" + row.id;
  detail.onclick = async () => {
    panel.replaceChildren();
    detail.disabled = true;
    try {
      const b = await call(url);
      const visit = ["programada", "en_curso"].includes(b.status);
      const client = b.role === "cliente";
      panel.append(
        node(
          "p",
          "Cotización original: " +
            money(b.originalTotal) +
            " · " +
            b.conditions,
        ),
      );
      if (b.address)
        panel.append(node("p", "Dirección de la visita: " + b.address));
      if (b.pending !== null)
        panel.append(
          node(
            "p",
            "Precio propuesto: " +
              money(b.pending) +
              " · Pendiente de aprobación",
          ),
        );
      function change(label, action, values = () => ({})) {
        panel.append(
          button(label, async () => {
            const extra = values();
            if (!extra) return;
            const result = await call(url + "/transitions", "POST", {
              action,
              version: b.version,
              ...extra,
            });
            if (result.pin)
              window.alert(
                "PIN de llegada: " +
                  result.pin +
                  ". Mostralo al proveedor al llegar.",
              );
          }),
        );
      }
      if (b.status === "programada") {
        if (client) change("Generar PIN de llegada", "pin");
        else
          change("Confirmar llegada con PIN", "llegar", () => {
            const pin = window.prompt(
              "PIN de seis dígitos que muestra el cliente",
            );
            return pin ? { pin } : null;
          });
      }
      if (visit && !client && b.pending === null)
        change("Proponer nuevo precio", "proponer", () => {
          const raw = window.prompt("Nuevo total simulado en quetzales");
          if (!raw) return null;
          const reason = window.prompt(
            "Motivo: materiales, alcance o traslado",
            "alcance",
          );
          return reason ? { total: cents(raw, 40000000), reason } : null;
        });
      if (visit && client && b.pending !== null) {
        change("Aprobar " + money(b.pending), "aprobar", () => ({
          total: b.pending,
        }));
        change("Rechazar precio propuesto", "rechazar");
      }
      if (!client && b.status === "en_curso" && b.pending === null)
        change("Marcar trabajo terminado", "terminar");
      if (client && b.status === "por_confirmar")
        change("Confirmar finalización", "confirmar");
      if (visit)
        change("Cancelar visita", "cancelar", () =>
          window.confirm("¿Cancelar esta visita?") ? {} : null,
        );
      if (visit || b.status === "por_confirmar")
        change("Abrir disputa", "disputar", () =>
          window.confirm("¿Pasar esta visita a disputa?") ? {} : null,
        );
      const history = document.createElement("details");
      history.append(node("summary", "Historial de la visita"));
      for (const event of b.history)
        history.append(
          node(
            "p",
            clock.format(new Date(event.at)) +
              " · " +
              event.actor +
              " · " +
              event.action.replaceAll("_", " ") +
              " · " +
              event.reason +
              " · " +
              money(event.total),
          ),
        );
      const chat = document.createElement("a");
      chat.href = "./communication.html?visita=" + encodeURIComponent(row.id);
      chat.textContent = "Abrir chat de la visita";
      panel.append(history, chat);
    } catch (error) {
      panel.replaceChildren(node("p", error.message));
    } finally {
      detail.disabled = false;
    }
  };
  card.append(detail, panel);
  return card;
}
async function run(action, warning) {
  if (busy) return;
  busy = true;
  get("message").textContent = "Actualizando…";
  document
    .querySelectorAll("button,select,input,textarea")
    .forEach((el) => (el.disabled = true));
  try {
    if (action) await action();
    warning = null;
    const [sent, mine, offers, agenda] = await Promise.all([
      call(quotes),
      call(path),
      call(path + "/opportunities"),
      call("/api/v1/bookings"),
    ]);
    get("agenda").replaceChildren(...agenda.map(bookingCard));
    if (!agenda.length)
      get("agenda").append(node("p", "Todavía no tenés visitas contratadas."));
    render(get("mine"), mine, true);
    render(get("offers"), offers, false, sent);
    get("submitted").replaceChildren(...sent.map((q) => quoteCard(q, true)));
    if (!sent.length)
      get("submitted").append(node("p", "Todavía no enviaste cotizaciones."));
    get("message").textContent = "Datos actualizados.";
  } catch (error) {
    if (warning && !(error instanceof TypeError)) {
      warning.textContent = error.message;
      get("message").textContent = "Revisá la cotización antes de reintentar.";
      return;
    }
    get("mine").replaceChildren();
    get("offers").replaceChildren();
    get("submitted").replaceChildren();
    get("agenda").replaceChildren();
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
