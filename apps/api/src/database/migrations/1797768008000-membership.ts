import type { MigrationInterface, QueryRunner } from "typeorm";

export class Membership1797768008000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`CREATE TABLE siryaxis.membership_event(
 seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 provider_id uuid NOT NULL REFERENCES siryaxis.provider_profile(id),
 request_id uuid NOT NULL UNIQUE,
 action text NOT NULL CHECK(action IN ('mes','cancelar')),
 origin text NOT NULL DEFAULT 'simulador' CHECK(origin='simulador'),
 currency text NOT NULL DEFAULT 'GTQ' CHECK(currency='GTQ'),
 amount_centavos integer GENERATED ALWAYS AS (CASE WHEN action='mes' THEN 5000 ELSE 0 END) STORED,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL CHECK(ends_at>starts_at),
 months integer NOT NULL CHECK(months>0)
 )`);
    await db.query(
      "CREATE INDEX membership_history ON siryaxis.membership_event(provider_id,seq DESC)",
    );
    await db.query(
      "GRANT SELECT,INSERT(provider_id,request_id,action,starts_at,ends_at,months) ON siryaxis.membership_event TO siryaxis_app",
    );
    await db.query(`CREATE VIEW siryaxis.current_membership AS
 SELECT DISTINCT ON(provider_id) * FROM siryaxis.membership_event ORDER BY provider_id,seq DESC`);
    await db.query(`CREATE VIEW siryaxis.eligible_offer AS
 SELECT o.provider_id,o.service_id,g.municipality_code FROM siryaxis.current_membership m
 JOIN siryaxis.provider_profile p ON p.id=m.provider_id
 JOIN siryaxis.client_account a ON a.uid=p.owner_uid AND a.status='activa'
 JOIN siryaxis.verified_provider v ON v.provider_id=p.id
 JOIN siryaxis.provider_coverage g ON g.provider_id=p.id
 JOIN siryaxis.provider_offer o ON o.provider_id=p.id
 JOIN siryaxis.service s ON s.id=o.service_id AND s.active
 JOIN siryaxis.category c ON c.id=s.category_id AND c.active
 WHERE m.starts_at<=statement_timestamp() AND statement_timestamp()<m.ends_at`);
    await db.query(
      "GRANT SELECT ON siryaxis.current_membership,siryaxis.eligible_offer TO siryaxis_app",
    );
  }
  async down(): Promise<void> {
    throw new Error("El retiro del historial requiere revisión");
  }
}
