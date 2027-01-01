import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  HttpException,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiProperty,
  ApiTags,
  OmitType,
} from "@nestjs/swagger";
import type { EntityManager } from "typeorm";
import { AccountsService } from "./auth/accounts.service.js";
import { COOKIE } from "./auth/credentials.js";
import { pilotEnabled } from "./auth/identity.service.js";
import { DatabaseService } from "./database/database.service.js";
import {
  ProviderGuard,
  type ProviderRequest,
} from "./provider/provider.guard.js";
import { uuidPattern } from "./verification/verification.service.js";

class QuoteInput {
  @ApiProperty({ format: "uuid" }) operationId!: string;
  @ApiProperty({ enum: ["GTQ"] }) currency!: string;
  @ApiProperty({ minimum: 1, maximum: 10000000, type: "integer" })
  labor!: number;
  @ApiProperty({ minimum: 0, maximum: 10000000, type: "integer" })
  materials!: number;
  @ApiProperty({ minimum: 0, maximum: 10000000, type: "integer" })
  travel!: number;
  @ApiProperty({ minimum: 0, maximum: 10000000, type: "integer" })
  taxes!: number;
  @ApiProperty({ minLength: 5, maxLength: 400 }) conditions!: string;
  @ApiProperty({ format: "date-time" }) expiresAt!: string;
}
class Quote extends OmitType(QuoteInput, ["operationId"] as const) {
  @ApiProperty() id!: string;
  @ApiProperty() requestId!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() service!: string;
  @ApiProperty() municipality!: string;
  @ApiProperty({ type: "integer" }) total!: number;
  @ApiProperty() issuedAt!: Date;
  @ApiProperty() scheduledAt!: Date;
  @ApiProperty({
    enum: [
      "vigente",
      "vencida",
      "retirada",
      "no_disponible",
      "aceptada",
      "cerrada",
    ],
  })
  status!: string;
  @ApiProperty() comparable!: boolean;
}
export function validateQuote(body: unknown) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 8
  )
    throw new BadRequestException();
  const q = body as QuoteInput;
  if (
    typeof q.operationId !== "string" ||
    !uuidPattern.test(q.operationId) ||
    q.currency !== "GTQ" ||
    [q.labor, q.materials, q.travel, q.taxes].some(
      (n) => !Number.isSafeInteger(n) || n < 0 || n > 10000000,
    ) ||
    q.labor === 0
  )
    throw new BadRequestException(
      "Ingresá mano de obra positiva e importes enteros en centavos GTQ.",
    );
  if (
    typeof q.expiresAt !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$/.test(q.expiresAt) ||
    !Number.isFinite(Date.parse(q.expiresAt)) ||
    new Date(q.expiresAt).toISOString() !== q.expiresAt
  )
    throw new BadRequestException("Indicá el vencimiento al minuto en UTC.");
  if (
    typeof q.conditions !== "string" ||
    q.conditions.trim().length < 5 ||
    q.conditions.length > 400 ||
    /[\0@]|https?:|www\.|(?:\d[\s.()-]*){8}|\b(?:avenida|calle|zona|whatsapp|tel[eé]fono|direcci[oó]n)\b/i.test(
      q.conditions,
    )
  )
    throw new BadRequestException(
      "Escribí condiciones de prueba sin dirección ni datos de contacto.",
    );
  return { ...q, conditions: q.conditions.trim() };
}

const fields = `q.id,q.request_id AS "requestId",p.display_name AS provider,
 s.name AS service,m.name AS municipality,r.scheduled_at AS "scheduledAt",q.currency,q.labor,q.materials,q.travel,q.taxes,q.total,
 q.conditions,q.issued_at AS "issuedAt",q.expires_at AS "expiresAt",q.status,(q.status='vigente') AS comparable`;
const join = `FROM siryaxis.quote_state q JOIN siryaxis.provider_profile p ON p.id=q.provider_id
 JOIN siryaxis.service_request r ON r.id=q.request_id JOIN siryaxis.service s ON s.id=r.service_id
 JOIN siryaxis.municipality m ON m.code=r.municipality_code`;

@ApiTags("Cotizaciones del piloto")
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@UseGuards(ProviderGuard)
@Controller("api/v1/quotes")
export class QuotesController {
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
  ) {}
  private async run<T>(
    req: ProviderRequest,
    action: (tx: EntityManager, uid: string) => Promise<T>,
  ) {
    if (!pilotEnabled()) throw new NotFoundException();
    const actor = req.providerOwner;
    if (!actor) throw new ForbiddenException();
    try {
      const db = await this.database.connect();
      return await db.transaction(async (tx) => {
        await this.accounts.requireActive(actor, tx);
        return action(tx, actor.uid);
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException("Cotizaciones no disponibles.");
    }
  }
  @Get()
  @Header("Cache-Control", "private, no-store")
  @ApiOkResponse({ type: [Quote] })
  mine(@Req() req: ProviderRequest) {
    return this.run(req, (tx, uid) =>
      tx.query<Quote[]>(
        `SELECT ${fields} ${join}
 WHERE p.owner_uid=$1 AND q.status<>'retirada' ORDER BY q.issued_at DESC,q.id LIMIT 100`,
        [uid],
      ),
    );
  }
  @Get("request/:id")
  @Header("Cache-Control", "private, no-store")
  @ApiOkResponse({ type: [Quote] })
  compare(@Req() req: ProviderRequest, @Param("id", ParseUUIDPipe) id: string) {
    return this.run(req, async (tx, uid) => {
      const [request] = await tx.query<{ id: string }[]>(
        "SELECT id FROM siryaxis.service_request WHERE id=$1 AND owner_uid=$2 AND status<>'borrador' FOR SHARE",
        [id, uid],
      );
      if (!request) throw new NotFoundException();
      return tx.query<Quote[]>(
        `SELECT ${fields} ${join} WHERE r.id=$1 AND r.owner_uid=$2
 ORDER BY (q.status='vigente') DESC,q.total,q.issued_at,q.id`,
        [id, uid],
      );
    });
  }
  @Put("request/:id")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(200)
  @ApiBody({ type: QuoteInput })
  @ApiOkResponse({ type: Quote })
  send(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const input = validateQuote(body);
    return this.run(req, async (tx, uid) => {
      const [profile] = await tx.query<{ id: string }[]>(
        "SELECT id FROM siryaxis.provider_profile WHERE owner_uid=$1 FOR UPDATE",
        [uid],
      );
      if (!profile) throw new ForbiddenException();
      const args = [
        id,
        profile.id,
        input.operationId,
        input.labor,
        input.materials,
        input.travel,
        input.taxes,
        input.conditions,
        input.expiresAt,
      ];
      const [request] = await tx.query<{ id: string }[]>(
        "SELECT id FROM siryaxis.service_request WHERE id=$1 AND owner_uid<>$2 AND status='publicada' FOR UPDATE",
        [id, uid],
      );
      if (!request) throw new NotFoundException();
      const [previous] = await tx.query<{ id: string; same: boolean }[]>(
        `SELECT id,(request_id=$1 AND operation_id=$3 AND labor=$4 AND materials=$5 AND travel=$6 AND taxes=$7 AND conditions=$8 AND expires_at=$9) AS same
 FROM siryaxis.quote WHERE provider_id=$2 AND (request_id=$1 OR operation_id=$3)`,
        args,
      );
      if (previous && !previous.same)
        throw new ConflictException(
          "Ya existe una cotización o se reutilizó la clave con datos distintos.",
        );
      if (!previous) {
        const [inserted] = await tx.query<{ id: string }[]>(
          `INSERT INTO siryaxis.quote(request_id,provider_id,operation_id,labor,materials,travel,taxes,conditions,expires_at)
 SELECT r.id,v.provider_id,$3::uuid,$4::integer,$5::integer,$6::integer,$7::integer,$8::varchar,$9::timestamptz
 FROM siryaxis.quotable_request v JOIN siryaxis.service_request r ON r.id=v.request_id
 WHERE v.request_id=$1 AND v.provider_id=$2 AND $9::timestamptz>statement_timestamp() AND $9::timestamptz<=r.scheduled_at
 AND (SELECT count(*) FROM siryaxis.quote WHERE provider_id=$2 AND issued_at>statement_timestamp()-interval '1 day')<100
 ON CONFLICT DO NOTHING RETURNING id`,
          args,
        );
        if (!inserted)
          throw new ConflictException(
            "Revisá tu elegibilidad, el límite diario y la vigencia antes del servicio.",
          );
      }
      const [item] = await tx.query<Quote[]>(
        `SELECT ${fields} ${join} WHERE q.request_id=$1 AND q.provider_id=$2`,
        [id, profile.id],
      );
      if (!previous && !item.comparable)
        throw new ConflictException("La oferta dejó de estar disponible.");
      return item;
    });
  }
  @Put(":id/withdraw")
  @HttpCode(204)
  @ApiNoContentResponse()
  async withdraw(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    await this.run(req, async (tx, uid) => {
      const [own] = await tx.query<{ id: string }[]>(
        `SELECT r.id FROM siryaxis.quote q JOIN siryaxis.provider_profile p ON p.id=q.provider_id JOIN siryaxis.service_request r ON r.id=q.request_id WHERE q.id=$1 AND p.owner_uid=$2 FOR UPDATE OF r`,
        [id, uid],
      );
      if (!own) throw new NotFoundException();
      const [assigned] = await tx.query<{ id: string }[]>(
        "SELECT id FROM siryaxis.booking WHERE request_id=$1 AND NOT EXISTS (SELECT 1 FROM siryaxis.quote_withdrawal WHERE quote_id=$2)",
        [own.id, id],
      );
      if (assigned)
        throw new ConflictException("La solicitud ya fue asignada.");
      await tx.query(
        "INSERT INTO siryaxis.quote_withdrawal(quote_id) VALUES($1) ON CONFLICT DO NOTHING",
        [id],
      );
    });
  }
}
