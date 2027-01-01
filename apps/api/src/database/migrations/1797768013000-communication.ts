import type { MigrationInterface, QueryRunner } from "typeorm";

export class Communication1797768013000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`CREATE TABLE siryaxis.chat_message (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      booking_id uuid NOT NULL REFERENCES siryaxis.booking(id),
      sender_uid varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),
      operation_id uuid NOT NULL, body varchar(500) NOT NULL CHECK(length(trim(body))>0),
      sent_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(booking_id,sender_uid,operation_id))`);
    await db.query(
      "CREATE INDEX chat_by_booking ON siryaxis.chat_message(booking_id,id DESC)",
    );
    await db.query(`CREATE TABLE siryaxis.chat_block(
      blocker varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),
      blocked varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY(blocker,blocked), CHECK(blocker<>blocked))`);
    await db.query(`CREATE TABLE siryaxis.chat_report(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),booking_id uuid NOT NULL REFERENCES siryaxis.booking(id),
      reporter_uid varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),
      reason text NOT NULL CHECK(reason IN ('acoso','fraude','seguridad','otro')),
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(), UNIQUE(booking_id,reporter_uid,reason))`);
    await db.query(`CREATE TABLE siryaxis.notification_outbox(
      id bigint PRIMARY KEY REFERENCES siryaxis.chat_message(id),
      recipient_uid varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),delivered_at timestamptz)`);
    await db.query(
      "CREATE INDEX notice_pending ON siryaxis.notification_outbox(id) WHERE delivered_at IS NULL",
    );
    await db.query(
      "CREATE INDEX notice_inbox ON siryaxis.notification_outbox(recipient_uid,id DESC) WHERE delivered_at IS NOT NULL",
    );
    await db.query(
      "GRANT SELECT,INSERT(booking_id,sender_uid,operation_id,body) ON siryaxis.chat_message TO siryaxis_app",
    );
    await db.query(
      "GRANT SELECT,INSERT(blocker,blocked) ON siryaxis.chat_block TO siryaxis_app",
    );
    await db.query(
      "GRANT SELECT,INSERT(booking_id,reporter_uid,reason) ON siryaxis.chat_report TO siryaxis_app",
    );
    await db.query(
      "GRANT SELECT,INSERT(id,recipient_uid),UPDATE(delivered_at) ON siryaxis.notification_outbox TO siryaxis_app",
    );
  }
  async down(): Promise<void> {
    throw new Error("Retirar las conversaciones requiere revisión");
  }
}
