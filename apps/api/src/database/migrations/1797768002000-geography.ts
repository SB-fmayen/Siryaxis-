import type { MigrationInterface, QueryRunner } from "typeorm";
import { seedCatalog } from "../../geography/catalog.js";

export class Geography1797768002000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE TABLE siryaxis.department (
      code varchar(2) PRIMARY KEY CHECK (code ~ '^(0[1-9]|1[0-9]|2[0-2])$'),
      name text NOT NULL CHECK (length(trim(name)) > 0)
    )`);
    await runner.query(`CREATE TABLE siryaxis.municipality (
      code varchar(4) PRIMARY KEY CHECK (code ~ '^[0-9]{4}$'),
      name text NOT NULL CHECK (length(trim(name)) > 0),
      department_code varchar(2) NOT NULL REFERENCES siryaxis.department(code),
      CHECK (left(code, 2) = department_code)
    )`);
    await runner.query(
      "CREATE INDEX municipality_department_idx ON siryaxis.municipality(department_code)",
    );
    await seedCatalog(runner);
    await runner.query(
      "GRANT SELECT ON siryaxis.department, siryaxis.municipality TO siryaxis_app",
    );
  }

  async down(): Promise<void> {
    throw new Error(
      "La retirada del catálogo requiere una migración de recuperación revisada",
    );
  }
}
