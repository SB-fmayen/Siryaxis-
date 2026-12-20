import type { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1797768000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("CREATE EXTENSION IF NOT EXISTS postgis");
    await queryRunner.query("CREATE SCHEMA siryaxis");
    await queryRunner.query("GRANT USAGE ON SCHEMA siryaxis TO siryaxis_app");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP SCHEMA siryaxis");
  }
}
