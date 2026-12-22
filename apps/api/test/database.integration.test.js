import { describe, it, beforeAll, afterAll, expect } from "@jest/globals";
import { NestFactory } from "@nestjs/core";
import request from "supertest";
import { DataSource } from "typeorm";
import { AppModule } from "../dist/app.module.js";
import { databaseOptions } from "../dist/database/database.config.js";
import { seedCatalog, validateCatalog } from "../dist/geography/catalog.js";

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

  it("importa el catálogo completo y conserva los códigos originales al repetir el seed", async () => {
    const api = request(app.getHttpServer());
    const departments = (await api.get("/api/v1/departments").expect(200)).body;
    const municipalities = (await api.get("/api/v1/municipalities").expect(200))
      .body;
    expect(departments).toHaveLength(22);
    expect(municipalities).toHaveLength(340);
    expect(departments[0]).toEqual({ code: "01", name: "Guatemala" });
    expect(municipalities).toContainEqual({
      code: "0135",
      name: "Amatitlán",
      departmentCode: "01",
    });
    expect(
      municipalities.every(
        (m) =>
          departments.some((d) => d.code === m.departmentCode) &&
          m.code.startsWith(m.departmentCode),
      ),
    ).toBe(true);
    expect(new Set(municipalities.map((m) => m.code)).size).toBe(340);
    expect(
      (await api.get("/api/v1/municipalities?departmentCode=01").expect(200))
        .body,
    ).toEqual(municipalities.filter((m) => m.departmentCode === "01"));
    for (const invalid of ["1", "00", "23", "01%27", "01&departmentCode=02"]) {
      await api
        .get("/api/v1/municipalities?departmentCode=" + invalid)
        .expect(400);
    }
    expect(() =>
      validateCatalog({
        departments,
        municipalities: [...municipalities, municipalities[0]],
      }),
    ).toThrow(/duplicado/);
    expect(() =>
      validateCatalog({
        departments,
        municipalities: [
          { ...municipalities[0], departmentCode: "99" },
          ...municipalities.slice(1),
        ],
      }),
    ).toThrow(/sin departamento/);
    const runner = owner.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await seedCatalog(runner);
      await seedCatalog(runner);
      await runner.commitTransaction();
    } finally {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      await runner.release();
    }
    expect((await api.get("/api/v1/municipalities").expect(200)).body).toEqual(
      municipalities,
    );
    expect((await api.get("/api/v1/departments").expect(200)).body).toEqual(
      departments,
    );
  });

  it("la base rechaza duplicados, municipios huérfanos y escrituras de la cuenta de API", async () => {
    await expect(
      owner.query(
        "INSERT INTO siryaxis.municipality(code,name,department_code) VALUES ($1,$2,$3)",
        ["0101", "Duplicado de prueba", "01"],
      ),
    ).rejects.toMatchObject({ code: "23505" });
    await expect(
      owner.query(
        "INSERT INTO siryaxis.municipality(code,name,department_code) VALUES ($1,$2,$3)",
        ["0099", "Huérfano de prueba", "00"],
      ),
    ).rejects.toMatchObject({ code: "23503" });
    await expect(
      runtime.query("UPDATE siryaxis.department SET name=name WHERE code=$1", [
        "01",
      ]),
    ).rejects.toMatchObject({ code: "42501" });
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
