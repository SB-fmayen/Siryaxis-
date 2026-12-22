import type { MigrationInterface, QueryRunner } from "typeorm";

export class ServiceCatalog1797768004000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE TABLE siryaxis.category (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      slug varchar(80) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
      name varchar(100) NOT NULL CHECK (length(trim(name)) >= 2 AND name = trim(name)),
      risk text NOT NULL CHECK (risk IN ('bajo','medio','alto')),
      active boolean NOT NULL DEFAULT false CHECK (NOT active OR risk <> 'alto')
    )`);
    await runner.query(`CREATE TABLE siryaxis.service (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      category_id uuid NOT NULL REFERENCES siryaxis.category(id),
      slug varchar(80) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
      name varchar(100) NOT NULL CHECK (length(trim(name)) >= 2 AND name = trim(name)),
      risk text NOT NULL CHECK (risk IN ('bajo','medio','alto')),
      active boolean NOT NULL DEFAULT false CHECK (NOT active OR risk <> 'alto'),
      UNIQUE(category_id, slug)
    )`);
    await runner.query(`CREATE TABLE siryaxis.catalog_change (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_uid varchar(128) NOT NULL,
      entity_type text NOT NULL CHECK (entity_type IN ('category','service')),
      entity_id uuid NOT NULL,
      action text NOT NULL CHECK (action IN ('create','update','deactivate')),
      occurred_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`);
    await runner.query(`INSERT INTO siryaxis.category(slug,name,risk,active) VALUES
      ('electricidad','Electricidad','alto',false),
      ('plomeria','Plomería','medio',true),
      ('limpieza','Limpieza','bajo',true),
      ('reparacion','Reparación','medio',true)
      ON CONFLICT (slug) DO NOTHING`);
    await runner.query(`INSERT INTO siryaxis.service(category_id,slug,name,risk,active)
      SELECT c.id, s.slug, s.name, s.risk, s.active
      FROM (VALUES
        ('electricidad','instalaciones','Instalaciones','alto',false),
        ('electricidad','iluminacion','Iluminación','alto',false),
        ('electricidad','diagnostico','Diagnóstico','alto',false),
        ('electricidad','tableros','Tableros','alto',false),
        ('plomeria','fugas','Fugas','medio',true),
        ('plomeria','drenajes','Drenajes','medio',true),
        ('plomeria','griferia','Grifería','medio',true),
        ('plomeria','bombas','Bombas','alto',false),
        ('reparacion','electrodomesticos','Electrodomésticos','medio',true),
        ('reparacion','refrigeracion','Refrigeración','alto',false),
        ('limpieza','hogar','Hogar','bajo',true),
        ('limpieza','oficinas','Oficinas','bajo',true),
        ('limpieza','profunda','Limpieza profunda','medio',true)
      ) AS s(category,slug,name,risk,active)
      JOIN siryaxis.category c ON c.slug=s.category
      ON CONFLICT (category_id,slug) DO NOTHING`);
    await runner.query(
      "GRANT SELECT, INSERT(slug,name,risk,active), UPDATE(slug,name,risk,active) ON siryaxis.category TO siryaxis_app",
    );
    await runner.query(
      "GRANT SELECT, INSERT(category_id,slug,name,risk,active), UPDATE(slug,name,risk,active) ON siryaxis.service TO siryaxis_app",
    );
    await runner.query(
      "GRANT INSERT(actor_uid,entity_type,entity_id,action) ON siryaxis.catalog_change TO siryaxis_app",
    );
  }

  async down(): Promise<void> {
    throw new Error(
      "Retirar el catálogo requiere una migración de recuperación revisada",
    );
  }
}
