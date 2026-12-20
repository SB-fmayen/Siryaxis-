import { writeFile } from "node:fs/promises";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { createOpenApiDocument } from "./openapi.js";

const app = await NestFactory.create(AppModule, {
  logger: false,
  abortOnError: false,
});
try {
  const document = createOpenApiDocument(app);
  await writeFile(
    new URL("../../../packages/api-contract/openapi.json", import.meta.url),
    `${JSON.stringify(document, null, 2)}\n`,
  );
} finally {
  await app.close();
}
