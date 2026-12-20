import { test } from "node:test";
import assert from "node:assert/strict";
import { findProviders } from "../app/discovery.ts";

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
