import { describe, expect, it } from "@jest/globals";
import {
  effectiveStatus,
  parseDecision,
  requireTransition,
} from "../dist/verification/verification-state.js";

const now = new Date("2030-06-01T00:00:00.000Z");
const future = new Date(now.getTime() + 1);
const approve = {
  status: "aprobado",
  reason: "evidencia_demo_conforme",
  expiresAt: future.toISOString(),
};
const reject = { status: "rechazado", reason: "evidencia_demo_incompleta" };
const start = { status: "en_revision", reason: "inicio_revision" };
const revoke = {
  status: "revocado",
  reason: "revision_posterior_inconsistente",
};

describe("Verificación del proveedor sintético", () => {
  it("vence exactamente en el instante registrado", () => {
    const state = { status: "aprobado", expiresAt: future };
    expect(effectiveStatus(state, now)).toBe("aprobado");
    expect(effectiveStatus(state, future)).toBe("expirado");
    expect(effectiveStatus(state, new Date(future.getTime() + 1))).toBe(
      "expirado",
    );
    expect(effectiveStatus({ ...state, expiresAt: null }, now)).toBe(
      "expirado",
    );
  });

  it("exige pasar por revisión antes de aprobar o rechazar", () => {
    const allowed = {
      pendiente: [start],
      en_revision: [approve, reject],
      aprobado: [revoke],
      rechazado: [],
      revocado: [],
    };
    for (const [status, choices] of Object.entries(allowed)) {
      for (const input of [start, approve, reject, revoke]) {
        const change = () =>
          requireTransition(
            { status, expiresAt: status === "aprobado" ? future : null },
            parseDecision(input),
            now,
          );
        if (choices.includes(input)) expect(change).not.toThrow();
        else expect(change).toThrow(/estado/);
      }
    }
  });

  it("rechaza una aprobación ya vencida y la revocación de una verificación expirada", () => {
    expect(() =>
      requireTransition(
        { status: "en_revision", expiresAt: null },
        parseDecision(approve),
        future,
      ),
    ).toThrow(/futuro/);
    expect(() =>
      requireTransition(
        { status: "aprobado", expiresAt: future },
        parseDecision(revoke),
        future,
      ),
    ).toThrow(/estado/);
  });

  it("valida motivo, fecha y campos permitidos", () => {
    for (const input of [
      null,
      [],
      {},
      { ...reject, reason: "texto libre" },
      { ...reject, expiresAt: null },
      { ...approve, reason: reject.reason },
      { ...approve, status: "constructor" },
      { ...approve, expiresAt: undefined },
      { ...approve, expiresAt: "2030-02-31T00:00:00.000Z" },
      { ...approve, owner_uid: "demo" },
    ])
      expect(() => parseDecision(input)).toThrow();
  });
});
