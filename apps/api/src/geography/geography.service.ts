import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { DatabaseService } from "../database/database.service.js";
import type { Department, Municipality } from "./catalog.js";

@Injectable()
export class GeographyService {
  constructor(private readonly database: DatabaseService) {}

  private async query<T>(sql: string, parameters: string[] = []): Promise<T> {
    try {
      const db = await this.database.connect();
      return await db.query<T>(sql, parameters);
    } catch {
      throw new ServiceUnavailableException(
        "Catálogo territorial no disponible",
      );
    }
  }

  departments(): Promise<Department[]> {
    return this.query(
      "SELECT code, name FROM siryaxis.department ORDER BY code",
    );
  }

  municipalities(departmentCode?: string): Promise<Municipality[]> {
    const sql =
      'SELECT code, name, department_code AS "departmentCode" FROM siryaxis.municipality';
    return departmentCode === undefined
      ? this.query(sql + " ORDER BY code")
      : this.query(sql + " WHERE department_code=$1 ORDER BY code", [
          departmentCode,
        ]);
  }
}
