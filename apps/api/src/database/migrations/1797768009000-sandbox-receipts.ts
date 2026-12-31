import type { MigrationInterface, QueryRunner } from "typeorm";

export class SandboxReceipts1797768009000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`ALTER TABLE siryaxis.membership_event
      DROP CONSTRAINT membership_event_action_check,
      DROP CONSTRAINT membership_event_months_check,
      DROP CONSTRAINT membership_event_check,
      ADD CHECK (action IN ('mes','cancelar','reembolsar','reembolsar_cancelada')),
      ADD CHECK ((months > 0 AND ends_at > starts_at) OR
        (action IN ('reembolsar','reembolsar_cancelada') AND months = 0 AND ends_at = starts_at)),
      ADD COLUMN receipt_era boolean NOT NULL DEFAULT false`);
    await db.query(
      "ALTER TABLE siryaxis.membership_event ALTER COLUMN receipt_era SET DEFAULT true",
    );
    await db.query(`CREATE TABLE siryaxis.sandbox_receipt (
      receipt_id uuid PRIMARY KEY,
      request_id uuid NOT NULL UNIQUE,
      provider_id uuid NOT NULL REFERENCES siryaxis.provider_profile(id),
      refund_of uuid UNIQUE REFERENCES siryaxis.sandbox_receipt(receipt_id),
      currency text NOT NULL CHECK (currency='GTQ'),
      amount_centavos integer NOT NULL CHECK (
        (refund_of IS NULL AND amount_centavos=5000) OR
        (refund_of IS NOT NULL AND amount_centavos=-5000)),
      issued_at timestamptz NOT NULL DEFAULT clock_timestamp()
    )`);
    await db.query(
      "CREATE INDEX sandbox_receipt_history ON siryaxis.sandbox_receipt(provider_id,issued_at DESC)",
    );
    await db.query(`GRANT SELECT, INSERT(receipt_id,request_id,provider_id,refund_of,currency,amount_centavos)
      ON siryaxis.sandbox_receipt TO siryaxis_app`);
    await db.query(`CREATE VIEW siryaxis.sandbox_reconciliation AS
      WITH moves AS (SELECT * FROM siryaxis.membership_event WHERE receipt_era AND action <> 'cancelar')
      SELECT coalesce(m.provider_id,r.provider_id) AS provider_id,
        coalesce(m.request_id,r.request_id) AS request_id,
        (m.seq IS NOT NULL AND r.receipt_id IS NOT NULL AND r.provider_id=m.provider_id
         AND r.currency=m.currency AND CASE WHEN m.action='mes'
           THEN r.refund_of IS NULL AND r.amount_centavos=m.amount_centavos
           ELSE original.provider_id=m.provider_id AND original.refund_of IS NULL
             AND original.amount_centavos=-r.amount_centavos END) IS TRUE AS matched
      FROM moves m FULL JOIN siryaxis.sandbox_receipt r USING(request_id,provider_id)
      LEFT JOIN siryaxis.sandbox_receipt original ON original.receipt_id=r.refund_of`);
    await db.query(
      "GRANT SELECT ON siryaxis.sandbox_reconciliation TO siryaxis_app",
    );
  }
  async down(): Promise<void> {
    throw new Error("El retiro del historial de cobros requiere revisión");
  }
}
