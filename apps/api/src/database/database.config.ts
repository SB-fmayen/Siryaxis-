import type { DataSourceOptions } from "typeorm";
import { ClientAccounts1797768001000 } from "./migrations/1797768001000-client-accounts.js";
import { InitialSchema1797768000000 } from "./migrations/1797768000000-initial-schema.js";
import { Geography1797768002000 } from "./migrations/1797768002000-geography.js";

import { CatalogEditor1797768003000 } from "./migrations/1797768003000-catalog-editor.js";
import { ServiceCatalog1797768004000 } from "./migrations/1797768004000-service-catalog.js";
import { ProviderProfile1797768005000 } from "./migrations/1797768005000-provider-profile.js";
import { ProviderVerification1797768006000 } from "./migrations/1797768006000-provider-verification.js";
import { VerificationAppeals1797768007000 } from "./migrations/1797768007000-verification-appeals.js";

import { Membership1797768008000 } from "./migrations/1797768008000-membership.js";
import { SandboxReceipts1797768009000 } from "./migrations/1797768009000-sandbox-receipts.js";
import { ServiceRequests1797768010000 } from "./migrations/1797768010000-service-requests.js";
import { Quotes1797768011000 } from "./migrations/1797768011000-quotes.js";

import { Bookings1797768012000 } from "./migrations/1797768012000-bookings.js";

import { Communication1797768013000 } from "./migrations/1797768013000-communication.js";

type DatabaseRole = "app" | "owner";

export function databaseOptions(role: DatabaseRole): DataSourceOptions {
  const port = Number(process.env.DB_PORT ?? 5432);
  const passwordKey = role === "app" ? "DB_APP_PASSWORD" : "DB_OWNER_PASSWORD";
  const password = process.env[passwordKey];
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("DB_PORT debe ser un entero entre 1 y 65535");
  }
  if (!password || !/^[a-f0-9]{64}$/i.test(password)) {
    throw new Error(
      `${passwordKey} debe ser una clave hexadecimal de 64 caracteres`,
    );
  }
  if (process.env.DB_APP_PASSWORD === process.env.DB_OWNER_PASSWORD) {
    throw new Error(
      "Las credenciales de aplicación y propietario deben ser distintas",
    );
  }

  return {
    type: "postgres",
    host: "127.0.0.1",
    port,
    username: role === "app" ? "siryaxis_app" : "siryaxis_owner",
    password,
    database: "siryaxis",
    schema: "public",
    synchronize: false,
    migrationsRun: false,
    installExtensions: false,
    migrations: [
      InitialSchema1797768000000,
      ClientAccounts1797768001000,
      Geography1797768002000,
      CatalogEditor1797768003000,
      ServiceCatalog1797768004000,
      ProviderProfile1797768005000,
      ProviderVerification1797768006000,
      VerificationAppeals1797768007000,
      Membership1797768008000,
      SandboxReceipts1797768009000,
      ServiceRequests1797768010000,
      Quotes1797768011000,
      Bookings1797768012000,
      Communication1797768013000,
    ],
    migrationsTransactionMode: "all",
    connectTimeoutMS: 2000,
    poolSize: 5,
    logging: false,
    poolErrorHandler: () => console.warn("Conexión PostgreSQL interrumpida"),
    extra: { statement_timeout: 5000, query_timeout: 6000 },
  };
}
