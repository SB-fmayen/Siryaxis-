import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiProperty,
  ApiQuery,
  ApiTags,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { COOKIE } from "../auth/credentials.js";
import {
  ProviderGuard,
  type ProviderRequest,
} from "../provider/provider.guard.js";
import { VerificationService } from "./verification.service.js";
import { parseDecision } from "./verification-state.js";

class Appeal {
  @ApiProperty({ format: "uuid" }) id!: string;
  @ApiProperty({ format: "uuid" }) caseId!: string;
  @ApiProperty({ enum: ["rechazado", "revocado"] }) adverse!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: String, nullable: true }) resolutionReason!:
    string | null;
  @ApiProperty({ format: "date-time" }) deadline!: string;
  @ApiProperty({
    enum: [
      "disponible",
      "plazo_cerrado",
      "abierta",
      "en_revision",
      "confirmada",
      "rectificada",
    ],
  })
  state!: string;
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  expiresAt!: string | null;
}
class AppealsPage {
  @ApiProperty({ type: [Appeal] }) items!: Appeal[];
  @ApiProperty({ type: String, nullable: true, format: "uuid" }) next!:
    string | null;
}
class AppealEvidence {
  @ApiProperty() reason!: string;
  @ApiProperty({ type: String, nullable: true }) evidence!: string | null;
}
function emptyBody(body: unknown) {
  if (
    body !== undefined &&
    (!body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length)
  )
    throw new BadRequestException("Este paso no admite campos adicionales");
}
@Controller("api/v1")
@ApiTags("apelaciones privadas del piloto")
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiNotFoundResponse()
@ApiConflictResponse()
@UseGuards(ProviderGuard)
export class AppealsController {
  constructor(private readonly cases: VerificationService) {}
  @Get("provider/me/appeals")
  @Header("Cache-Control", "no-store")
  @ApiQuery({
    name: "after",
    required: false,
    schema: { type: "string", format: "uuid" },
  })
  @ApiOkResponse({ type: AppealsPage })
  own(@Req() req: ProviderRequest, @Query("after") after?: string) {
    return this.cases.appeals(req.providerOwner, false, after);
  }

  @Put("provider/me/appeals/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  open(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    emptyBody(body);
    return this.cases.openAppeal(req.providerOwner, id);
  }

  @Get("admin/appeals")
  @Header("Cache-Control", "no-store")
  @ApiQuery({
    name: "after",
    required: false,
    schema: { type: "string", format: "uuid" },
  })
  @ApiOkResponse({ type: AppealsPage })
  queue(@Req() req: ProviderRequest, @Query("after") after?: string) {
    return this.cases.appeals(req.providerOwner, true, after);
  }

  @Put("admin/appeals/:id/review")
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: AppealEvidence })
  read(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    emptyBody(body);
    return this.cases.readAppeal(req.providerOwner, id);
  }

  @Put("admin/appeals/:id/decision")
  @HttpCode(204)
  @ApiBody({
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["status", "reason"],
      properties: {
        status: { type: "string", enum: ["aprobado", "rechazado"] },
        reason: {
          type: "string",
          enum: [
            "evidencia_demo_conforme",
            "evidencia_demo_incompleta",
            "evidencia_demo_inconsistente",
          ],
        },
        expiresAt: {
          type: "string",
          format: "date-time",
          description: "Solo al rectificar y aprobar, UTC con milisegundos",
        },
      },
    },
  })
  @ApiNoContentResponse()
  resolve(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.cases.resolveAppeal(req.providerOwner, id, parseDecision(body));
  }
}
