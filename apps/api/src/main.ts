import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { configureOpenApi } from "./openapi.js";

async function bootstrap() {
  const port = Number(process.env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT debe ser un entero entre 1 y 65535");
  }
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  configureOpenApi(app);
  await app.listen(port, "127.0.0.1");
}

void bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
