import type { MigrationInterface, QueryRunner } from "typeorm";

export class Bookings1797768012000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`ALTER TABLE siryaxis.service_request DROP CONSTRAINT service_request_status_check,
      ADD CHECK(status IN ('borrador','publicada','asignada','cancelada'))`);
    await db.query(`ALTER TABLE siryaxis.quote ADD UNIQUE(request_id,id)`);
    await db.query(`CREATE TABLE siryaxis.booking (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      request_id uuid NOT NULL UNIQUE,
      quote_id uuid NOT NULL UNIQUE,
      FOREIGN KEY(request_id,quote_id) REFERENCES siryaxis.quote(request_id,id),
      status text NOT NULL DEFAULT 'programada' CHECK(status IN ('programada','en_curso','por_confirmar','completada','cancelada','disputada')),
      version integer NOT NULL DEFAULT 1 CHECK(version>0),
      total integer NOT NULL CHECK(total BETWEEN 1 AND 40000000),
      pending integer CHECK(pending BETWEEN 1 AND 40000000),
      pin_digest bytea, attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5))`);
    await db.query(`CREATE TABLE siryaxis.booking_event (
      booking_id uuid NOT NULL REFERENCES siryaxis.booking(id), version integer NOT NULL,
      actor_uid varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),
      action text NOT NULL, reason text NOT NULL, total integer NOT NULL, pending integer, status text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(booking_id,version))`);
    await db.query(`GRANT SELECT,INSERT(request_id,quote_id,total),UPDATE(status,version,total,pending,pin_digest,attempts)
      ON siryaxis.booking TO siryaxis_app`);
    await db.query(`GRANT SELECT,INSERT(booking_id,version,actor_uid,action,reason,total,pending,status)
      ON siryaxis.booking_event TO siryaxis_app`);
    await db.query(`CREATE OR REPLACE VIEW siryaxis.quote_state AS SELECT q.*,CASE
      WHEN b.quote_id=q.id THEN 'aceptada'
      WHEN w.quote_id IS NOT NULL THEN 'retirada'
      WHEN b.id IS NOT NULL THEN 'cerrada'
      WHEN q.expires_at<=statement_timestamp() THEN 'vencida'
      WHEN s.request_id IS NULL THEN 'no_disponible' ELSE 'vigente' END AS status
      FROM siryaxis.quote q LEFT JOIN siryaxis.booking b ON b.request_id=q.request_id
      LEFT JOIN siryaxis.quote_withdrawal w ON w.quote_id=q.id
      LEFT JOIN siryaxis.quotable_request s ON s.request_id=q.request_id AND s.provider_id=q.provider_id`);
  }
  async down(): Promise<void> {
    throw new Error("Retirar contrataciones requiere revisión");
  }
}
