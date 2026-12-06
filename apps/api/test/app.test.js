import { describe, it, beforeAll, afterAll } from "@jest/globals";
import { NestFactory } from "@nestjs/core";
import request from "supertest";
import { AppModule } from "../dist/app.module.js";
describe("API inicial", () => {
  let app;

  beforeAll(async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it("identifica el servicio", async () => {
    await request(app.getHttpServer())
      .get("/")
      .expect(200, { name: "Siryaxis" });
  });

  it("devuelve 404 para una ruta desconocida", async () => {
    await request(app.getHttpServer()).get("/unknown").expect(404);
  });
});
