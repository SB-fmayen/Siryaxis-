import type { MigrationInterface, QueryRunner } from "typeorm";

export class ClientAccounts1797768001000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE TABLE siryaxis.client_account (
      uid varchar(128) PRIMARY KEY,
      role text NOT NULL DEFAULT 'cliente' CHECK (role = 'cliente'),
      status text NOT NULL DEFAULT 'activa' CHECK (status IN ('activa','suspendida','eliminacion_pendiente')),
      terms_version text NOT NULL CHECK (terms_version = 'demo-v1'),
      accepted_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      logout_epoch bigint NOT NULL DEFAULT 0
    )`);
    await runner.query(
      "GRANT SELECT, INSERT(uid, terms_version), UPDATE(logout_epoch) ON siryaxis.client_account TO siryaxis_app",
    );
  }

  async down(): Promise<void> {
    throw new Error(
      "La retirada de cuentas requiere una migración de recuperación revisada",
    );
  }
}
