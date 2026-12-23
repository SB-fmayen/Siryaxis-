import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { configureOpenApi } from "./openapi.js";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { fileURLToPath } from "node:url";
import { pilotEnabled } from "./auth/identity.service.js";

async function bootstrap() {
  const port = Number(process.env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT debe ser un entero entre 1 y 65535");
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  if (pilotEnabled()) {
    app.useStaticAssets(fileURLToPath(new URL("../pilot/", import.meta.url)), {
      prefix: "/piloto/",
      setHeaders(response) {
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("Referrer-Policy", "no-referrer");
        response.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self' http://127.0.0.1:9099; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        );
      },
    });
  }
  app.enableShutdownHooks();
  configureOpenApi(app);
  await app.listen(port, "127.0.0.1");
}

void bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
