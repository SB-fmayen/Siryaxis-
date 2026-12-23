const endpoint = "/api/v1/provider/me";
const profile = document.querySelector("#profile");
const status = document.querySelector("#status");
const portfolio = document.querySelector("#portfolio");
const csrf = { "X-Siryaxis-Request": "session" };
let municipalities = [],
  services = [],
  saving = false;

async function json(path, options) {
  const response = await fetch(path, { cache: "no-store", ...options });
  return response;
}

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

function select(items, value) {
  const input = node("select");
  input.required = true;
  for (const [id, label] of items) {
    const option = node("option", label);
    option.value = id;
    input.append(option);
  }
  if (value !== undefined && !items.some(([id]) => id === value)) {
    const missing = node("option", "Servicio no disponible · seleccioná otro");
    missing.value = value;
    missing.disabled = true;
    input.append(missing);
  }
  if (value !== undefined) input.value = value;
  return input;
}

function input(value, type = "text") {
  const field = node("input");
  field.type = type;
  field.value = value;
  field.required = true;
  if (type === "number") {
    field.min = "0";
    field.max = "100000";
    field.step = "0.01";
  }
  return field;
}

function field(label, control, name) {
  const element = node("label", label);
  control.name = name;
  element.append(control);
  return element;
}

function row(container, fields) {
  const element = node("div");
  element.className = "entry";
  element.append(...fields);
  const remove = node("button", "Quitar");
  remove.type = "button";
  remove.addEventListener("click", () => element.remove());
  element.append(remove);
  document.querySelector(container).append(element);
}

const money = (value) => (value / 100).toFixed(2);
const clock = (value) =>
  String(Math.floor(value / 60)).padStart(2, "0") +
  ":" +
  String(value % 60).padStart(2, "0");
function centavos(value) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) throw new Error("Tarifa inválida");
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
function minutes(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(value))
    throw new Error("Horario inválido");
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function addOffer(offer = {}) {
  row("#offers", [
    field("Servicio", select(services, offer.serviceId), "serviceId"),
    field(
      "Desde Q",
      input(money(offer.priceFromCentavos ?? 10000), "number"),
      "price",
    ),
    field(
      "Unidad",
      select(
        [
          ["hora", "Por hora"],
          ["servicio", "Por servicio"],
        ],
        offer.pricingUnit,
      ),
      "unit",
    ),
    field(
      "Modalidad",
      select(
        [
          ["presencial", "Presencial"],
          ["remoto", "Remoto"],
          ["ambos", "Ambas"],
        ],
        offer.modality,
      ),
      "modality",
    ),
  ]);
}
function addCoverage(place = {}) {
  row("#coverage", [
    field(
      "Municipio",
      select(
        municipalities,
        place.municipalityCode ?? profile.elements.base.value,
      ),
      "municipality",
    ),
    field(
      "Traslado Q",
      input(money(place.travelFeeCentavos ?? 0), "number"),
      "travel",
    ),
  ]);
}
function addHour(hour = {}) {
  row("#hours", [
    field(
      "Día",
      select(
        [
          "Lunes",
          "Martes",
          "Miércoles",
          "Jueves",
          "Viernes",
          "Sábado",
          "Domingo",
        ].map((day, i) => [String(i + 1), day]),
        String(hour.weekday ?? 1),
      ),
      "weekday",
    ),
    field("Desde HH:mm", input(clock(hour.startMinute ?? 480)), "start"),
    field("Hasta HH:mm", input(clock(hour.endMinute ?? 1020)), "end"),
  ]);
}

function showPhotos(photos) {
  const container = document.querySelector("#photos");
  container.replaceChildren();
  for (const photo of photos) {
    const figure = node("figure"),
      image = node("img");
    image.alt = "Imagen del portafolio privado";
    if (photo.url.startsWith(endpoint + "/photos/")) image.src = photo.url;
    const remove = node("button", "Retirar imagen");
    remove.addEventListener("click", async () => {
      try {
        const res = await json(
          endpoint + "/photos/" + encodeURIComponent(photo.id),
          { method: "DELETE", headers: csrf },
        );
        if (!res.ok) throw new Error();
        await refreshPhotos();
        status.textContent = "Imagen retirada.";
      } catch {
        status.textContent = "No se pudo retirar la imagen.";
      }
    });
    figure.append(image, remove);
    container.append(figure);
  }
}

async function refreshPhotos() {
  const result = await json(endpoint);
  if (!result.ok) throw new Error();
  showPhotos((await result.json()).photos);
}

function fill(saved) {
  profile.elements.displayName.value = saved?.displayName ?? "";
  profile.elements.bio.value = saved?.bio ?? "";
  profile.elements.base.value = saved?.baseMunicipalityCode ?? "0135";
  for (const selector of ["#offers", "#coverage", "#hours"])
    document.querySelector(selector).replaceChildren();
  (saved?.offers ?? [{}]).forEach(addOffer);
  (saved?.coverage ?? [{}]).forEach(addCoverage);
  (saved?.hours ?? [{}]).forEach(addHour);
  portfolio.hidden = !saved;
  if (saved) showPhotos(saved.photos);
}

async function load() {
  document.querySelector("#retry").hidden = true;
  try {
    const me = await json("/api/v1/auth/me");
    if (me.status === 401 || me.status === 403) {
      document.querySelector("#login").hidden = false;
      status.textContent = "Ingresá con tu cuenta de prueba.";
      return;
    }
    if (!me.ok) throw new Error();
    const [dept, places, catalog, existing] = await Promise.all([
      json("/api/v1/departments"),
      json("/api/v1/municipalities"),
      json("/api/v1/categories"),
      json(endpoint),
    ]);
    if (
      !dept.ok ||
      !places.ok ||
      !catalog.ok ||
      (!existing.ok && existing.status !== 404)
    )
      throw new Error();
    const departments = new Map(
      (await dept.json()).map((item) => [item.code, item.name]),
    );
    municipalities = (await places.json()).map((item) => [
      item.code,
      departments.get(item.departmentCode) + " · " + item.name,
    ]);
    services = (await catalog.json()).flatMap((category) =>
      category.services.map((service) => [
        service.id,
        category.name + " · " + service.name,
      ]),
    );
    const base = profile.elements.base;
    base.replaceChildren(...select(municipalities).childNodes);
    fill(existing.ok ? await existing.json() : null);
    profile.hidden = false;
    status.textContent = existing.ok
      ? "Perfil guardado como borrador."
      : "Completá los datos para crear tu perfil.";
  } catch {
    status.textContent = "No se pudo cargar el perfil local.";
    document.querySelector("#retry").hidden = false;
  }
}

const values = (selector, mapper) =>
  [...document.querySelectorAll(selector + " .entry")].map((entry) =>
    mapper((name) => entry.querySelector('[name="' + name + '"]').value),
  );
profile.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (saving) return;
  saving = true;
  try {
    const body = {
      displayName: profile.elements.displayName.value,
      bio: profile.elements.bio.value,
      baseMunicipalityCode: profile.elements.base.value,
      offers: values("#offers", (get) => ({
        serviceId: get("serviceId"),
        priceFromCentavos: centavos(get("price")),
        pricingUnit: get("unit"),
        modality: get("modality"),
      })),
      coverage: values("#coverage", (get) => ({
        municipalityCode: get("municipality"),
        travelFeeCentavos: centavos(get("travel")),
      })),
      hours: values("#hours", (get) => ({
        weekday: Number(get("weekday")),
        startMinute: minutes(get("start")),
        endMinute: minutes(get("end")),
      })),
    };
    const response = await json(endpoint, {
      method: "PUT",
      headers: { ...csrf, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error();
    fill(await response.json());
    status.textContent = "Perfil guardado como borrador.";
  } catch {
    status.textContent =
      "No se guardó el perfil. Revisá tarifas, servicios, municipios y horarios.";
  } finally {
    saving = false;
  }
});
document.querySelector("#upload").addEventListener("submit", async (event) => {
  event.preventDefault();
  const upload = event.currentTarget;
  const file = upload.elements.image.files[0];
  if (!file || file.size > 2 * 1024 * 1024) {
    status.textContent = "Seleccioná una imagen de hasta 2 MiB.";
    return;
  }
  const form = new FormData();
  form.append("image", file, "portfolio");
  const button = upload.querySelector("button");
  button.disabled = true;
  try {
    const response = await json(endpoint + "/photos", {
      method: "POST",
      headers: csrf,
      body: form,
    });
    if (!response.ok) throw new Error();
    upload.reset();
    await refreshPhotos();
    status.textContent = "Imagen guardada en el portafolio privado.";
  } catch {
    status.textContent =
      "No se pudo guardar la imagen. Revisá el formato, tamaño y límite del portafolio.";
  } finally {
    button.disabled = false;
  }
});
document.querySelector("#retry").addEventListener("click", load);
document
  .querySelector("#add-offer")
  .addEventListener("click", () => addOffer());
document
  .querySelector("#add-coverage")
  .addEventListener("click", () => addCoverage());
document.querySelector("#add-hour").addEventListener("click", () => addHour());
document
  .querySelector("#refresh-photos")
  .addEventListener("click", () =>
    refreshPhotos().catch(
      () => (status.textContent = "No se pudo actualizar el portafolio."),
    ),
  );
load();
