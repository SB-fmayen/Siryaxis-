import type { MigrationInterface, QueryRunner } from "typeorm";

export class VerificationAppeals1797768007000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`CREATE TABLE siryaxis.verification_appeal (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      case_id uuid NOT NULL REFERENCES siryaxis.verification_case(id) ON DELETE CASCADE,
      adverse text NOT NULL CHECK(adverse IN ('rechazado','revocado')), reason text NOT NULL,
      original_reviewer varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),
      deadline timestamptz NOT NULL DEFAULT (clock_timestamp()+interval '720 hours'),
      opened_at timestamptz, reviewer varchar(128) REFERENCES siryaxis.client_account(uid),
      resolved_at timestamptz, outcome text CHECK(outcome IN ('confirmada','rectificada')),
      expires_at timestamptz, resolution_reason text,
      CHECK(reviewer IS NULL OR (opened_at IS NOT NULL AND reviewer<>original_reviewer)),
      CHECK((resolved_at IS NULL)=(outcome IS NULL)),
      CHECK(outcome IS NULL OR reviewer IS NOT NULL),
      CHECK((outcome IS NOT DISTINCT FROM 'rectificada')=(expires_at IS NOT NULL))
    )`);
    await db.query(
      "CREATE INDEX appeal_case_idx ON siryaxis.verification_appeal(case_id)",
    );
    await db.query(`INSERT INTO siryaxis.verification_appeal(case_id,adverse,reason,original_reviewer,deadline)
      SELECT c.id,c.status,c.reason,c.reviewer_uid,COALESCE((SELECT max(at) FROM siryaxis.verification_audit
        WHERE case_id=c.id AND action=c.status),clock_timestamp())+interval '720 hours'
      FROM siryaxis.verification_case c WHERE c.status IN ('rechazado','revocado')`);
    await db.query(
      "GRANT SELECT,INSERT(case_id,adverse,reason,original_reviewer),UPDATE(opened_at,reviewer,resolved_at,outcome,expires_at,resolution_reason) ON siryaxis.verification_appeal TO siryaxis_app",
    );
    await db.query(
      "ALTER TABLE siryaxis.verification_case ADD COLUMN evidence_purged_at timestamptz",
    );
    // Solo la función puede retirar bytes. Las fechas y la plantilla se verifican en PostgreSQL.
    const eligible = `c.consent_version='verificacion-demo-v1' AND c.evidence_purged_at IS NULL
        AND e.content=convert_to(E'SIRYAXIS QA\\nFicha ficticia de verificacion. Sin datos personales.\\n','UTF8')
        AND EXISTS (SELECT 1 FROM siryaxis.verification_appeal a WHERE a.case_id=c.id)
        AND NOT EXISTS (SELECT 1 FROM siryaxis.verification_appeal a WHERE a.case_id=c.id AND
          ((a.opened_at IS NOT NULL AND a.resolved_at IS NULL) OR
           COALESCE(a.resolved_at,a.deadline)+interval '720 hours'>statement_timestamp()))`;
    await db.query(`CREATE FUNCTION siryaxis.purge_demo_evidence(only_case uuid DEFAULT NULL) RETURNS integer LANGUAGE plpgsql
      SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
      DECLARE affected integer; selected uuid[];
      BEGIN
        SELECT array_agg(locked.id) INTO selected FROM (
          SELECT c.id FROM siryaxis.verification_case c JOIN siryaxis.verification_evidence e ON e.case_id=c.id
          WHERE (only_case IS NULL OR c.id=only_case) AND ${eligible}
          ORDER BY c.id LIMIT 100 FOR UPDATE OF c SKIP LOCKED
        ) locked;
        WITH removed AS (
          DELETE FROM siryaxis.verification_evidence e USING siryaxis.verification_case c
          WHERE c.id=ANY(selected) AND e.case_id=c.id AND ${eligible} RETURNING e.case_id
        ) UPDATE siryaxis.verification_case c SET evidence_purged_at=statement_timestamp()
          FROM removed WHERE c.id=removed.case_id;
        GET DIAGNOSTICS affected=ROW_COUNT;
        RETURN affected;
      END $$`);
    await db.query(
      "REVOKE ALL ON FUNCTION siryaxis.purge_demo_evidence(uuid) FROM PUBLIC",
    );
    await db.query(
      "GRANT EXECUTE ON FUNCTION siryaxis.purge_demo_evidence(uuid) TO siryaxis_app",
    );
  }
  async down(): Promise<void> {
    throw new Error("Retirar apelaciones requiere una migración revisada");
  }
}
