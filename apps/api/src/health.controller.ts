import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import {
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from "@nestjs/swagger";
import { DatabaseService } from "./database/database.service.js";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(private readonly db: DatabaseService) {}

  @Get("live")
  @ApiOkResponse({
    schema: {
      type: "object",
      properties: { status: { type: "string", enum: ["ok"] } },
      required: ["status"],
    },
  })
  live() {
    return { status: "ok" };
  }

  @Get("ready")
  @ApiOkResponse({
    schema: {
      type: "object",
      properties: { status: { type: "string", enum: ["ready"] } },
      required: ["status"],
    },
  })
  @ApiServiceUnavailableResponse({
    schema: {
      type: "object",
      properties: { status: { type: "string", enum: ["unavailable"] } },
      required: ["status"],
    },
  })
  async ready() {
    if (!(await this.db.isReady())) {
      throw new ServiceUnavailableException({ status: "unavailable" });
    }
    return { status: "ready" };
  }
}
