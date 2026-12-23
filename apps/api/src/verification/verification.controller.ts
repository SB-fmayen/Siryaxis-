import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProperty,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { COOKIE } from "../auth/credentials.js";
import {
  ProviderGuard,
  type ProviderRequest,
} from "../provider/provider.guard.js";
import { parseDecision } from "./verification-state.js";
import { sample, VerificationService } from "./verification.service.js";

class CaseSummary {
  @ApiProperty({ format: "uuid" }) id!: string;
  @ApiProperty({
    enum: [
      "pendiente",
      "en_revision",
      "aprobado",
      "rechazado",
      "revocado",
      "expirado",
    ],
  })
  status!: string;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ format: "date-time" }) createdAt!: string;
  @ApiProperty({ type: String, format: "date-time", nullable: true })
  expiresAt!: string | null;
}
class MyVerification {
  @ApiProperty({ type: CaseSummary, nullable: true })
  current!: CaseSummary | null;
}
class QueuePage {
  @ApiProperty({ type: [CaseSummary] }) items!: CaseSummary[];
  @ApiProperty({ type: String, format: "uuid", nullable: true }) next!:
    string | null;
}

@Controller("api/v1")
@ApiTags("verificación privada del piloto")
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@UseGuards(ProviderGuard)
export class VerificationController {
  constructor(private readonly cases: VerificationService) {}

  @Get("provider/me/verification")
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: MyVerification })
  async current(@Req() req: ProviderRequest) {
    return { current: await this.cases.current(req.providerOwner) };
  }

  @Get("provider/me/verification/sample")
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ content: { "text/plain": { schema: { type: "string" } } } })
  template() {
    return new StreamableFile(Buffer.from(sample), {
      type: "text/plain; charset=utf-8",
      disposition: 'attachment; filename="ficha-siryaxis-qa.txt"',
    });
  }

  @Post("provider/me/verification")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["evidence", "consentVersion", "requestId"],
      properties: {
        evidence: {
          type: "string",
          format: "binary",
          description: "Solo la ficha de muestra del piloto",
        },
        consentVersion: { type: "string", enum: ["verificacion-demo-v1"] },
        requestId: { type: "string", format: "uuid" },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor("evidence", {
      limits: { fileSize: 512, fields: 2, fieldSize: 128, files: 1, parts: 4 },
    }),
  )
  @ApiOkResponse({ type: CaseSummary })
  @ApiBadRequestResponse()
  @ApiConflictResponse()
  submit(
    @Req() req: ProviderRequest,
    @Body() fields: Record<string, unknown>,
    @UploadedFile() file?: { buffer: Buffer; mimetype: string },
  ) {
    return this.cases.submit(req.providerOwner, fields, file);
  }

  @Get("admin/verifications")
  @Header("Cache-Control", "no-store")
  @ApiQuery({
    name: "after",
    required: false,
    schema: { type: "string", format: "uuid" },
  })
  @ApiOkResponse({ type: QueuePage })
  queue(@Req() req: ProviderRequest, @Query("after") after?: string) {
    return this.cases.queue(req.providerOwner, after);
  }

  @Get("admin/verifications/:id/evidence")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiNotFoundResponse()
  @ApiOkResponse({ content: { "text/plain": { schema: { type: "string" } } } })
  async evidence(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return new StreamableFile(
      await this.cases.evidence(req.providerOwner, id),
      { type: "text/plain; charset=utf-8" },
    );
  }

  @Put("admin/verifications/:id/decision")
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: CaseSummary })
  @ApiBody({
    schema: {
      type: "object",
      required: ["status", "reason"],
      additionalProperties: false,
      properties: {
        status: {
          type: "string",
          enum: ["en_revision", "aprobado", "rechazado", "revocado"],
        },
        reason: {
          type: "string",
          enum: [
            "inicio_revision",
            "evidencia_demo_conforme",
            "evidencia_demo_incompleta",
            "evidencia_demo_inconsistente",
            "revision_posterior_inconsistente",
          ],
        },
        expiresAt: {
          type: "string",
          format: "date-time",
          description: "Obligatorio para aprobar. UTC con milisegundos.",
        },
      },
    },
  })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  decide(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.cases.decide(req.providerOwner, id, parseDecision(body));
  }
}
