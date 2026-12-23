import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  ConflictException,
} from "@nestjs/common";
import type { DecodedIdToken } from "firebase-admin/auth";
import type { EntityManager } from "typeorm";
import { createHash } from "node:crypto";
import { AccountsService } from "../auth/accounts.service.js";
import { DatabaseService } from "../database/database.service.js";
import type {
  CoverageInput,
  HoursInput,
  OfferInput,
  PhotoDto,
  ProviderInput,
  ProviderProfileDto,
} from "./provider.dto.js";
import {
  normalizeImage,
  PhotoLinks,
  type IncomingImage,
} from "./provider-images.js";

type ProfileRow = Pick<
  ProviderProfileDto,
  "id" | "displayName" | "bio" | "baseMunicipalityCode"
>;

@Injectable()
export class ProviderService {
  private readonly links = new PhotoLinks();
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
  ) {}

  private async transaction<T>(
    owner: DecodedIdToken | undefined,
    action: (manager: EntityManager, uid: string) => Promise<T>,
  ): Promise<T> {
    if (!owner) throw new ForbiddenException();
    try {
      const db = await this.database.connect();
      return await db.transaction(async (manager) => {
        await this.accounts.requireActive(owner, manager);
        return action(manager, owner.uid);
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException(
        "Perfil de proveedor no disponible",
      );
    }
  }

  private async profile(
    manager: EntityManager,
    uid: string,
    write = false,
  ): Promise<ProfileRow | undefined> {
    const [row] = await manager.query<ProfileRow[]>(
      `SELECT id,display_name AS "displayName",bio,base_municipality_code AS "baseMunicipalityCode" FROM siryaxis.provider_profile WHERE owner_uid=$1 ${write ? "FOR UPDATE" : "FOR SHARE"}`,
      [uid],
    );
    return row;
  }

  private async photoList(
    manager: EntityManager,
    uid: string,
    providerId: string,
  ): Promise<PhotoDto[]> {
    const photos = await manager.query<{ id: string }[]>(
      "SELECT id FROM siryaxis.provider_photo WHERE provider_id=$1 ORDER BY created_at,id",
      [providerId],
    );
    return photos.map(({ id }) => ({ id, url: this.links.create(uid, id) }));
  }

  private async read(
    manager: EntityManager,
    uid: string,
    row: ProfileRow,
  ): Promise<ProviderProfileDto> {
    const offers = await manager.query<OfferInput[]>(
      `SELECT service_id AS "serviceId",price_from_centavos AS "priceFromCentavos",pricing_unit AS "pricingUnit",modality FROM siryaxis.provider_offer WHERE provider_id=$1 ORDER BY service_id`,
      [row.id],
    );
    const coverage = await manager.query<CoverageInput[]>(
      `SELECT municipality_code AS "municipalityCode",travel_fee_centavos AS "travelFeeCentavos" FROM siryaxis.provider_coverage WHERE provider_id=$1 ORDER BY municipality_code`,
      [row.id],
    );
    const hours = await manager.query<HoursInput[]>(
      `SELECT weekday,start_minute AS "startMinute",end_minute AS "endMinute" FROM siryaxis.provider_hours WHERE provider_id=$1 ORDER BY weekday,start_minute`,
      [row.id],
    );
    return {
      ...row,
      status: "borrador",
      offers,
      coverage,
      hours,
      photos: await this.photoList(manager, uid, row.id),
    };
  }

  get(owner: DecodedIdToken | undefined): Promise<ProviderProfileDto> {
    return this.transaction(owner, async (manager, uid) => {
      const row = await this.profile(manager, uid);
      if (!row)
        throw new NotFoundException("Aún no existe perfil de proveedor");
      return this.read(manager, uid, row);
    });
  }

  save(
    owner: DecodedIdToken | undefined,
    input: ProviderInput,
  ): Promise<ProviderProfileDto> {
    return this.transaction(owner, async (manager, uid) => {
      const codes = [
        ...new Set([
          input.baseMunicipalityCode,
          ...input.coverage.map((item) => item.municipalityCode),
        ]),
      ];
      const places = await manager.query<{ code: string }[]>(
        "SELECT code FROM siryaxis.municipality WHERE code=ANY($1::varchar[])",
        [codes],
      );
      if (places.length !== codes.length)
        throw new BadRequestException("Municipio inexistente");
      const services = await manager.query<{ id: string }[]>(
        `SELECT s.id FROM siryaxis.service s
        JOIN siryaxis.category c ON c.id=s.category_id
        WHERE s.id=ANY($1::uuid[]) AND s.active AND c.active ORDER BY s.id FOR SHARE OF s,c`,
        [input.offers.map((item) => item.serviceId)],
      );
      if (services.length !== input.offers.length)
        throw new BadRequestException("Servicio inexistente o inactivo");
      const [row] = await manager.query<ProfileRow[]>(
        `INSERT INTO siryaxis.provider_profile(owner_uid,display_name,bio,base_municipality_code)
        VALUES ($1,$2,$3,$4) ON CONFLICT (owner_uid) DO UPDATE SET display_name=EXCLUDED.display_name,
        bio=EXCLUDED.bio,base_municipality_code=EXCLUDED.base_municipality_code,updated_at=CURRENT_TIMESTAMP
        RETURNING id,display_name AS "displayName",bio,base_municipality_code AS "baseMunicipalityCode"`,
        [uid, input.displayName, input.bio, input.baseMunicipalityCode],
      );
      await manager.query(
        "DELETE FROM siryaxis.provider_offer WHERE provider_id=$1",
        [row.id],
      );
      await manager.query(
        "DELETE FROM siryaxis.provider_coverage WHERE provider_id=$1",
        [row.id],
      );
      await manager.query(
        "DELETE FROM siryaxis.provider_hours WHERE provider_id=$1",
        [row.id],
      );
      await manager.query(
        `INSERT INTO siryaxis.provider_offer(provider_id,service_id,price_from_centavos,pricing_unit,modality)
        SELECT $1,"serviceId","priceFromCentavos","pricingUnit",modality FROM jsonb_to_recordset($2::jsonb)
        AS item("serviceId" uuid,"priceFromCentavos" integer,"pricingUnit" text,modality text)`,
        [row.id, JSON.stringify(input.offers)],
      );
      await manager.query(
        `INSERT INTO siryaxis.provider_coverage(provider_id,municipality_code,travel_fee_centavos)
        SELECT $1,"municipalityCode","travelFeeCentavos" FROM jsonb_to_recordset($2::jsonb)
        AS item("municipalityCode" varchar,"travelFeeCentavos" integer)`,
        [row.id, JSON.stringify(input.coverage)],
      );
      await manager.query(
        `INSERT INTO siryaxis.provider_hours(provider_id,weekday,start_minute,end_minute)
        SELECT $1,weekday,"startMinute","endMinute" FROM jsonb_to_recordset($2::jsonb)
        AS item(weekday smallint,"startMinute" smallint,"endMinute" smallint)`,
        [row.id, JSON.stringify(input.hours)],
      );
      return this.read(manager, uid, row);
    });
  }

  async upload(
    owner: DecodedIdToken | undefined,
    file: IncomingImage | undefined,
  ): Promise<PhotoDto> {
    const image = await normalizeImage(file);
    const hash = createHash("sha256").update(image).digest("hex");
    return this.transaction(owner, async (manager, uid) => {
      const profile = await this.profile(manager, uid, true);
      if (!profile)
        throw new NotFoundException("Guarda el perfil antes de subir imágenes");
      const photos = await manager.query<{ id: string; sha256: string }[]>(
        "SELECT id,sha256 FROM siryaxis.provider_photo WHERE provider_id=$1",
        [profile.id],
      );
      const existing = photos.find((photo) => photo.sha256 === hash);
      if (existing)
        return { id: existing.id, url: this.links.create(uid, existing.id) };
      if (photos.length >= 6)
        throw new ConflictException("El portafolio admite hasta seis imágenes");
      const [photo] = await manager.query<{ id: string }[]>(
        "INSERT INTO siryaxis.provider_photo(provider_id,sha256,image) VALUES ($1,$2,$3) RETURNING id",
        [profile.id, hash, image],
      );
      return { id: photo.id, url: this.links.create(uid, photo.id) };
    });
  }

  photo(
    owner: DecodedIdToken | undefined,
    id: string,
    expires: unknown,
    signature: unknown,
  ): Promise<Buffer> {
    return this.transaction(owner, async (manager, uid) => {
      this.links.verify(uid, id, expires, signature);
      const [photo] = await manager.query<{ image: Buffer }[]>(
        `SELECT p.image FROM siryaxis.provider_photo p JOIN siryaxis.provider_profile profile ON p.provider_id=profile.id WHERE p.id=$1 AND profile.owner_uid=$2`,
        [id, uid],
      );
      if (!photo) throw new NotFoundException("Imagen no encontrada");
      return photo.image;
    });
  }

  removePhoto(owner: DecodedIdToken | undefined, id: string): Promise<void> {
    return this.transaction(owner, async (manager, uid) => {
      const profile = await this.profile(manager, uid, true);
      if (!profile) throw new NotFoundException("Imagen no encontrada");
      const [removed] = await manager.query<{ id: string }[]>(
        "WITH removed AS (DELETE FROM siryaxis.provider_photo WHERE id=$1 AND provider_id=$2 RETURNING id) SELECT id FROM removed",
        [id, profile.id],
      );
      if (!removed) throw new NotFoundException("Imagen no encontrada");
    });
  }
}
