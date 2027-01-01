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
  Post,
  Query,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiOkResponse,
  ApiProperty,
  ApiQuery,
  ApiTags,
} from "@nestjs/swagger";
import type { EntityManager } from "typeorm";
import { AccountsService } from "../auth/accounts.service.js";
import { COOKIE } from "../auth/credentials.js";
import { pilotEnabled } from "../auth/identity.service.js";
import { DatabaseService } from "../database/database.service.js";
import {
  ProviderGuard,
  type ProviderRequest,
} from "../provider/provider.guard.js";
import { uuidPattern } from "../verification/verification.service.js";

class SendMessage {
  @ApiProperty({ format: "uuid" }) operationId!: string;
  @ApiProperty({ minLength: 1, maxLength: 500 }) text!: string;
}
class ChatMessage {
  @ApiProperty() id!: string;
  @ApiProperty() mine!: boolean;
  @ApiProperty() text!: string;
  @ApiProperty() at!: Date;
}
const reasons = ["acoso", "fraude", "seguridad", "otro"];
class ReportInput {
  @ApiProperty({ enum: reasons }) reason!: string;
}
class Report extends ReportInput {
  @ApiProperty() id!: string;
  @ApiProperty() at!: Date;
}
class Conversation {
  @ApiProperty({ type: [ChatMessage] }) messages!: ChatMessage[];
  @ApiProperty({ type: String, nullable: true }) before!: string | null;
  @ApiProperty() blocked!: boolean;
  @ApiProperty({ type: [Report] }) reports!: Report[];
}
class Receipt {
  @ApiProperty() id!: string;
}
class BlockState {
  @ApiProperty() blocked!: boolean;
}
class Notice {
  @ApiProperty() id!: string;
  @ApiProperty() bookingId!: string;
  @ApiProperty() at!: Date;
}
class Inbox {
  @ApiProperty({ type: [Notice] }) notices!: Notice[];
  @ApiProperty({ type: String, nullable: true }) before!: string | null;
}
const parties = `FROM siryaxis.booking b JOIN siryaxis.service_request r ON r.id=b.request_id
 JOIN siryaxis.quote q ON q.id=b.quote_id JOIN siryaxis.provider_profile p ON p.id=q.provider_id`;
const participant = "(r.owner_uid=$1 OR p.owner_uid=$1)";
const blocked = `SELECT EXISTS(SELECT 1 FROM siryaxis.chat_block WHERE (blocker=$1 AND blocked=$2) OR (blocker=$2 AND blocked=$1)) AS blocked`;
function cursor(value: unknown) {
  if (value === undefined) return null;
  if (
    typeof value !== "string" ||
    !/^[1-9]\d{0,18}$/.test(value) ||
    BigInt(value) > 9223372036854775807n
  )
    throw new BadRequestException("Página inválida.");
  return value;
}
function bodyFields(body: unknown, keys: string[]): Record<string, unknown> {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== keys.length ||
    !keys.every((k) => Object.hasOwn(body, k))
  )
    throw new BadRequestException();
  return body as Record<string, unknown>;
}
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@ApiTags("Comunicación del piloto")
@UseGuards(ProviderGuard)
@Controller("api/v1")
export class CommunicationController {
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
      throw new ServiceUnavailableException("Comunicación no disponible.");
    }
  }
  private async peer(
    tx: EntityManager,
    id: string,
    uid: string,
    lock = false,
    content: string | null = null,
  ) {
    const [row] = await tx.query<{ peer: string; shares_address: boolean }[]>(
      `SELECT CASE WHEN r.owner_uid=$1 THEN p.owner_uid ELSE r.owner_uid END AS peer,
       CASE WHEN $3::text IS NOT NULL AND (r.owner_uid=$1 OR b.status IN ('programada','en_curso')) THEN strpos(lower($3),lower(r.private_address))>0 ELSE false END AS shares_address
       ${parties} WHERE b.id=$2 AND ${participant}`,
      [uid, id, content],
    );
    if (!row) throw new NotFoundException();
    // All sends and blocks for this pair serialize, including across different bookings.
    if (lock)
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,18))", [
        JSON.stringify([uid, row.peer].sort()),
      ]);
    return row;
  }
  @Get("bookings/:id/conversation")
  @Header("Cache-Control", "private, no-store")
  @ApiQuery({ name: "before", required: false })
  @ApiOkResponse({ type: Conversation })
  chat(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("before") before?: string,
  ) {
    const after = cursor(before);
    return this.run(req, async (tx, uid) => {
      const { peer } = await this.peer(tx, id, uid);
      const [state] = await tx.query<BlockState[]>(blocked, [uid, peer]);
      const rows = await tx.query<ChatMessage[]>(
        `SELECT id::text,body AS text,sender_uid=$2 AS mine,sent_at AS at FROM siryaxis.chat_message
       WHERE booking_id=$1 AND ($3::bigint IS NULL OR id<$3) ORDER BY chat_message.id DESC LIMIT 51`,
        [id, uid, after],
      );
      const messages = rows.slice(0, 50).reverse();
      const reports = await tx.query<Report[]>(
        "SELECT id,reason,created_at AS at FROM siryaxis.chat_report WHERE booking_id=$1 AND reporter_uid=$2 ORDER BY created_at DESC",
        [id, uid],
      );
      return {
        messages,
        before: rows.length > 50 ? messages[0].id : null,
        blocked: state.blocked,
        reports,
      };
    });
  }
  @Post("bookings/:id/messages")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(200)
  @ApiBody({ type: SendMessage })
  @ApiOkResponse({ type: Receipt })
  send(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: unknown,
  ) {
    const { operationId, text } = bodyFields(input, ["operationId", "text"]);
    if (
      typeof operationId !== "string" ||
      !uuidPattern.test(operationId) ||
      typeof text !== "string" ||
      text.length > 500 ||
      !text.trim() ||
      /[\u0000-\u001f\u007f@]|https?:|www\.|(?:\d[ .()-]*){6}|\b(?:pin|otp|dpi|tel[eé]fono|direcci[oó]n)\b/i.test(
        text,
      )
    )
      throw new BadRequestException(
        "Escribí un mensaje sintético de hasta 500 caracteres, sin contacto, dirección ni códigos.",
      );
    const content = text.trim();
    return this.run(req, async (tx, uid) => {
      const person = await this.peer(tx, id, uid, true, content);
      const [old] = await tx.query<{ id: string; body: string }[]>(
        "SELECT id::text,body FROM siryaxis.chat_message WHERE booking_id=$1 AND sender_uid=$2 AND operation_id=$3",
        [id, uid, operationId],
      );
      if (old) {
        if (old.body !== content)
          throw new ConflictException("El reintento tiene otro contenido.");
        return { id: old.id };
      }
      const [state] = await tx.query<BlockState[]>(blocked, [uid, person.peer]);
      if (state.blocked)
        throw new ForbiddenException(
          "El envío está bloqueado entre estas cuentas.",
        );
      if (person.shares_address)
        throw new BadRequestException("Omití la dirección de la visita.");
      const [quota] = await tx.query<{ available: boolean }[]>(
        "SELECT count(*)<30 AS available FROM siryaxis.chat_message WHERE booking_id=$1 AND sender_uid=$2 AND sent_at>statement_timestamp()-interval '1 minute'",
        [id, uid],
      );
      if (!quota.available)
        throw new HttpException(
          "Esperá un minuto para enviar otro mensaje.",
          429,
        );
      const [message] = await tx.query<Receipt[]>(
        "INSERT INTO siryaxis.chat_message(booking_id,sender_uid,operation_id,body) VALUES($1,$2,$3,$4) RETURNING id::text",
        [id, uid, operationId, content],
      );
      await tx.query(
        "INSERT INTO siryaxis.notification_outbox(id,recipient_uid) VALUES($1,$2)",
        [message.id, person.peer],
      );
      return message;
    });
  }
  @Post("bookings/:id/block")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(200)
  @ApiOkResponse({ type: BlockState })
  block(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: unknown,
  ) {
    bodyFields(input === undefined ? {} : input, []);
    return this.run(req, async (tx, uid) => {
      const { peer } = await this.peer(tx, id, uid, true);
      await tx.query(
        "INSERT INTO siryaxis.chat_block(blocker,blocked) VALUES($1,$2) ON CONFLICT DO NOTHING",
        [uid, peer],
      );
      return { blocked: true };
    });
  }
  @Post("bookings/:id/reports")
  @Header("Cache-Control", "private, no-store")
  @HttpCode(200)
  @ApiBody({ type: ReportInput })
  @ApiOkResponse({ type: Receipt })
  report(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: unknown,
  ) {
    const { reason } = bodyFields(input, ["reason"]);
    if (typeof reason !== "string" || !reasons.includes(reason))
      throw new BadRequestException();
    return this.run(req, async (tx, uid) => {
      await this.peer(tx, id, uid);
      await tx.query(
        "INSERT INTO siryaxis.chat_report(booking_id,reporter_uid,reason) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
        [id, uid, reason],
      );
      const [report] = await tx.query<Receipt[]>(
        "SELECT id FROM siryaxis.chat_report WHERE booking_id=$1 AND reporter_uid=$2 AND reason=$3",
        [id, uid, reason],
      );
      return report;
    });
  }
  @Get("notifications")
  @Header("Cache-Control", "private, no-store")
  @ApiQuery({ name: "before", required: false })
  @ApiOkResponse({ type: Inbox })
  inbox(@Req() req: ProviderRequest, @Query("before") before?: string) {
    const boundary = cursor(before);
    return this.run(req, async (tx, uid) => {
      const rows = await tx.query<Notice[]>(
        `SELECT n.id::text,m.booking_id AS "bookingId",n.delivered_at AS at FROM siryaxis.notification_outbox n
       JOIN siryaxis.chat_message m ON m.id=n.id WHERE n.recipient_uid=$1 AND n.delivered_at IS NOT NULL AND ($2::bigint IS NULL OR n.id<$2) ORDER BY n.id DESC LIMIT 51`,
        [uid, boundary],
      );
      const notices = rows.slice(0, 50);
      return { notices, before: rows.length > 50 ? notices[49].id : null };
    });
  }
}
