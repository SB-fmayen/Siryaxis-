import type { MigrationInterface, QueryRunner } from "typeorm";
export class Quotes1797768011000 implements MigrationInterface {
  async up(db: QueryRunner) {
    await db.query(`CREATE TABLE siryaxis.quote(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES siryaxis.service_request(id),
 provider_id uuid NOT NULL REFERENCES siryaxis.provider_profile(id),
 operation_id uuid NOT NULL,
 currency text NOT NULL DEFAULT 'GTQ' CHECK(currency='GTQ'),
 labor integer NOT NULL CHECK(labor BETWEEN 1 AND 10000000),
 materials integer NOT NULL CHECK(materials BETWEEN 0 AND 10000000),
 travel integer NOT NULL CHECK(travel BETWEEN 0 AND 10000000),
 taxes integer NOT NULL CHECK(taxes BETWEEN 0 AND 10000000),
 total integer GENERATED ALWAYS AS (labor+materials+travel+taxes) STORED,
 conditions varchar(400) NOT NULL CHECK(length(trim(conditions))>=5),
 issued_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 expires_at timestamptz NOT NULL CHECK(expires_at>issued_at),
 UNIQUE(provider_id,operation_id),UNIQUE(request_id,provider_id))`);
    await db.query(`CREATE TABLE siryaxis.quote_withdrawal(
 quote_id uuid PRIMARY KEY REFERENCES siryaxis.quote(id),
 withdrawn_at timestamptz NOT NULL DEFAULT statement_timestamp())`);
    await db.query(
      "CREATE INDEX quotes_by_provider ON siryaxis.quote(provider_id,issued_at DESC)",
    );
    await db.query(
      "GRANT SELECT,INSERT(request_id,provider_id,operation_id,labor,materials,travel,taxes,conditions,expires_at) ON siryaxis.quote TO siryaxis_app",
    );
    await db.query(
      "GRANT SELECT,INSERT(quote_id) ON siryaxis.quote_withdrawal TO siryaxis_app",
    );
    await db.query(`CREATE VIEW siryaxis.quotable_request AS
SELECT DISTINCT r.id AS request_id,p.id AS provider_id FROM siryaxis.service_request r
JOIN siryaxis.eligible_offer e ON e.service_id=r.service_id AND e.municipality_code=r.municipality_code
JOIN siryaxis.provider_profile p ON p.id=e.provider_id AND p.owner_uid<>r.owner_uid
JOIN siryaxis.client_account a ON a.uid=r.owner_uid AND a.status='activa'
WHERE r.status='publicada' AND r.scheduled_at>statement_timestamp()`);
    await db.query(`CREATE VIEW siryaxis.quote_state AS
SELECT q.*,CASE WHEN w.quote_id IS NOT NULL THEN 'retirada'
 WHEN q.expires_at<=statement_timestamp() THEN 'vencida'
 WHEN s.request_id IS NULL THEN 'no_disponible' ELSE 'vigente' END AS status
 FROM siryaxis.quote q LEFT JOIN siryaxis.quote_withdrawal w ON w.quote_id=q.id
 LEFT JOIN siryaxis.quotable_request s ON s.request_id=q.request_id AND s.provider_id=q.provider_id`);
    await db.query(
      "GRANT SELECT ON siryaxis.quotable_request,siryaxis.quote_state TO siryaxis_app",
    );
  }
  async down(): Promise<void> {
    throw new Error("El retiro de cotizaciones requiere revisión");
  }
}
