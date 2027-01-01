import { Module } from "@nestjs/common";
import { CommunicationController } from "./communication/communication.controller.js";
import { NotificationOutbox } from "./communication/notification-outbox.js";
import { BookingsController } from "./bookings.controller.js";
import { RequestsController } from "./requests.controller.js";
import { QuotesController } from "./quotes.controller.js";
import { DirectoryController } from "./directory.controller.js";
import { MembershipController } from "./membership.controller.js";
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
import { AppealsController } from "./verification/appeals.controller.js";
import { EvidenceRetention } from "./verification/evidence-retention.js";

@Module({
  controllers: [
    AppController,
    RequestsController,
    QuotesController,
    BookingsController,
    CommunicationController,
    DirectoryController,
    MembershipController,
    HealthController,
    AuthController,
    GeographyController,
    CatalogController,
    CatalogAdminController,
    ProviderController,
    VerificationController,
    AppealsController,
  ],
  providers: [
    CatalogEditorGuard,
    ProviderGuard,
    ProviderService,
    VerificationService,
    EvidenceRetention,
    NotificationOutbox,
    CatalogService,
    DatabaseService,
    AccountsService,
    IdentityService,
    GeographyService,
  ],
})
export class AppModule {}
