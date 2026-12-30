import {
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from "@nestjs/common";
import { pilotEnabled } from "../auth/identity.service.js";
import { DatabaseService } from "../database/database.service.js";

@Injectable()
export class EvidenceRetention
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private timer?: NodeJS.Timeout;
  private stopped = false;
  constructor(private readonly database: DatabaseService) {}
  onApplicationBootstrap() {
    if (process.env.NODE_ENV === "development" && pilotEnabled())
      this.schedule(0);
  }
  private schedule(ms: number) {
    this.timer = setTimeout(() => void this.run(), ms);
    this.timer.unref();
  }
  private async run() {
    let delay = 3600000;
    try {
      const db = await this.database.connect();
      const [row] = await db.query<{ count: number }[]>(
        "SELECT siryaxis.purge_demo_evidence() AS count",
      );
      if (row.count === 100) delay = 1000;
    } catch {
      console.warn("Retención de fichas del piloto pendiente de reintento");
      delay = 60000;
    } finally {
      if (!this.stopped) this.schedule(delay);
    }
  }
  onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
  }
}
