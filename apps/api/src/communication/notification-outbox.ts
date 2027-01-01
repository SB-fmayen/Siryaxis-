import {
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from "@nestjs/common";
import { pilotEnabled } from "../auth/identity.service.js";
import { DatabaseService } from "../database/database.service.js";

const batchSize = 50;
const pollMs = 2000;
const maxRetryMs = 60000;

@Injectable()
export class NotificationOutbox
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private timer?: NodeJS.Timeout;
  private stopped = false;
  private running?: Promise<void>;
  private retryMs = pollMs;

  constructor(private readonly database: DatabaseService) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === "development" && pilotEnabled())
      this.schedule(0);
  }

  // In the local pilot, delivery makes the existing record visible in the inbox.
  async deliverBatch(): Promise<number> {
    const db = await this.database.connect();
    const [result] = await db.query<{ count: number }[]>(
      `WITH pending AS (
      SELECT id FROM siryaxis.notification_outbox WHERE delivered_at IS NULL
      ORDER BY id LIMIT $1 FOR UPDATE SKIP LOCKED
    ), delivered AS (
      UPDATE siryaxis.notification_outbox n SET delivered_at=statement_timestamp()
      FROM pending WHERE n.id=pending.id AND n.delivered_at IS NULL RETURNING n.id
    ) SELECT count(*)::integer AS count FROM delivered`,
      [batchSize],
    );
    return result.count;
  }

  private schedule(ms: number) {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.running = this.tick();
    }, ms);
    this.timer.unref();
  }

  private async tick() {
    let delay = pollMs;
    try {
      const count = await this.deliverBatch();
      if (count === batchSize) delay = 0;
      this.retryMs = pollMs;
    } catch {
      delay = this.retryMs;
      this.retryMs = Math.min(maxRetryMs, delay * 2);
    } finally {
      this.schedule(delay);
    }
  }

  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }
}
