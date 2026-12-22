import { BadRequestException } from "@nestjs/common";
import { ApiProperty } from "@nestjs/swagger";

export const risks = ["bajo", "medio", "alto"] as const;
export type Risk = (typeof risks)[number];

export class CatalogInput {
  @ApiProperty({ minLength: 2, maxLength: 100, example: "Plomería" })
  name!: string;
  @ApiProperty({
    maxLength: 80,
    pattern: "^[a-z0-9]+(-[a-z0-9]+)*$",
    example: "plomeria",
  })
  slug!: string;
  @ApiProperty({ enum: risks })
  risk!: Risk;
  @ApiProperty()
  active!: boolean;
}

export class CatalogItem extends CatalogInput {
  @ApiProperty({ format: "uuid" })
  id!: string;
}

export class CatalogCategory extends CatalogItem {
  @ApiProperty({ type: [CatalogItem] })
  services!: CatalogItem[];
}

export function validateCatalogInput(body: unknown): CatalogInput {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).length !== 4 ||
    !("name" in body) ||
    typeof body.name !== "string" ||
    body.name.trim().length < 2 ||
    body.name.trim().length > 100 ||
    /\p{C}/u.test(body.name) ||
    !("slug" in body) ||
    typeof body.slug !== "string" ||
    body.slug.length > 80 ||
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(body.slug) ||
    !("risk" in body) ||
    (body.risk !== "bajo" && body.risk !== "medio" && body.risk !== "alto") ||
    !("active" in body) ||
    typeof body.active !== "boolean"
  ) {
    throw new BadRequestException("Datos de catálogo inválidos");
  }
  if (body.active && body.risk === "alto") {
    throw new BadRequestException(
      "La activación de alto riesgo requiere controles aprobados",
    );
  }
  return {
    name: body.name.trim(),
    slug: body.slug,
    risk: body.risk,
    active: body.active,
  };
}
