import { test } from "node:test";
import assert from "node:assert/strict";
import { findProviders } from "../app/discovery.ts";
import { loadCatalog, loadSession } from "../app/local-catalog.ts";

test("muestra únicamente perfiles verificados y activos con cobertura", () => {
  assert.deepEqual(
    findProviders("Amatitlán", "Todos", "").map(({ id }) => id),
    ["volta", "agua", "roble"],
  );
  assert.deepEqual(
    findProviders("Villa Nueva", "Todos", "").map(({ id }) => id),
    ["volta", "roble", "clara"],
  );
});

test("filtra categoría y búsqueda sin distinguir acentos y mayúsculas", () => {
  assert.deepEqual(
    findProviders("Amatitlán", "Plomería", "PLOMERIA").map(({ id }) => id),
    ["agua"],
  );
  assert.deepEqual(findProviders("Amatitlán", "Limpieza", ""), []);
  assert.deepEqual(findProviders("Amatitlán", "Todos", "sin coincidencia"), []);
});

test("consulta el catálogo y el rol desde las rutas locales; falla sin datos o permiso verificado", async (t) => {
  const departments = [{ code: "01", name: "Guatemala" }];
  const municipalities = [
    { code: "0135", name: "Amatitlán", departmentCode: "01" },
  ];
  const categories = [
    {
      id: "demo",
      slug: "plomeria",
      name: "Plomería",
      risk: "medio",
      active: true,
      services: [],
    },
  ];
  const responses = new Map([
    ["/local-data/departments", () => Response.json(departments)],
    ["/local-data/municipalities", () => Response.json(municipalities)],
    ["/local-data/categories", () => Response.json(categories)],
    ["/local-data/me", () => Response.json({ role: "cliente" })],
    ["/local-data/permission", () => new Response(null, { status: 403 })],
  ]);
  t.mock.method(globalThis, "fetch", async (path) => responses.get(path)());
  assert.deepEqual(await loadCatalog(), {
    departments,
    municipalities,
    categories,
  });
  assert.equal(await loadSession(), "client");
  responses.set(
    "/local-data/permission",
    () => new Response(null, { status: 204 }),
  );
  assert.equal(await loadSession(), "operator");
  responses.set("/local-data/me", () => new Response(null, { status: 401 }));
  assert.equal(await loadSession(), "guest");
  responses.set(
    "/local-data/categories",
    () => new Response(null, { status: 503 }),
  );
  await assert.rejects(loadCatalog());
});
