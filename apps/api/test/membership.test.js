import { test, expect } from "@jest/globals";
import { membershipState } from "../dist/membership.controller.js";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { simulateReceipt, verifyReceipt } from "../dist/sandbox-payments.js";

test("el comprobante verifica firma, titular, solicitud, devolución, importe y moneda", () => {
  const order = {
    providerId: randomUUID(),
    requestId: randomUUID(),
    refundOf: null,
  };
  const delivered = simulateReceipt(order);
  const receipt = verifyReceipt(order, delivered);
  expect(receipt.amountCentavos).toBe(5000);
  expect(() =>
    verifyReceipt(order, { ...delivered, signature: Buffer.alloc(0) }),
  ).toThrow();
  expect(() =>
    verifyReceipt(order, { ...delivered, payload: delivered.payload + " " }),
  ).toThrow();
  const key = randomBytes(32);
  for (const change of [
    { currency: "USD" },
    { amountCentavos: 1 },
    { providerId: randomUUID() },
    { requestId: randomUUID() },
    { refundOf: randomUUID() },
  ]) {
    const payload = JSON.stringify({ ...receipt, ...change });
    const signature = createHmac("sha256", key).update(payload).digest();
    expect(() => verifyReceipt(order, { payload, signature }, key)).toThrow();
  }
});
test("el derecho excluye el instante de vencimiento y avisa a siete días y un día", () => {
  const day = 86400000;
  const row = {
    action: "mes",
    starts_at: new Date(0),
    ends_at: new Date(31 * day),
    seq: "1",
  };
  const read = (left) => membershipState(row, new Date(31 * day - left), true);
  expect(read(7 * day + 1).notice).toBe("");
  expect(read(7 * day).notice).toContain("7 días");
  expect(read(day).notice).toContain("24 horas");
  expect(read(1).eligible).toBe(true);
  expect(read(0).eligible).toBe(false);
  expect(read(-1).status).toBe("vencida");
});
