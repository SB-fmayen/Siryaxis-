import { createHash } from "node:crypto";
import type { QueryRunner } from "typeorm";
import catalog from "./ine-2023-10-05.json" with { type: "json" };

export interface Department {
  code: string;
  name: string;
}

export interface Municipality extends Department {
  departmentCode: string;
}

export interface Catalog {
  departments: Department[];
  municipalities: Municipality[];
}

export const catalogVersion = "INE-2023-10-05";
export const catalogChecksum =
  "2617632c8e76a2179f279c0783b2ace10851a0e14f87e8c63c690ed26842f44a";

export function validateCatalog(data: Catalog): void {
  const departments = new Set<string>();
  const municipalities = new Set<string>();
  for (const item of data.departments) {
    if (
      !/^(0[1-9]|1[0-9]|2[0-2])$/.test(item.code) ||
      !item.name.trim() ||
      departments.has(item.code)
    ) {
      throw new Error("Departamento inválido o duplicado");
    }
    departments.add(item.code);
  }
  for (const item of data.municipalities) {
    if (
      !/^[0-9]{4}$/.test(item.code) ||
      !item.name.trim() ||
      !departments.has(item.departmentCode) ||
      !item.code.startsWith(item.departmentCode) ||
      municipalities.has(item.code)
    ) {
      throw new Error("Municipio inválido, duplicado o sin departamento");
    }
    municipalities.add(item.code);
  }
  if (departments.size !== 22 || municipalities.size !== 340) {
    throw new Error(
      "El catálogo debe contener 22 departamentos y 340 municipios",
    );
  }
}

export async function seedCatalog(runner: QueryRunner): Promise<void> {
  validateCatalog(catalog);
  const checksum = createHash("sha256")
    .update(JSON.stringify(catalog))
    .digest("hex");
  if (checksum !== catalogChecksum)
    throw new Error(`Checksum del catálogo ${catalogVersion} incorrecto`);

  await runner.query(
    `INSERT INTO siryaxis.department(code, name)
      SELECT code, name FROM jsonb_to_recordset($1::jsonb) AS row(code text, name text)
      ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name
      WHERE department.name IS DISTINCT FROM EXCLUDED.name`,
    [JSON.stringify(catalog.departments)],
  );
  await runner.query(
    `INSERT INTO siryaxis.municipality(code, name, department_code)
      SELECT code, name, "departmentCode"
      FROM jsonb_to_recordset($1::jsonb) AS row(code text, name text, "departmentCode" text)
      ON CONFLICT (code) DO UPDATE SET name=EXCLUDED.name
      WHERE municipality.name IS DISTINCT FROM EXCLUDED.name`,
    [JSON.stringify(catalog.municipalities)],
  );
}
