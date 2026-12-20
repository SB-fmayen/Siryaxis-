import { describe, it, beforeAll, afterAll, expect } from "@jest/globals";
import { NestFactory } from "@nestjs/core";
import request from "supertest";
import { DataSource } from "typeorm";
import { AppModule } from "../dist/app.module.js";
import { databaseOptions } from "../dist/database/database.config.js";

describe("PostgreSQL/PostGIS local", () => {
  let owner;
  let runtime;
  let app;

  beforeAll(async () => {
    owner = await new DataSource(databaseOptions("owner")).initialize();
    runtime = await new DataSource(databaseOptions("app")).initialize();
    app = await NestFactory.create(AppModule, {
      logger: false,
      abortOnError: false,
    });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    if (runtime?.isInitialized) await runtime.destroy();
    if (owner?.isInitialized) await owner.destroy();
  });

  it("ejecuta las migraciones una sola vez y comprueba readiness", async () => {
    await request(app.getHttpServer())
      .get("/health/live")
      .expect(200, { status: "ok" });
    const [{ ready }] = await owner.query(
      "SELECT to_regnamespace('siryaxis') IS NOT NULL AS ready",
    );
    if (!ready) {
      await request(app.getHttpServer())
        .get("/health/ready")
        .expect(503, { status: "unavailable" });
    }
    await owner.runMigrations();
    expect(await owner.runMigrations()).toEqual([]);
    expect(await owner.showMigrations()).toBe(false);
    await Promise.all([
      request(app.getHttpServer())
        .get("/health/ready")
        .expect(200, { status: "ready" }),
      request(app.getHttpServer())
        .get("/health/ready")
        .expect(200, { status: "ready" }),
    ]);
  });

  it("usuario de API sin permisos de creación y consulta espacial correcta", async () => {
    const [result] = await runtime.query(`
      SELECT current_user AS username,
        has_schema_privilege(current_user, 'siryaxis', 'USAGE') AS usage,
        has_schema_privilege(current_user, 'siryaxis', 'CREATE') AS can_create,
        has_database_privilege(current_user, current_database(), 'CREATE') AS can_create_schema,
        ST_DWithin(ST_SetSRID(ST_MakePoint(-90.5, 14.6), 4326)::geography,
          ST_SetSRID(ST_MakePoint(-90.501, 14.601), 4326)::geography, 200) AS nearby,
        ST_DWithin(ST_SetSRID(ST_MakePoint(-90.5, 14.6), 4326)::geography,
          ST_SetSRID(ST_MakePoint(-91.5, 15.6), 4326)::geography, 200) AS faraway
    `);
    expect(result).toEqual({
      username: "siryaxis_app",
      usage: true,
      can_create: false,
      can_create_schema: false,
      nearby: true,
      faraway: false,
    });
    const runner = runtime.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await expect(
        runner.query("CREATE TABLE siryaxis.t04_forbidden (id integer)"),
      ).rejects.toMatchObject({ code: "42501" });
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  });

  it("una transacción espacial se revierte sin conservar datos", async () => {
    const runner = owner.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await runner.query(
        "CREATE TEMP TABLE t04_probe (location geography(Point, 4326))",
      );
      await runner.query(
        "INSERT INTO t04_probe VALUES (ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography)",
        [-90.5, 14.6],
      );
      const [{ srid }] = await runner.query(
        "SELECT ST_SRID(location::geometry) AS srid FROM t04_probe",
      );
      expect(srid).toBe(4326);
    } finally {
      await runner.rollbackTransaction();
      try {
        const [{ removed }] = await runner.query(
          "SELECT to_regclass('pg_temp.t04_probe') IS NULL AS removed",
        );
        expect(removed).toBe(true);
      } finally {
        await runner.release();
      }
    }
  });
});
