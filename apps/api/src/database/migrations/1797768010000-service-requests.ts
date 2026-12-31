import type { MigrationInterface, QueryRunner } from "typeorm";

export class ServiceRequests1797768010000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`CREATE TABLE siryaxis.service_request (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_uid varchar(128) NOT NULL REFERENCES siryaxis.client_account(uid),
 request_id uuid NOT NULL,
 service_id uuid NOT NULL REFERENCES siryaxis.service(id),
 municipality_code varchar(4) NOT NULL REFERENCES siryaxis.municipality(code),
 description varchar(600) NOT NULL CHECK(length(trim(description))>=8),
 scheduled_at timestamptz NOT NULL,
 private_address varchar(180) NOT NULL CHECK(length(trim(private_address))>=5),
 status text NOT NULL DEFAULT 'borrador' CHECK(status IN ('borrador','publicada','cancelada')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(owner_uid,request_id))`);
    await db.query(
      "CREATE INDEX requests_by_place ON siryaxis.service_request(municipality_code,service_id,scheduled_at,id) WHERE status='publicada'",
    );
    await db.query(
      "CREATE INDEX requests_by_owner ON siryaxis.service_request(owner_uid,created_at DESC,id)",
    );
    await db.query(`CREATE TABLE siryaxis.request_photo (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES siryaxis.service_request(id),
 image bytea NOT NULL CHECK(octet_length(image) BETWEEN 1 AND 1048576),
 fingerprint text NOT NULL, UNIQUE(request_id,fingerprint))`);
    await db.query(
      "GRANT SELECT, INSERT(owner_uid,request_id,service_id,municipality_code,description,scheduled_at,private_address),UPDATE(status) ON siryaxis.service_request TO siryaxis_app",
    );
    await db.query(
      "GRANT SELECT,INSERT(request_id,image,fingerprint),DELETE ON siryaxis.request_photo TO siryaxis_app",
    );
  }
  async down(): Promise<void> {
    throw new Error("El retiro de solicitudes requiere revisión");
  }
}
