import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { NotificationOutbox } from "../dist/communication/notification-outbox.js";

describe("Entrega de avisos del piloto local", () => {
  let worker;
  afterEach(async () => {
    await worker?.onModuleDestroy();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function start(query) {
    jest.useFakeTimers();
    jest.replaceProperty(process, "env", {
      ...process.env,
      NODE_ENV: "development",
      FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
      GCLOUD_PROJECT: "demo-siryaxis",
      GOOGLE_CLOUD_PROJECT: "demo-siryaxis",
    });
    worker = new NotificationOutbox({ connect: async () => ({ query }) });
    worker.onApplicationBootstrap();
  }

  it("espacia los reintentos después de fallos y recupera el ritmo al entregar", async () => {
    const query = jest
      .fn()
      .mockRejectedValueOnce(new Error("QA"))
      .mockRejectedValueOnce(new Error("QA"))
      .mockResolvedValue([{ count: 1 }]);
    start(query);
    await jest.advanceTimersByTimeAsync(0);
    expect(query).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(2000);
    expect(query).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(3999);
    expect(query).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1);
    expect(query).toHaveBeenCalledTimes(3);
    await jest.advanceTimersByTimeAsync(2000);
    expect(query).toHaveBeenCalledTimes(4);
    await worker.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(60000);
    expect(query).toHaveBeenCalledTimes(4);
  });

  it("espera la entrega activa al cerrar y evita procesar lotes superpuestos", async () => {
    let finish;
    const query = jest.fn(
      () =>
        new Promise((done) => {
          finish = done;
        }),
    );
    start(query);
    await jest.advanceTimersByTimeAsync(60000);
    const stopped = worker.onModuleDestroy();
    expect(query).toHaveBeenCalledTimes(1);
    finish([{ count: 50 }]);
    await stopped;
    await jest.advanceTimersByTimeAsync(60000);
    expect(query).toHaveBeenCalledTimes(1);
  });
});
