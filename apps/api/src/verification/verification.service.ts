import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { DecodedIdToken } from "firebase-admin/auth";
import type { EntityManager } from "typeorm";
import { AccountsService } from "../auth/accounts.service.js";
import { DatabaseService } from "../database/database.service.js";
import {
  effectiveStatus,
  requireTransition,
  type VerificationDecision,
  type VerificationState,
} from "./verification-state.js";

export const consentVersion = "verificacion-demo-v1";
export const sample =
  "SIRYAXIS QA\nFicha ficticia de verificacion. Sin datos personales.\n";
export const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface CaseRow extends VerificationState {
  id: string;
  reason: string | null;
  reviewer: string | null;
  createdAt: Date;
}
const columns = `c.id,c.status,c.reason,c.reviewer_uid AS reviewer,c.created_at AS "createdAt",c.expires_at AS "expiresAt"`;
function summary(row: CaseRow, now: Date) {
  return {
    id: row.id,
    status: effectiveStatus(row, now),
    reason: row.reason,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
  };
}
type User = DecodedIdToken | undefined;

interface AppealRow {
  id: string;
  caseId: string;
  adverse: string;
  reason: string;
  resolutionReason: string | null;
  deadline: Date;
  state:
    | "disponible"
    | "plazo_cerrado"
    | "abierta"
    | "en_revision"
    | "confirmada"
    | "rectificada";
  expiresAt: Date | null;
}
const appealColumns = `a.id,a.case_id AS "caseId",a.adverse,a.reason,a.resolution_reason AS "resolutionReason",a.deadline,a.expires_at AS "expiresAt",
  CASE WHEN a.outcome IS NOT NULL THEN a.outcome WHEN a.reviewer IS NOT NULL THEN 'en_revision'
  WHEN a.opened_at IS NOT NULL THEN 'abierta' WHEN a.deadline>clock_timestamp() THEN 'disponible' ELSE 'plazo_cerrado' END AS state`;
const appealFrom = `FROM siryaxis.verification_appeal a JOIN siryaxis.verification_case c ON c.id=a.case_id
  JOIN siryaxis.provider_profile p ON p.id=c.provider_id`;

@Injectable()
export class VerificationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
  ) {}

  private async transaction<T>(
    user: User,
    reviewer: boolean,
    work: (db: EntityManager, user: DecodedIdToken) => Promise<T>,
  ) {
    if (!user) throw new ForbiddenException();
    try {
      const source = await this.database.connect();
      return await source.transaction(async (db) => {
        if (reviewer) await this.accounts.requireVerificationReviewer(user, db);
        else await this.accounts.requireActive(user, db);
        return work(db, user);
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException("Verificación no disponible");
    }
  }

  private async audit(
    db: EntityManager,
    uid: string,
    id: string | null,
    action: string,
    reason: string | null = null,
  ) {
    await db.query(
      "INSERT INTO siryaxis.verification_audit(actor_uid,case_id,action,reason) VALUES($1,$2,$3,$4)",
      [uid, id, action, reason],
    );
  }

  current(user: User) {
    return this.transaction(user, false, async (db, actor) => {
      const [row] = await db.query<CaseRow[]>(
        `SELECT ${columns} FROM siryaxis.verification_case c JOIN siryaxis.provider_profile p ON p.id=c.provider_id WHERE p.owner_uid=$1 ORDER BY c.created_at DESC,c.id DESC LIMIT 1`,
        [actor.uid],
      );
      await this.audit(db, actor.uid, row?.id ?? null, "consulta_titular");
      return row ? summary(row, new Date()) : null;
    });
  }

  appeals(user: User, reviewer: boolean, after?: string) {
    if (
      after !== undefined &&
      (typeof after !== "string" || !uuidPattern.test(after))
    )
      throw new BadRequestException("Cursor inválido");
    return this.transaction(user, reviewer, async (db, actor) => {
      const scope = reviewer
        ? "p.owner_uid<>$1 AND a.original_reviewer<>$1 AND a.opened_at IS NOT NULL AND a.outcome IS NULL AND (a.reviewer IS NULL OR a.reviewer=$1)"
        : "p.owner_uid=$1";
      const rows = await db.query<AppealRow[]>(
        `SELECT ${appealColumns} ${appealFrom} WHERE ${scope} AND ($2::uuid IS NULL OR a.id>$2) ORDER BY a.id LIMIT 26`,
        [actor.uid, after ?? null],
      );
      const items = rows.slice(0, 25);
      await this.audit(
        db,
        actor.uid,
        null,
        reviewer ? "bandeja_apelaciones" : "mis_apelaciones",
      );
      if (items.length)
        await db.query(
          "INSERT INTO siryaxis.verification_audit(actor_uid,case_id,action) SELECT $1,id,'consulta_resumen_apelacion' FROM unnest($2::uuid[]) id",
          [actor.uid, items.map((row) => row.caseId)],
        );
      return { items, next: rows.length > 25 ? items[24].id : null };
    });
  }

  openAppeal(user: User, id: string) {
    return this.transaction(user, false, async (db, actor) => {
      const [row] = await db.query<AppealRow[]>(
        `SELECT ${appealColumns} ${appealFrom} WHERE a.id=$1 AND p.owner_uid=$2 FOR UPDATE OF a`,
        [id, actor.uid],
      );
      if (!row) throw new NotFoundException();
      if (row.state === "plazo_cerrado")
        throw new ConflictException("Venció el plazo para apelar");
      if (row.state === "disponible") {
        const changed = await db.query<{ id: string }[]>(
          `WITH changed AS (UPDATE siryaxis.verification_appeal SET opened_at=clock_timestamp() WHERE id=$1 AND deadline>clock_timestamp() RETURNING id) SELECT id FROM changed`,
          [id],
        );
        if (!changed.length)
          throw new ConflictException("Venció el plazo para apelar");
        await this.audit(db, actor.uid, row.caseId, "apelacion_presentada");
      }
    });
  }

  readAppeal(user: User, id: string) {
    return this.transaction(user, true, async (db, actor) => {
      const [row] = await db.query<(AppealRow & { content: Buffer | null })[]>(
        `SELECT ${appealColumns},e.content ${appealFrom}
        LEFT JOIN siryaxis.verification_evidence e ON e.case_id=c.id
        WHERE a.id=$1 AND a.opened_at IS NOT NULL AND a.outcome IS NULL AND p.owner_uid<>$2 AND a.original_reviewer<>$2
          AND (a.reviewer IS NULL OR a.reviewer=$2) FOR UPDATE OF a`,
        [id, actor.uid],
      );
      if (!row) throw new NotFoundException();
      await db.query(
        "UPDATE siryaxis.verification_appeal SET reviewer=$2 WHERE id=$1",
        [id, actor.uid],
      );
      await this.audit(
        db,
        actor.uid,
        row.caseId,
        row.content ? "lectura_ficha_apelacion" : "lectura_dictamen_sin_ficha",
      );
      return {
        reason: row.reason,
        evidence: row.content?.toString("utf8") ?? null,
      };
    });
  }

  resolveAppeal(user: User, id: string, decision: VerificationDecision) {
    if (decision.status !== "aprobado" && decision.status !== "rechazado")
      throw new BadRequestException("Resolución inválida");
    const outcome =
      decision.status === "aprobado" ? "rectificada" : "confirmada";
    return this.transaction(user, true, async (db, actor) => {
      // El alta de expedientes también bloquea primero el perfil. Una rectificación histórica
      // conserva la decisión y deja vigente el expediente más reciente.
      const [profile] = await db.query<{ id: string }[]>(
        `SELECT p.id ${appealFrom} WHERE a.id=$1 AND p.owner_uid<>$2 AND a.original_reviewer<>$2 AND a.reviewer=$2 FOR UPDATE OF p`,
        [id, actor.uid],
      );
      if (!profile) throw new NotFoundException();
      const [row] = await db.query<AppealRow[]>(
        `SELECT ${appealColumns} ${appealFrom} WHERE a.id=$1 FOR UPDATE OF a,c`,
        [id],
      );
      if (
        row.state === outcome &&
        row.resolutionReason === decision.reason &&
        row.expiresAt?.getTime() === decision.expiresAt?.getTime()
      )
        return;
      if (row.state !== "en_revision")
        throw new ConflictException("La apelación ya se resolvió");
      if (decision.expiresAt && decision.expiresAt <= new Date())
        throw new BadRequestException("El vencimiento debe ser futuro");
      const [latest] = await db.query<{ id: string }[]>(
        "SELECT id FROM siryaxis.verification_case WHERE provider_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1",
        [profile.id],
      );
      if (outcome === "rectificada" && latest.id === row.caseId) {
        await db.query(
          "UPDATE siryaxis.verification_case SET status='aprobado',reason=$2,reviewer_uid=$3,expires_at=$4 WHERE id=$1",
          [row.caseId, decision.reason, actor.uid, decision.expiresAt],
        );
      }
      await db.query(
        "UPDATE siryaxis.verification_appeal SET outcome=$2,resolution_reason=$3,expires_at=$4,resolved_at=clock_timestamp() WHERE id=$1",
        [id, outcome, decision.reason, decision.expiresAt],
      );
      await this.audit(
        db,
        actor.uid,
        row.caseId,
        "apelacion_" + outcome,
        decision.reason,
      );
    });
  }

  submit(
    user: User,
    fields: Record<string, unknown>,
    file?: { buffer: Buffer; mimetype: string },
  ) {
    const content = Buffer.from(sample);
    if (
      !file ||
      file.mimetype !== "text/plain" ||
      !file.buffer.equals(content) ||
      Object.keys(fields).length !== 2 ||
      fields.consentVersion !== consentVersion ||
      typeof fields.requestId !== "string" ||
      !uuidPattern.test(fields.requestId)
    )
      throw new BadRequestException(
        "Usa la ficha sintética y acepta la revisión de prueba",
      );
    return this.transaction(user, false, async (db, actor) => {
      if (
        actor.email_verified !== true ||
        !/^\+502\d{8}$/.test(actor.phone_number ?? "")
      )
        throw new ForbiddenException(
          "Verifica los contactos de la cuenta de prueba",
        );
      const [profile] = await db.query<{ id: string }[]>(
        "SELECT id FROM siryaxis.provider_profile WHERE owner_uid=$1 FOR UPDATE",
        [actor.uid],
      );
      if (!profile)
        throw new ConflictException("Completa primero el perfil de proveedor");
      const [existing] = await db.query<CaseRow[]>(
        `SELECT ${columns} FROM siryaxis.verification_case c WHERE provider_id=$1 AND request_id=$2`,
        [profile.id, fields.requestId],
      );
      if (existing) {
        await this.audit(db, actor.uid, existing.id, "reintento_envio");
        return summary(existing, new Date());
      }
      const [latest] = await db.query<CaseRow[]>(
        `SELECT ${columns} FROM siryaxis.verification_case c WHERE provider_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1 FOR UPDATE`,
        [profile.id],
      );
      if (
        latest &&
        !["rechazado", "revocado", "expirado"].includes(
          effectiveStatus(latest, new Date()),
        )
      )
        throw new ConflictException(
          "Ya hay una verificación abierta o vigente",
        );
      const [row] = await db.query<CaseRow[]>(
        `INSERT INTO siryaxis.verification_case AS c(provider_id,request_id,consent_version) VALUES($1,$2,$3) RETURNING ${columns}`,
        [profile.id, fields.requestId, consentVersion],
      );
      await db.query(
        "INSERT INTO siryaxis.verification_evidence(case_id,content) VALUES($1,$2)",
        [row.id, content],
      );
      await this.audit(db, actor.uid, row.id, "envio");
      return summary(row, new Date());
    });
  }

  queue(user: User, after?: string) {
    if (
      after !== undefined &&
      (typeof after !== "string" || !uuidPattern.test(after))
    )
      throw new BadRequestException("Cursor inválido");
    return this.transaction(user, true, async (db, actor) => {
      const rows = await db.query<CaseRow[]>(
        `SELECT ${columns} FROM siryaxis.verification_case c JOIN siryaxis.provider_profile p ON p.id=c.provider_id
        WHERE p.owner_uid<>$1 AND (c.status='pendiente' OR (c.reviewer_uid=$1 AND (c.status='en_revision' OR (c.status='aprobado' AND c.expires_at>clock_timestamp()))))
        AND ($2::uuid IS NULL OR c.id>$2) ORDER BY c.id LIMIT 26`,
        [actor.uid, after ?? null],
      );
      const page = rows.slice(0, 25);
      await this.audit(db, actor.uid, null, "consulta_bandeja");
      if (page.length)
        await db.query(
          "INSERT INTO siryaxis.verification_audit(actor_uid,case_id,action) SELECT $1,id,'consulta_resumen' FROM unnest($2::uuid[]) AS id",
          [actor.uid, page.map((row) => row.id)],
        );
      return {
        items: page.map((row) => summary(row, new Date())),
        next: rows.length > 25 ? page[24].id : null,
      };
    });
  }

  async evidence(user: User, id: string) {
    const content = await this.transaction(user, true, async (db, actor) => {
      const [row] = await db.query<{ content: Buffer }[]>(
        `SELECT e.content FROM siryaxis.verification_evidence e JOIN siryaxis.verification_case c ON c.id=e.case_id JOIN siryaxis.provider_profile p ON p.id=c.provider_id
        WHERE c.id=$1 AND p.owner_uid<>$2 AND c.reviewer_uid=$2 AND c.status='en_revision' FOR SHARE OF c`,
        [id, actor.uid],
      );
      await this.audit(
        db,
        actor.uid,
        row ? id : null,
        row ? "lectura_ficha" : "lectura_denegada",
      );
      return row?.content;
    });
    if (!content) throw new NotFoundException();
    return content;
  }

  decide(user: User, id: string, decision: VerificationDecision) {
    return this.transaction(user, true, async (db, actor) => {
      const [row] = await db.query<CaseRow[]>(
        `SELECT ${columns} FROM siryaxis.verification_case c JOIN siryaxis.provider_profile p ON p.id=c.provider_id
        WHERE c.id=$1 AND p.owner_uid<>$2 AND (c.reviewer_uid IS NULL OR c.reviewer_uid=$2) FOR UPDATE OF c`,
        [id, actor.uid],
      );
      if (!row) throw new NotFoundException();
      const now = new Date();
      if (
        effectiveStatus(row, now) === decision.status &&
        row.reason === decision.reason &&
        row.expiresAt?.getTime() === decision.expiresAt?.getTime()
      ) {
        await this.audit(db, actor.uid, id, "consulta_decision_previa");
        return summary(row, now);
      }
      requireTransition(row, decision, now);
      if (row.status === "en_revision") {
        const [opened] = await db.query(
          "SELECT 1 FROM siryaxis.verification_audit WHERE case_id=$1 AND actor_uid=$2 AND action='lectura_ficha' LIMIT 1",
          [id, actor.uid],
        );
        if (!opened)
          throw new ConflictException("Consulta la ficha antes de resolver");
      }
      await db.query(
        "UPDATE siryaxis.verification_case SET reviewer_uid=$2,status=$3,reason=$4,expires_at=$5 WHERE id=$1",
        [id, actor.uid, decision.status, decision.reason, decision.expiresAt],
      );
      await this.audit(db, actor.uid, id, decision.status, decision.reason);
      if (decision.status === "rechazado" || decision.status === "revocado") {
        await db.query(
          "INSERT INTO siryaxis.verification_appeal(case_id,adverse,reason,original_reviewer) VALUES($1,$2,$3,$4)",
          [id, decision.status, decision.reason, actor.uid],
        );
      }
      return summary({ ...row, ...decision }, now);
    });
  }
}
