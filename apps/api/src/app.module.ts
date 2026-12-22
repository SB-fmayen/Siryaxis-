import { Module } from "@nestjs/common";
import { AuthController } from "./auth/auth.controller.js";
import { AccountsService } from "./auth/accounts.service.js";
import { IdentityService } from "./auth/identity.service.js";
import { AppController } from "./app.controller.js";
import { DatabaseService } from "./database/database.service.js";
import { HealthController } from "./health.controller.js";

@Module({
  controllers: [AppController, HealthController, AuthController],
  providers: [DatabaseService, AccountsService, IdentityService],
})
export class AppModule {}
