import { describe, it, beforeAll, afterAll, expect } from "@jest/globals";
import { NestFactory } from "@nestjs/core";
import request from "supertest";
import { readFile } from "node:fs/promises";
import { AppModule } from "../dist/app.module.js";
import { configureOpenApi, createOpenApiDocument } from "../dist/openapi.js";
import { databaseOptions } from "../dist/database/database.config.js";
import { pilotEnabled } from "../dist/auth/identity.service.js";
describe("API inicial", () => {
  let app;

  beforeAll(async () => {
    process.env.DB_PORT = "1";
    process.env.DB_APP_PASSWORD = "a".repeat(64);
    process.env.DB_OWNER_PASSWORD = "b".repeat(64);
    process.env.NODE_ENV = "development";
    app = await NestFactory.create(AppModule, { logger: false });
    configureOpenApi(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it("identifica el servicio", async () => {
    await request(app.getHttpServer())
      .get("/")
      .expect(200, { name: "Siryaxis" });
  });

  it("devuelve 404 para una ruta desconocida", async () => {
    await request(app.getHttpServer()).get("/unknown").expect(404);
  });

  it("mantiene la entrada versionada y liveness sin base de datos", async () => {
    await request(app.getHttpServer())
      .get("/api/v1")
      .expect(200, { name: "Siryaxis" });
    await request(app.getHttpServer())
      .get("/health/live")
      .expect(200, { status: "ok" });
  });

  it("readiness devuelve 503 sin revelar detalles de la conexión y puede reintentar", async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      await request(app.getHttpServer())
        .get("/health/ready")
        .expect(503, { status: "unavailable" });
    }
  });

  it("el catálogo territorial responde 503 sin base y valida el filtro antes de consultar", async () => {
    await request(app.getHttpServer()).get("/api/v1/departments").expect(503);
    await request(app.getHttpServer())
      .get("/api/v1/municipalities?departmentCode=01")
      .expect(503);
    await request(app.getHttpServer())
      .get("/api/v1/municipalities?departmentCode=1")
      .expect(400);
  });

  it("el contrato versionado coincide con el documento de Swagger", async () => {
    const expected = JSON.parse(
      await readFile(
        new URL("../../../packages/api-contract/openapi.json", import.meta.url),
        "utf8",
      ),
    );
    await request(app.getHttpServer())
      .get("/docs/openapi.json")
      .expect(200, expected);
    const document = createOpenApiDocument(app);
    if (JSON.stringify(document) !== JSON.stringify(expected))
      throw new Error("Regenera el contrato OpenAPI");
  });

  it("rechaza configuración inválida o credenciales compartidas", () => {
    const port = process.env.DB_PORT;
    const password = process.env.DB_APP_PASSWORD;
    try {
      process.env.DB_PORT = "0";
      expect(() => databaseOptions("app")).toThrow("DB_PORT");
      process.env.DB_PORT = port;
      process.env.DB_APP_PASSWORD = "invalida";
      expect(() => databaseOptions("app")).toThrow("DB_APP_PASSWORD");
      process.env.DB_APP_PASSWORD = process.env.DB_OWNER_PASSWORD;
      expect(() => databaseOptions("app")).toThrow("distintas");
    } finally {
      process.env.DB_PORT = port;
      process.env.DB_APP_PASSWORD = password;
    }
  });

  it("Swagger no se publica en producción", async () => {
    process.env.NODE_ENV = "production";
    const productionApp = await NestFactory.create(AppModule, {
      logger: false,
    });
    try {
      configureOpenApi(productionApp);
      await productionApp.init();
      await request(productionApp.getHttpServer())
        .get("/docs/openapi.json")
        .expect(404);
      await request(productionApp.getHttpServer()).get("/docs").expect(404);
    } finally {
      await productionApp.close();
      process.env.NODE_ENV = "development";
    }
  });

  it("el emulador local exige proyecto, entorno y host compatibles", () => {
    const previous = process.env;
    process.env = {
      ...previous,
      NODE_ENV: "test",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      GCLOUD_PROJECT: "demo-siryaxis",
    };
    try {
      expect(pilotEnabled()).toBe(true);
      process.env.GCLOUD_PROJECT = "otro-proyecto";
      expect(pilotEnabled).toThrow();
      delete process.env.GCLOUD_PROJECT;
      process.env.NODE_ENV = "production";
      expect(pilotEnabled).toThrow();
      process.env.NODE_ENV = "test";
      process.env.FIREBASE_AUTH_EMULATOR_HOST = "example.invalid:9099";
      expect(pilotEnabled).toThrow();
      delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
      expect(pilotEnabled()).toBe(false);
    } finally {
      process.env = previous;
    }
  });
});
