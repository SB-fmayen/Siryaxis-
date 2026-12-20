import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

export function createOpenApiDocument(app: INestApplication) {
  return SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle("Siryaxis API").setVersion("1.0.0").build(),
  );
}

export function configureOpenApi(app: INestApplication): void {
  if (process.env.NODE_ENV === "development") {
    SwaggerModule.setup("docs", app, createOpenApiDocument(app), {
      jsonDocumentUrl: "docs/openapi.json",
    });
  }
}
