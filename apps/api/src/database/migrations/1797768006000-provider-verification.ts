import type { MigrationInterface, QueryRunner } from "typeorm";

export class ProviderVerification1797768006000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      "ALTER TABLE siryaxis.client_account ADD COLUMN verification_reviewer boolean NOT NULL DEFAULT false",
    );
    await runner.query(`CREATE TABLE siryaxis.verification_case (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider_id uuid NOT NULL REFERENCES siryaxis.provider_profile(id),
      request_id uuid NOT NULL,
      status text NOT NULL DEFAULT 'pendiente' CHECK(status IN ('pendiente','en_revision','aprobado','rechazado','revocado')),
      reviewer_uid varchar(128) REFERENCES siryaxis.client_account(uid),
      reason text, expires_at timestamptz,
      consent_version text NOT NULL CHECK(consent_version='verificacion-demo-v1'),
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      UNIQUE(provider_id, request_id),
      CHECK ((status='pendiente') = (reviewer_uid IS NULL)),
      CHECK ((status='aprobado') = (expires_at IS NOT NULL))
    )`);
    await runner.query(
      "CREATE INDEX verification_provider_idx ON siryaxis.verification_case(provider_id,created_at DESC,id)",
    );
    await runner.query(`CREATE TABLE siryaxis.verification_evidence (
      case_id uuid PRIMARY KEY REFERENCES siryaxis.verification_case(id),
      content bytea NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 512)
    )`);
    await runner.query(`CREATE TABLE siryaxis.verification_audit (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      at timestamptz NOT NULL DEFAULT clock_timestamp(),
      case_id uuid REFERENCES siryaxis.verification_case(id),
      actor_uid varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),
      action text NOT NULL, reason text
    )`);
    await runner.query(
      "CREATE INDEX verification_audit_case_idx ON siryaxis.verification_audit(case_id,actor_uid,action)",
    );
    await runner.query(
      "GRANT SELECT, INSERT(provider_id,request_id,consent_version), UPDATE(status,reason,reviewer_uid,expires_at) ON siryaxis.verification_case TO siryaxis_app",
    );
    await runner.query(
      "GRANT SELECT, INSERT(case_id,content) ON siryaxis.verification_evidence TO siryaxis_app",
    );
    await runner.query(
      "GRANT SELECT(case_id,actor_uid,action), INSERT(case_id,actor_uid,action,reason) ON siryaxis.verification_audit TO siryaxis_app",
    );
    // Una verificación vigente cubre solo el requisito de identidad de T14.
    await runner.query(`CREATE VIEW siryaxis.verified_provider AS
      SELECT provider_id FROM siryaxis.verification_case
      WHERE status='aprobado' AND expires_at > CURRENT_TIMESTAMP`);
    await runner.query(
      "GRANT SELECT ON siryaxis.verified_provider TO siryaxis_app",
    );
  }
  async down(): Promise<void> {
    throw new Error(
      "Retirar expedientes y auditoría requiere una migración revisada",
    );
  }
}
