import { Module } from "@nestjs/common";
import { AuthController } from "./auth/auth.controller.js";
import { AccountsService } from "./auth/accounts.service.js";
import { IdentityService } from "./auth/identity.service.js";
import { AppController } from "./app.controller.js";
import { DatabaseService } from "./database/database.service.js";
import { HealthController } from "./health.controller.js";
import { GeographyController } from "./geography/geography.controller.js";
import { GeographyService } from "./geography/geography.service.js";

import { CatalogEditorGuard } from "./auth/catalog-editor.guard.js";
import {
  CatalogController,
  CatalogAdminController,
} from "./catalog/catalog.controller.js";
import { CatalogService } from "./catalog/catalog.service.js";
import { ProviderController } from "./provider/provider.controller.js";
import { ProviderService } from "./provider/provider.service.js";
import { ProviderGuard } from "./provider/provider.guard.js";
import { VerificationController } from "./verification/verification.controller.js";
import { VerificationService } from "./verification/verification.service.js";

@Module({
  controllers: [
    AppController,
    HealthController,
    AuthController,
    GeographyController,
    CatalogController,
    CatalogAdminController,
    ProviderController,
    VerificationController,
  ],
  providers: [
    CatalogEditorGuard,
    ProviderGuard,
    ProviderService,
    VerificationService,
    CatalogService,
    DatabaseService,
    AccountsService,
    IdentityService,
    GeographyService,
  ],
})
export class AppModule {}
