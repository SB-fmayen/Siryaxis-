import { test, expect } from "@jest/globals";
import { membershipState } from "../dist/membership.controller.js";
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
