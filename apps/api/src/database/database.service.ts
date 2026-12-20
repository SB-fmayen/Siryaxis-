import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { DataSource } from "typeorm";
import { databaseOptions } from "./database.config.js";

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly dataSource = new DataSource(databaseOptions("app"));
  private connecting?: Promise<DataSource>;

  async isReady(): Promise<boolean> {
    try {
      const db = await this.connect();
      const rows: { ready: boolean }[] = await db.query(`
        SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis')
          AND COALESCE(has_schema_privilege(current_user,
            to_regnamespace('siryaxis'), 'USAGE'), false) AS ready
      `);
      return rows[0]?.ready === true;
    } catch {
      return false;
    }
  }

  private async connect(): Promise<DataSource> {
    if (this.connecting) return this.connecting;
    if (this.dataSource.isInitialized) return this.dataSource;
    this.connecting = this.dataSource.initialize().finally(() => {
      this.connecting = undefined;
    });
    return this.connecting;
  }

  async onModuleDestroy(): Promise<void> {
    await this.connecting?.catch(() => undefined);
    if (this.dataSource.isInitialized) await this.dataSource.destroy();
  }
}
