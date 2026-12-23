import { BadRequestException, ConflictException } from "@nestjs/common";

export type StoredStatus =
  "pendiente" | "en_revision" | "aprobado" | "rechazado" | "revocado";
export type VerificationStatus = StoredStatus | "expirado";

export interface VerificationState {
  status: StoredStatus;
  expiresAt: Date | null;
}

export function effectiveStatus(
  state: VerificationState,
  now: Date,
): VerificationStatus {
  if (
    state.status === "aprobado" &&
    (!state.expiresAt || state.expiresAt.getTime() <= now.getTime())
  ) {
    return "expirado";
  }
  return state.status;
}

// Motivos cerrados del piloto para evitar guardar texto libre con datos personales.
const reasons = {
  en_revision: ["inicio_revision"],
  aprobado: ["evidencia_demo_conforme"],
  rechazado: ["evidencia_demo_incompleta", "evidencia_demo_inconsistente"],
  revocado: ["revision_posterior_inconsistente"],
} as const;

type DecisionStatus = keyof typeof reasons;
export interface VerificationDecision {
  status: DecisionStatus;
  reason: string;
  expiresAt: Date | null;
}

export function parseDecision(body: unknown): VerificationDecision {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new BadRequestException("Decisión inválida");
  const input = body as Record<string, unknown>;
  const { status, reason, expiresAt } = input;
  if (
    Object.keys(input).some(
      (key) => !["status", "reason", "expiresAt"].includes(key),
    ) ||
    typeof status !== "string" ||
    !Object.hasOwn(reasons, status) ||
    typeof reason !== "string"
  )
    throw new BadRequestException("Decisión inválida");
  const decision = status as DecisionStatus;
  const allowedReasons: readonly string[] = reasons[decision];
  if (!allowedReasons.includes(reason))
    throw new BadRequestException("Selecciona un motivo válido");

  if (decision !== "aprobado") {
    if (expiresAt !== undefined)
      throw new BadRequestException("Vencimiento inesperado");
    return { status: decision, reason, expiresAt: null };
  }
  if (
    typeof expiresAt !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(expiresAt)
  )
    throw new BadRequestException("Se requiere un vencimiento UTC");
  const expiration = new Date(expiresAt);
  if (
    !Number.isFinite(expiration.getTime()) ||
    expiration.toISOString() !== expiresAt
  )
    throw new BadRequestException("Fecha de vencimiento inválida");
  return { status: decision, reason, expiresAt: expiration };
}

export function requireTransition(
  current: VerificationState,
  decision: VerificationDecision,
  now: Date,
): void {
  const from = effectiveStatus(current, now);
  const required: Record<DecisionStatus, VerificationStatus> = {
    en_revision: "pendiente",
    aprobado: "en_revision",
    rechazado: "en_revision",
    revocado: "aprobado",
  };
  if (from !== required[decision.status])
    throw new ConflictException("El estado del expediente ha cambiado");
  if (decision.expiresAt && decision.expiresAt <= now)
    throw new BadRequestException("El vencimiento debe ser futuro");
}
