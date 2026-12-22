import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { DecodedIdToken } from "firebase-admin/auth";
import { QueryFailedError } from "typeorm";
import { DatabaseService } from "../database/database.service.js";
import { AccountsService } from "../auth/accounts.service.js";
import type {
  CatalogCategory,
  CatalogInput,
  CatalogItem,
} from "./catalog.dto.js";

type Change = "create" | "update" | "deactivate";
type Entity = "category" | "service";

@Injectable()
export class CatalogService {
  constructor(
    private readonly database: DatabaseService,
    private readonly accounts: AccountsService,
  ) {}

  async list(includeInactive: boolean): Promise<CatalogCategory[]> {
    try {
      const db = await this.database.connect();
      return await db.query<CatalogCategory[]>(
        `
        SELECT c.id,c.name,c.slug,c.risk,c.active,
          COALESCE(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'slug',s.slug,'risk',s.risk,'active',s.active)
            ORDER BY s.slug) FILTER (WHERE s.id IS NOT NULL),'[]'::jsonb) AS services
        FROM siryaxis.category c
        LEFT JOIN siryaxis.service s ON s.category_id=c.id AND ($1 OR s.active)
        WHERE $1 OR c.active
        GROUP BY c.id
        ORDER BY c.slug`,
        [includeInactive],
      );
    } catch {
      throw new ServiceUnavailableException(
        "Catálogo de servicios no disponible",
      );
    }
  }

  private async change(
    actor: DecodedIdToken | undefined,
    entity: Entity,
    action: Change,
    sql: string,
    parameters: unknown[],
  ): Promise<CatalogItem> {
    if (!actor) throw new ForbiddenException();
    try {
      const db = await this.database.connect();
      return await db.transaction(async (manager) => {
        // La transacción bloquea el estado del permiso mientras se ejecuta el cambio.
        await this.accounts.requireCatalogEditor(actor, manager);
        const [item] = await manager.query<CatalogItem[]>(sql, parameters);
        if (!item)
          throw new NotFoundException("Elemento de catálogo no encontrado");
        await manager.query(
          "INSERT INTO siryaxis.catalog_change(actor_uid,entity_type,entity_id,action) VALUES ($1,$2,$3,$4)",
          [actor.uid, entity, item.id, action],
        );
        return item;
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === "23505"
      )
        throw new ConflictException("Código de catálogo duplicado");
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === "23503"
      )
        throw new NotFoundException("Categoría no encontrada");
      throw new ServiceUnavailableException(
        "No se pudo guardar el cambio del catálogo",
      );
    }
  }

  createCategory(actor: DecodedIdToken | undefined, input: CatalogInput) {
    return this.change(
      actor,
      "category",
      "create",
      "INSERT INTO siryaxis.category(name,slug,risk,active) VALUES ($1,$2,$3,$4) RETURNING id,name,slug,risk,active",
      [input.name, input.slug, input.risk, input.active],
    );
  }

  updateCategory(
    actor: DecodedIdToken | undefined,
    id: string,
    input: CatalogInput,
  ) {
    return this.change(
      actor,
      "category",
      "update",
      "WITH changed AS (UPDATE siryaxis.category SET name=$2,slug=$3,risk=$4,active=$5 WHERE id=$1 RETURNING id,name,slug,risk,active) SELECT * FROM changed",
      [id, input.name, input.slug, input.risk, input.active],
    );
  }

  deactivateCategory(actor: DecodedIdToken | undefined, id: string) {
    return this.change(
      actor,
      "category",
      "deactivate",
      "WITH changed AS (UPDATE siryaxis.category SET active=false WHERE id=$1 RETURNING id,name,slug,risk,active) SELECT * FROM changed",
      [id],
    );
  }

  createService(
    actor: DecodedIdToken | undefined,
    categoryId: string,
    input: CatalogInput,
  ) {
    return this.change(
      actor,
      "service",
      "create",
      "INSERT INTO siryaxis.service(category_id,name,slug,risk,active) VALUES ($1,$2,$3,$4,$5) RETURNING id,name,slug,risk,active",
      [categoryId, input.name, input.slug, input.risk, input.active],
    );
  }

  updateService(
    actor: DecodedIdToken | undefined,
    categoryId: string,
    id: string,
    input: CatalogInput,
  ) {
    return this.change(
      actor,
      "service",
      "update",
      "WITH changed AS (UPDATE siryaxis.service SET name=$3,slug=$4,risk=$5,active=$6 WHERE category_id=$1 AND id=$2 RETURNING id,name,slug,risk,active) SELECT * FROM changed",
      [categoryId, id, input.name, input.slug, input.risk, input.active],
    );
  }

  deactivateService(
    actor: DecodedIdToken | undefined,
    categoryId: string,
    id: string,
  ) {
    return this.change(
      actor,
      "service",
      "deactivate",
      "WITH changed AS (UPDATE siryaxis.service SET active=false WHERE category_id=$1 AND id=$2 RETURNING id,name,slug,risk,active) SELECT * FROM changed",
      [categoryId, id],
    );
  }
}
