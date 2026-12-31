import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  HttpException,
  NotFoundException,
  Put,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiProperty,
  ApiOkResponse,
  ApiBody,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiConflictResponse,
} from "@nestjs/swagger";
import {
  ProviderGuard,
  type ProviderRequest,
} from "./provider/provider.guard.js";
import { AccountsService } from "./auth/accounts.service.js";
import { COOKIE } from "./auth/credentials.js";
import { pilotEnabled, DAY } from "./auth/identity.service.js";
import { DatabaseService } from "./database/database.service.js";
import { uuidPattern } from "./verification/verification.service.js";
import {
  PaymentSummary,
  paymentSummary,
  recordPayment,
  refundableReceipt,
} from "./sandbox-payments.js";

class Membership {
  @ApiProperty({ type: PaymentSummary }) payments!: PaymentSummary;
  @ApiProperty({ enum: ["pendiente", "activa", "cancelada", "vencida"] })
  status!: string;
  @ApiProperty({ type: String, nullable: true, format: "date-time" })
  startsAt!: Date | null;
  @ApiProperty({ type: String, nullable: true, format: "date-time" })
  endsAt!: Date | null;
  @ApiProperty() eligible!: boolean;
  @ApiProperty() notice!: string;
  @ApiProperty() priceCentavos!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() version!: string;
}
interface EventRow {
  provider_id: string;
  seq: string;
  action: string;
  starts_at: Date;
  ends_at: Date;
  months: number;
}

export function membershipState(
  row: EventRow | undefined,
  now: Date,
  eligible: boolean,
): Omit<Membership, "payments"> {
  const remaining = row ? row.ends_at.getTime() - now.getTime() : 0;
  const status = !row
    ? "pendiente"
    : remaining <= 0
      ? "vencida"
      : isCancelled(row.action)
        ? "cancelada"
        : "activa";
  const notice = !row
    ? ""
    : remaining <= 0
      ? "Tu membresía venció. Podés reactivarla."
      : remaining <= DAY
        ? "Tu membresía vence en 24 horas o menos."
        : remaining <= 7 * DAY
          ? "Tu membresía vence en los próximos 7 días."
          : "";
  return {
    status,
    startsAt: row?.starts_at ?? null,
    endsAt: row?.ends_at ?? null,
    eligible: eligible && remaining > 0,
    notice,
    priceCentavos: 5000,
    currency: "GTQ",
    version: row?.seq ?? "0",
  };
}

function isCancelled(action: string) {
  return action === "cancelar" || action === "reembolsar_cancelada";
}

@Controller("api/v1/provider/me/membership")
@ApiTags("Membresía simulada")
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@UseGuards(ProviderGuard)
export class MembershipController {
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
  ) {}
  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: Membership })
  current(@Req() request: ProviderRequest) {
    return this.process(request);
  }

  @Put("simulation")
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: Membership })
  @ApiConflictResponse()
  @ApiBody({
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["action", "requestId", "version"],
      properties: {
        action: { type: "string", enum: ["mes", "cancelar", "reembolsar"] },
        requestId: { type: "string", format: "uuid" },
        version: { type: "string", pattern: "^[0-9]{1,19}$" },
      },
    },
  })
  simulate(@Req() request: ProviderRequest, @Body() body: unknown) {
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw new BadRequestException();
    const { action, requestId, version } = body as Record<string, unknown>;
    if (
      Object.keys(body).length !== 3 ||
      (action !== "mes" && action !== "cancelar" && action !== "reembolsar") ||
      typeof requestId !== "string" ||
      !uuidPattern.test(requestId) ||
      typeof version !== "string" ||
      !/^\d{1,19}$/.test(version)
    )
      throw new BadRequestException();
    return this.process(request, { action, requestId, version });
  }
  private async process(
    request: ProviderRequest,
    input?: { action: string; requestId: string; version: string },
  ) {
    const actor = request.providerOwner;
    if (!actor || !pilotEnabled()) throw new NotFoundException();
    try {
      const db = await this.database.connect();
      return await db.transaction(async (manager) => {
        await this.accounts.requireActive(actor, manager);
        const [profile] = await manager.query<{ id: string }[]>(
          "SELECT id FROM siryaxis.provider_profile WHERE owner_uid=$1 FOR UPDATE",
          [actor.uid],
        );
        if (!profile)
          throw new NotFoundException("Guardá primero tu perfil de proveedor");
        const [row] = await manager.query<EventRow[]>(
          "SELECT * FROM siryaxis.current_membership WHERE provider_id=$1",
          [profile.id],
        );
        const [{ now }] = await manager.query<{ now: Date }[]>(
          "SELECT date_trunc('milliseconds',clock_timestamp()) AS now",
        );
        if (input) {
          const [prior] = await manager.query<EventRow[]>(
            "SELECT provider_id,action FROM siryaxis.membership_event WHERE request_id=$1",
            [input.requestId],
          );
          if (
            prior &&
            (prior.provider_id !== profile.id ||
              (prior.action === "reembolsar_cancelada"
                ? "reembolsar"
                : prior.action) !== input.action)
          )
            throw new ConflictException();
          if (!prior) {
            if (input.version !== (row?.seq ?? "0"))
              throw new ConflictException(
                "Actualizá la membresía antes de continuar",
              );
            const active = row && row.ends_at > now;
            if (
              input.action === "cancelar" &&
              (!active || isCancelled(row.action))
            )
              throw new ConflictException(
                "No hay una membresía activa para cancelar",
              );
            const refund = input.action === "reembolsar";
            const refundOf = refund
              ? await refundableReceipt(manager, profile.id)
              : null;
            if (refund && (!active || !refundOf))
              throw new ConflictException(
                "No hay un mes de prueba vigente para reembolsar",
              );
            const action =
              refund && row && isCancelled(row.action)
                ? "reembolsar_cancelada"
                : input.action;
            const start = active ? row.starts_at : now;
            const months =
              (active ? row.months : 0) +
              (refund ? -1 : input.action === "mes" ? 1 : 0);
            const inserted = await manager.query<{ seq: string }[]>(
              `INSERT INTO siryaxis.membership_event(provider_id,request_id,action,starts_at,months,ends_at)
 VALUES($1,$2,$3,$4,$5,(($4::timestamptz AT TIME ZONE 'America/Guatemala')+make_interval(months=>$5::integer)) AT TIME ZONE 'America/Guatemala')
 ON CONFLICT(request_id) DO NOTHING RETURNING seq`,
              [profile.id, input.requestId, action, start, months],
            );
            if (!inserted.length) throw new ConflictException();
            if (input.action !== "cancelar")
              await recordPayment(manager, {
                requestId: input.requestId,
                providerId: profile.id,
                refundOf,
              });
          }
        }
        const [result] = await manager.query<
          (EventRow & { eligible: boolean; at: Date })[]
        >(
          `SELECT m.*,statement_timestamp() AS at,EXISTS(SELECT 1 FROM siryaxis.eligible_offer WHERE provider_id=$1) AS eligible FROM (SELECT $1::uuid AS id) p LEFT JOIN siryaxis.current_membership m ON m.provider_id=p.id`,
          [profile.id],
        );
        const state = membershipState(
          result.seq ? result : undefined,
          result.at,
          result.eligible,
        );
        return {
          ...state,
          payments: await paymentSummary(manager, profile.id),
        };
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException("Membresía local no disponible");
    }
  }
}
