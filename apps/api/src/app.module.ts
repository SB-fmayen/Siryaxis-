import { Module } from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { DatabaseService } from "./database/database.service.js";
import { HealthController } from "./health.controller.js";

@Module({
  controllers: [AppController, HealthController],
  providers: [DatabaseService],
})
export class AppModule {}
