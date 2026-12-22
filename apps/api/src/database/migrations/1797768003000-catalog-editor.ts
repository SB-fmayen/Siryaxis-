import type { MigrationInterface, QueryRunner } from "typeorm";

export class CatalogEditor1797768003000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      "ALTER TABLE siryaxis.client_account ADD COLUMN catalog_editor boolean NOT NULL DEFAULT false",
    );
  }

  async down(): Promise<void> {
    throw new Error(
      "Retirar permisos de catálogo requiere una migración revisada",
    );
  }
}
