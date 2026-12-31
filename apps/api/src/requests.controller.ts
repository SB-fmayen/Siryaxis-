import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  HttpException,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  ServiceUnavailableException,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiProperty,
  ApiTags,
} from "@nestjs/swagger";
import { createHash } from "node:crypto";
import type { EntityManager } from "typeorm";
import { AccountsService } from "./auth/accounts.service.js";
import { COOKIE } from "./auth/credentials.js";
import { DatabaseService } from "./database/database.service.js";
import {
  MAX_UPLOAD,
  normalizeImage,
  type IncomingImage,
} from "./provider/provider-images.js";
import {
  ProviderGuard,
  type ProviderRequest,
} from "./provider/provider.guard.js";
import { uuidPattern } from "./verification/verification.service.js";
import { pilotEnabled } from "./auth/identity.service.js";

class DraftInput {
  @ApiProperty({ format: "uuid" }) requestId!: string;
  @ApiProperty({ format: "uuid" }) serviceId!: string;
  @ApiProperty({ pattern: "^[0-9]{4}$" }) municipalityCode!: string;
  @ApiProperty({ minLength: 8, maxLength: 600 }) description!: string;
  @ApiProperty({ format: "date-time" }) scheduledAt!: string;
  @ApiProperty({ minLength: 5, maxLength: 180 }) address!: string;
}
class Opportunity {
  @ApiProperty() id!: string;
  @ApiProperty() service!: string;
  @ApiProperty() municipality!: string;
  @ApiProperty() description!: string;
  @ApiProperty() scheduledAt!: Date;
}
class PrivateRequest extends Opportunity {
  @ApiProperty() address!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ type: [String] }) photos!: string[];
}
class PhotoId {
  @ApiProperty() id!: string;
}

function validate(body: unknown) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 6
  )
    throw new BadRequestException();
  const input = body as DraftInput;
  const values = [
    input.requestId,
    input.serviceId,
    input.municipalityCode,
    input.description,
    input.scheduledAt,
    input.address,
  ];
  if (
    values.some((x) => typeof x !== "string" || x.includes("\0")) ||
    !uuidPattern.test(input.requestId) ||
    !uuidPattern.test(input.serviceId) ||
    !/^\d{4}$/.test(input.municipalityCode) ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$/.test(input.scheduledAt) ||
    !Number.isFinite(Date.parse(input.scheduledAt)) ||
    new Date(input.scheduledAt).toISOString() !== input.scheduledAt
  )
    throw new BadRequestException();
  const description = input.description.trim(),
    address = input.address.trim();
  const literal = (s: string) =>
    s
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  if (
    description.length < 8 ||
    description.length > 600 ||
    address.length < 5 ||
    address.length > 180 ||
    literal(address).length < 4 ||
    literal(description).includes(literal(address)) ||
    /@|https?:|www\.|(?:\d[\s.()-]*){8}|\b(?:calle|avenida|zona|whatsapp|tel[eé]fono|direcci[oó]n)\b/i.test(
      description,
    )
  )
    throw new BadRequestException(
      "Usá una descripción de prueba sin dirección ni datos de contacto.",
    );
  return { ...input, address, description };
}

const summary = `r.id,s.name AS service,m.name AS municipality,r.description,r.scheduled_at AS "scheduledAt"`;
const tables = `FROM siryaxis.service_request r JOIN siryaxis.service s ON s.id=r.service_id JOIN siryaxis.municipality m ON m.code=r.municipality_code`;
@ApiTags("Solicitudes de prueba")
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@UseGuards(ProviderGuard)
@Controller("api/v1/requests")
export class RequestsController {
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
  ) {}
  private async run<T>(
    req: ProviderRequest,
    action: (tx: EntityManager, uid: string) => Promise<T>,
    creating = false,
  ) {
    if (!pilotEnabled()) throw new NotFoundException();
    const actor = req.providerOwner;
    if (!actor) throw new ForbiddenException();
    try {
      const db = await this.database.connect();
      return await db.transaction(async (tx) => {
        // Acquire the per-client quota lock before requireActive takes its shared lock.
        if (creating)
          await tx.query(
            "SELECT uid FROM siryaxis.client_account WHERE uid=$1 FOR UPDATE",
            [actor.uid],
          );
        await this.accounts.requireActive(actor, tx);
        return action(tx, actor.uid);
      });
    } catch (e) {
      if (e instanceof HttpException) throw e;
      throw new ServiceUnavailableException("Solicitudes no disponibles");
    }
  }
  private async lock(tx: EntityManager, uid: string, id: string) {
    const [row] = await tx.query<{ status: string }[]>(
      "SELECT status FROM siryaxis.service_request WHERE owner_uid=$1 AND id=$2 FOR UPDATE",
      [uid, id],
    );
    if (!row) throw new NotFoundException();
    return row.status;
  }

  @Get()
  @Header("Cache-Control", "private, no-store")
  @ApiOkResponse({ type: [PrivateRequest] })
  mine(@Req() req: ProviderRequest) {
    return this.run(req, (tx, uid) =>
      tx.query<PrivateRequest[]>(
        `SELECT ${summary},r.private_address AS address,r.status,
 ARRAY(SELECT id FROM siryaxis.request_photo WHERE request_id=r.id ORDER BY id) AS photos
 ${tables} WHERE r.owner_uid=$1 ORDER BY r.created_at DESC,r.id LIMIT 100`,
        [uid],
      ),
    );
  }
  @Get("opportunities")
  @Header("Cache-Control", "private, no-store")
  @ApiOkResponse({ type: [Opportunity] })
  opportunities(@Req() req: ProviderRequest) {
    return this.run(req, (tx, uid) =>
      tx.query<Opportunity[]>(
        `SELECT ${summary} ${tables}
 WHERE r.status='publicada' AND r.scheduled_at>statement_timestamp() AND r.owner_uid<>$1
 AND EXISTS (SELECT 1 FROM siryaxis.eligible_offer e JOIN siryaxis.provider_profile p ON p.id=e.provider_id
 WHERE p.owner_uid=$1 AND e.municipality_code=r.municipality_code AND e.service_id=r.service_id)
 ORDER BY r.scheduled_at,r.id LIMIT 100`,
        [uid],
      ),
    );
  }
  @Post()
  @Header("Cache-Control", "no-store")
  @ApiBody({ type: DraftInput })
  @ApiCreatedResponse({ type: PhotoId })
  create(@Req() req: ProviderRequest, @Body() body: unknown) {
    const input = validate(body);
    return this.run(
      req,
      async (tx, uid) => {
        const args = [
          uid,
          input.requestId,
          input.serviceId,
          input.municipalityCode,
          input.description,
          input.scheduledAt,
          input.address,
        ];

        const [prior] = await tx.query<{ id: string; same: boolean }[]>(
          `SELECT id,(service_id=$3 AND municipality_code=$4 AND description=$5 AND scheduled_at=$6 AND private_address=$7) AS same FROM siryaxis.service_request WHERE owner_uid=$1 AND request_id=$2`,
          args,
        );
        if (prior) {
          if (!prior.same) throw new ConflictException();
          return { id: prior.id };
        }
        const [created] = await tx.query<PhotoId[]>(
          `INSERT INTO siryaxis.service_request(owner_uid,request_id,service_id,municipality_code,description,scheduled_at,private_address)
 SELECT $1::varchar,$2::uuid,s.id,m.code,$5::varchar,$6::timestamptz,$7::varchar FROM siryaxis.service s JOIN siryaxis.category c ON c.id=s.category_id CROSS JOIN siryaxis.municipality m
 WHERE s.id=$3 AND s.active AND c.active AND m.code=$4 AND $6::timestamptz>now() AND $6::timestamptz<=now()+interval '180 days'
 AND (SELECT count(*) FROM siryaxis.service_request WHERE owner_uid=$1 AND created_at>now()-interval '1 day')<10 RETURNING id`,
          args,
        );
        if (!created)
          throw new BadRequestException(
            "Revisá el servicio, el municipio y el horario futuro de hasta 180 días. Máximo diez solicitudes al día.",
          );
        return created;
      },
      true,
    );
  }
  @Put(":id/:action")
  @Header("Cache-Control", "no-store")
  @HttpCode(204)
  async transition(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("action") action: string,
  ) {
    if (action !== "publish" && action !== "cancel")
      throw new BadRequestException();
    await this.run(req, async (tx, uid) => {
      const current = await this.lock(tx, uid, id);
      const next = action === "publish" ? "publicada" : "cancelada";
      if (current === next) return;
      if (current === "cancelada") throw new ConflictException();
      if (action === "publish") {
        if (!/^\+502\d{8}$/.test(req.providerOwner?.phone_number ?? ""))
          throw new ForbiddenException(
            "Verificá tu teléfono de prueba +502 antes de publicar.",
          );
        const [valid] = await tx.query<{ id: string }[]>(
          `SELECT r.id FROM siryaxis.service_request r JOIN siryaxis.service s ON s.id=r.service_id JOIN siryaxis.category c ON c.id=s.category_id WHERE r.id=$1 AND r.scheduled_at>clock_timestamp() AND c.active AND s.active FOR SHARE OF s,c`,
          [id],
        );
        if (!valid)
          throw new ConflictException(
            "El horario venció o el servicio está inactivo.",
          );
      }
      await tx.query(
        "UPDATE siryaxis.service_request SET status=$3 WHERE id=$1 AND owner_uid=$2",
        [id, uid, next],
      );
    });
  }
  @Post(":id/photos")
  @UseInterceptors(
    FileInterceptor("image", {
      limits: { fileSize: MAX_UPLOAD, files: 1, fields: 0 },
    }),
  )
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["image"],
      properties: { image: { type: "string", format: "binary" } },
    },
  })
  @ApiCreatedResponse({ type: PhotoId })
  @Header("Cache-Control", "no-store")
  async upload(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFile() file: IncomingImage | undefined,
  ) {
    const bytes = await normalizeImage(file);
    const hash = createHash("sha256").update(bytes).digest("hex");
    return this.run(req, async (tx, uid) => {
      if ((await this.lock(tx, uid, id)) !== "borrador")
        throw new ConflictException();
      const rows = await tx.query<{ id: string; fingerprint: string }[]>(
        "SELECT id,fingerprint FROM siryaxis.request_photo WHERE request_id=$1",
        [id],
      );
      const prior = rows.find((x) => x.fingerprint === hash);
      if (prior) return { id: prior.id };
      if (rows.length >= 3) throw new ConflictException();
      const [result] = await tx.query<PhotoId[]>(
        "INSERT INTO siryaxis.request_photo(request_id,image,fingerprint) VALUES($1,$2,$3) RETURNING id",
        [id, bytes, hash],
      );
      return result;
    });
  }
  @Get(":id/photos/:photo")
  @Header("Cache-Control", "private, no-store")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiOkResponse({
    content: { "image/webp": { schema: { type: "string", format: "binary" } } },
  })
  async photo(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("photo", ParseUUIDPipe) photo: string,
  ) {
    const bytes = await this.run(req, async (tx, uid) => {
      const [row] = await tx.query<{ image: Buffer }[]>(
        "SELECT f.image FROM siryaxis.request_photo f JOIN siryaxis.service_request r ON r.id=f.request_id WHERE r.owner_uid=$1 AND r.id=$2 AND f.id=$3",
        [uid, id, photo],
      );
      if (!row) throw new NotFoundException();
      return row.image;
    });
    return new StreamableFile(bytes, { type: "image/webp" });
  }
  @Delete(":id/photos/:photo")
  @HttpCode(204)
  async remove(
    @Req() req: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("photo", ParseUUIDPipe) photo: string,
  ) {
    await this.run(req, async (tx, uid) => {
      if ((await this.lock(tx, uid, id)) !== "borrador")
        throw new ConflictException();
      const rows = await tx.query<{ id: string }[]>(
        "WITH removed AS (DELETE FROM siryaxis.request_photo WHERE request_id=$1 AND id=$2 RETURNING id) SELECT id FROM removed",
        [id, photo],
      );
      if (!rows.length) throw new NotFoundException();
    });
  }
}
