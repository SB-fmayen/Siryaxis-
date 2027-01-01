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
  ApiPropertyOptional,
  ApiTags,
} from "@nestjs/swagger";
import { randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { EntityManager } from "typeorm";
import { AccountsService } from "./auth/accounts.service.js";
import { COOKIE } from "./auth/credentials.js";
import { pilotEnabled } from "./auth/identity.service.js";
import { DatabaseService } from "./database/database.service.js";
import {
  ProviderGuard,
  type ProviderRequest,
} from "./provider/provider.guard.js";

const hash = promisify(scrypt);
const joins = `FROM siryaxis.booking b JOIN siryaxis.quote q ON q.id=b.quote_id
  JOIN siryaxis.provider_profile p ON p.id=q.provider_id JOIN siryaxis.service_request r ON r.id=b.request_id
  JOIN siryaxis.service s ON s.id=r.service_id`;
const participant = "(r.owner_uid=$1 OR p.owner_uid=$1)";
const fields = `b.id,b.version,b.status,b.total,b.pending,b.quote_id AS "quoteId",q.total AS "originalTotal",q.conditions,
  p.display_name AS provider,s.name AS service,r.scheduled_at AS "scheduledAt",CASE WHEN r.owner_uid=$1 THEN 'cliente' ELSE 'proveedor' END AS role`;
class Booking {
  @ApiProperty() id!: string;
  @ApiProperty() quoteId!: string;
  @ApiProperty() service!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() scheduledAt!: Date;
  @ApiProperty() conditions!: string;
  @ApiProperty() originalTotal!: number;
  @ApiProperty() version!: number;
  @ApiProperty() total!: number;
  @ApiProperty({ type: Number, nullable: true }) pending!: number | null;
  @ApiProperty() status!: string;
  @ApiProperty() role!: string;
}
const actions = [
  "pin",
  "llegar",
  "terminar",
  "confirmar",
  "cancelar",
  "disputar",
  "proponer",
  "aprobar",
  "rechazar",
] as const;
type Action = (typeof actions)[number];
class Change {
  @ApiProperty({ enum: actions }) action!: Action;
  @ApiProperty({ minimum: 1, type: "integer" }) version!: number;
  @ApiPropertyOptional({ pattern: "^[0-9]{6}$" }) pin?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 40000000, type: "integer" })
  total?: number;
  @ApiPropertyOptional({ enum: ["materiales", "alcance", "traslado"] })
  reason?: string;
}
function validate(input: unknown): Change {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new BadRequestException();
  const change = input as Change;
  const { action, version, total, pin, reason } = change;
  const keys = ["action", "version"];
  if (
    !actions.includes(action) ||
    !Number.isSafeInteger(version) ||
    version < 1
  )
    throw new BadRequestException();
  if (action === "llegar") {
    keys.push("pin");
    if (typeof pin !== "string" || !/^\d{6}$/.test(pin))
      throw new BadRequestException();
  }
  if (action === "proponer" || action === "aprobar") {
    keys.push("total");
    if (
      typeof total !== "number" ||
      !Number.isSafeInteger(total) ||
      total < 1 ||
      total > 40000000
    )
      throw new BadRequestException();
  }
  if (action === "proponer") {
    keys.push("reason");
    if (!["materiales", "alcance", "traslado"].includes(reason ?? ""))
      throw new BadRequestException();
  }
  if (Object.keys(input).some((k) => !keys.includes(k)))
    throw new BadRequestException();
  return change;
}
class BookingEvent {
  @ApiProperty() version!: number;
  @ApiProperty() action!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() status!: string;
  @ApiProperty() total!: number;
  @ApiProperty({ type: Number, nullable: true }) pending!: number | null;
  @ApiProperty() at!: Date;
  @ApiProperty({ enum: ["cliente", "proveedor"] }) actor!: string;
}
class BookingDetail extends Booking {
  @ApiProperty({ type: String, nullable: true }) address!: string | null;
  @ApiProperty({ type: [BookingEvent] }) history!: BookingEvent[];
}
class BookingResult {
  @ApiProperty() id!: string;
  @ApiPropertyOptional() pin?: string;
}
async function record(
  tx: EntityManager,
  id: string,
  uid: string,
  action: string,
  reason: string,
) {
  await tx.query(
    `INSERT INTO siryaxis.booking_event(booking_id,version,actor_uid,action,reason,total,pending,status)
    SELECT id,version,$2,$3,$4,total,pending,status FROM siryaxis.booking WHERE id=$1`,
    [id, uid, action, reason],
  );
}

@ApiTags("Contrataciones del piloto")
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@UseGuards(ProviderGuard)
@Controller("api/v1")
export class BookingsController {
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
  ) {}
  private async run<T>(
    req: ProviderRequest,
    fn: (tx: EntityManager, uid: string) => Promise<T>,
  ) {
    if (!pilotEnabled()) throw new NotFoundException();
    const actor = req.providerOwner;
    if (!actor) throw new ForbiddenException();
    try {
      const db = await this.database.connect();
      return await db.transaction(async (tx) => {
        await this.accounts.requireActive(actor, tx);
        return fn(tx, actor.uid);
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException("Contratación no disponible.");
    }
  }
  @Post("quotes/:id/accept")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  @ApiOkResponse({ type: BookingResult })
  accept(@Req() req: ProviderRequest, @Param("id", ParseUUIDPipe) id: string) {
    return this.run(req, async (tx, uid) => {
      if (
        !/^\+502\d{8}$/.test(req.providerOwner?.phone_number ?? "") ||
        !req.providerOwner?.email_verified
      )
        throw new ForbiddenException(
          "Verificá tu correo y teléfono +502 del piloto.",
        );
      const [r] = await tx.query<{ id: string }[]>(
        `SELECT r.id FROM siryaxis.service_request r JOIN siryaxis.quote q ON q.request_id=r.id
        WHERE q.id=$1 AND r.owner_uid=$2 FOR UPDATE OF r`,
        [id, uid],
      );
      if (!r) throw new NotFoundException();
      const [previous] = await tx.query<{ id: string; quote_id: string }[]>(
        "SELECT id,quote_id FROM siryaxis.booking WHERE request_id=$1",
        [r.id],
      );
      if (previous) {
        if (previous.quote_id !== id)
          throw new ConflictException("Ya aceptaste otra cotización.");
        return { id: previous.id };
      }
      const [booking] = await tx.query<{ id: string }[]>(
        `INSERT INTO siryaxis.booking(request_id,quote_id,total)
        SELECT request_id,id,total FROM siryaxis.quote_state WHERE id=$1 AND status='vigente' RETURNING id`,
        [id],
      );
      if (!booking)
        throw new ConflictException("La oferta dejó de estar vigente.");
      await tx.query(
        "UPDATE siryaxis.service_request SET status='asignada' WHERE id=$1",
        [r.id],
      );
      await record(tx, booking.id, uid, "aceptar", "cotizacion-demo-v1");
      return booking;
    });
  }
  @Get("bookings")
  @Header("Cache-Control", "private, no-store")
  @ApiOkResponse({ type: [Booking] })
  list(@Req() req: ProviderRequest) {
    return this.run(req, (tx, uid) =>
      tx.query<Booking[]>(
        `SELECT ${fields} ${joins} WHERE ${participant} ORDER BY r.scheduled_at DESC,b.id LIMIT 100`,
        [uid],
      ),
    );
  }
  @Get("bookings/:id")
  @Header("Cache-Control", "private, no-store")
  @ApiOkResponse({ type: BookingDetail })
  detail(@Req() req: ProviderRequest, @Param("id", ParseUUIDPipe) id: string) {
    return this.run(req, async (tx, uid) => {
      const [row] = await tx.query<BookingDetail[]>(
        `SELECT ${fields},CASE WHEN p.owner_uid=$1 AND b.status IN ('programada','en_curso') THEN r.private_address END AS address ${joins} WHERE ${participant} AND b.id=$2 FOR SHARE OF b`,
        [uid, id],
      );
      if (!row) throw new NotFoundException();
      row.history = await tx.query<BookingEvent[]>(
        `SELECT e.version,e.action,e.reason,e.status,e.total,e.pending,e.created_at AS at,
        CASE WHEN e.actor_uid=r.owner_uid THEN 'cliente' ELSE 'proveedor' END AS actor
        FROM siryaxis.booking_event e JOIN siryaxis.booking b ON b.id=e.booking_id JOIN siryaxis.service_request r ON r.id=b.request_id
        WHERE e.booking_id=$1 ORDER BY e.version`,
        [id],
      );
      return row;
    });
  }
  @Post("bookings/:id/transitions")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  @ApiBody({ type: Change })
  @ApiOkResponse({ type: BookingResult })
  async transition(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: unknown,
  ) {
    const change = validate(input);
    const result = await this.run(req, async (tx, uid) => {
      const [row] = await tx.query<
        (Booking & { attempts: number; pin_digest: Buffer | null })[]
      >(
        `SELECT ${fields},b.attempts,b.pin_digest ${joins} WHERE ${participant} AND b.id=$2 FOR UPDATE OF b`,
        [uid, id],
      );
      if (!row) throw new NotFoundException();
      const { action, version } = change;
      const client = row.role === "cliente";
      if (
        (["pin", "confirmar", "aprobar", "rechazar"].includes(action) &&
          !client) ||
        (["llegar", "terminar", "proponer"].includes(action) && client)
      )
        throw new ForbiddenException();
      if (row.version !== version)
        throw new ConflictException("Actualizá la agenda antes de continuar.");
      let { status, total, pending, attempts, pin_digest: digest } = row;
      let issued: string | undefined;
      let failed = false;
      const visit = status === "programada" || status === "en_curso";
      const requireState = (condition: boolean) => {
        if (!condition)
          throw new ConflictException(
            "Acción incompatible con el estado actual.",
          );
      };
      switch (action) {
        case "pin": {
          requireState(status === "programada");
          const [quota] = await tx.query<{ available: boolean }[]>(
            "SELECT count(*)<10 AS available FROM siryaxis.booking_event WHERE booking_id=$1 AND action='pin' AND created_at>statement_timestamp()-interval '1 day'",
            [id],
          );
          if (!quota.available)
            throw new HttpException(
              "Ya generaste diez PIN para esta visita en 24 horas.",
              429,
            );
          issued = String(randomInt(1000000)).padStart(6, "0");
          digest = (await hash(issued, id, 32)) as Buffer;
          attempts = 0;
          break;
        }
        case "llegar":
          requireState(status === "programada" && !!digest && attempts < 5);
          if (
            !timingSafeEqual(
              digest!,
              (await hash(change.pin!, id, 32)) as Buffer,
            )
          ) {
            attempts++;
            failed = true;
            break;
          }
          status = "en_curso";
          digest = null;
          break;
        case "terminar":
          requireState(status === "en_curso" && pending === null);
          status = "por_confirmar";
          break;
        case "confirmar":
          requireState(status === "por_confirmar");
          status = "completada";
          break;
        case "cancelar":
          requireState(visit);
          status = "cancelada";
          break;
        case "disputar":
          requireState(visit || status === "por_confirmar");
          status = "disputada";
          break;
        case "proponer":
          requireState(visit && pending === null && total !== change.total);
          pending = change.total!;
          break;
        case "aprobar":
          requireState(visit && pending !== null && pending === change.total);
          total = pending!;
          pending = null;
          break;
        case "rechazar":
          requireState(visit && pending !== null);
          pending = null;
          break;
      }
      if (status !== "programada") digest = null;
      if (!["programada", "en_curso"].includes(status)) pending = null;
      await tx.query(
        `UPDATE siryaxis.booking SET status=$2,total=$3,pending=$4,attempts=$5,pin_digest=$6,version=version+1 WHERE id=$1`,
        [id, status, total, pending, attempts, digest],
      );
      await record(
        tx,
        id,
        uid,
        failed ? "pin_incorrecto" : action,
        change.reason ?? action,
      );
      return { id, pin: issued, failed };
    });
    // Commit the failed attempt before returning an error.
    if (result.failed)
      throw new ConflictException("PIN incorrecto. Actualizá la agenda.");
    return { id: result.id, pin: result.pin };
  }
}
