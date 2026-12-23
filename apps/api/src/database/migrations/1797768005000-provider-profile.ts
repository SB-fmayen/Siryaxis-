import type { MigrationInterface, QueryRunner } from "typeorm";

export class ProviderProfile1797768005000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE TABLE siryaxis.provider_profile (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_uid varchar(128) NOT NULL UNIQUE REFERENCES siryaxis.client_account(uid),
      display_name varchar(100) NOT NULL CHECK (length(trim(display_name)) >= 2),
      bio varchar(1000) NOT NULL,
      base_municipality_code varchar(4) NOT NULL REFERENCES siryaxis.municipality(code),
      created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    await runner.query(`CREATE TABLE siryaxis.provider_offer (
      provider_id uuid NOT NULL REFERENCES siryaxis.provider_profile(id),
      service_id uuid NOT NULL REFERENCES siryaxis.service(id),
      price_from_centavos integer NOT NULL CHECK (price_from_centavos BETWEEN 1 AND 10000000),
      pricing_unit text NOT NULL CHECK (pricing_unit IN ('hora','servicio')),
      modality text NOT NULL CHECK (modality IN ('presencial','remoto','ambos')),
      PRIMARY KEY(provider_id, service_id)
    )`);
    await runner.query(`CREATE TABLE siryaxis.provider_coverage (
      provider_id uuid NOT NULL REFERENCES siryaxis.provider_profile(id),
      municipality_code varchar(4) NOT NULL REFERENCES siryaxis.municipality(code),
      travel_fee_centavos integer NOT NULL CHECK (travel_fee_centavos BETWEEN 0 AND 10000000),
      PRIMARY KEY(provider_id, municipality_code)
    )`);
    await runner.query(
      "CREATE INDEX provider_coverage_municipality_idx ON siryaxis.provider_coverage(municipality_code,provider_id)",
    );
    await runner.query(
      "CREATE INDEX provider_offer_service_idx ON siryaxis.provider_offer(service_id,provider_id)",
    );
    await runner.query(`CREATE TABLE siryaxis.provider_hours (
      provider_id uuid NOT NULL REFERENCES siryaxis.provider_profile(id),
      weekday smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
      start_minute smallint NOT NULL CHECK (start_minute BETWEEN 0 AND 1439),
      end_minute smallint NOT NULL CHECK (end_minute BETWEEN 1 AND 1440 AND end_minute > start_minute),
      PRIMARY KEY(provider_id, weekday, start_minute)
    )`);
    await runner.query(`CREATE TABLE siryaxis.provider_photo (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      provider_id uuid NOT NULL REFERENCES siryaxis.provider_profile(id),
      sha256 varchar(64) NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
      image bytea NOT NULL CHECK (octet_length(image) BETWEEN 1 AND 1048576),
      created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(provider_id,sha256)
    )`);
    await runner.query(
      "GRANT SELECT, INSERT(owner_uid,display_name,bio,base_municipality_code), UPDATE(display_name,bio,base_municipality_code,updated_at) ON siryaxis.provider_profile TO siryaxis_app",
    );
    await runner.query(
      "GRANT SELECT, INSERT, DELETE ON siryaxis.provider_offer,siryaxis.provider_coverage,siryaxis.provider_hours TO siryaxis_app",
    );
    await runner.query(
      "GRANT SELECT, INSERT(provider_id,sha256,image), DELETE ON siryaxis.provider_photo TO siryaxis_app",
    );
  }
  async down(): Promise<void> {
    throw new Error(
      "Retirar perfiles requiere una migración de recuperación revisada",
    );
  }
}
