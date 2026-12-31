import {
  BadRequestException,
  Controller,
  Get,
  Header,
  NotFoundException,
  Query,
} from "@nestjs/common";
import { ApiOkResponse, ApiProperty, ApiQuery, ApiTags } from "@nestjs/swagger";
import { pilotEnabled } from "./auth/identity.service.js";
import { DatabaseService } from "./database/database.service.js";
import { uuidPattern } from "./verification/verification.service.js";

class Listing {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() category!: string;
  @ApiProperty() description!: string;
  @ApiProperty({ type: [String] }) coverage!: string[];
}
class DirectoryPage {
  @ApiProperty({ type: [Listing] }) items!: Listing[];
  @ApiProperty() more!: boolean;
}
class LocalCategory {
  @ApiProperty() code!: string;
  @ApiProperty() municipality!: string;
  @ApiProperty() department!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() category!: string;
}
const allowed = {
  municipality: /^[0-9]{4}$/,
  category: /^[a-z0-9]+(-[a-z0-9]+)*$/,
  page: /^[1-9][0-9]{0,4}$/,
  q: /^[^\x00-\x1f]{0,80}$/u,
  provider: uuidPattern,
};
const fold = (value: string) =>
  `translate(lower(${value}),'áéíóúüñ','aeiouun')`;

@ApiTags("Directorio local")
@Controller("api/v1/directory")
export class DirectoryController {
  constructor(private readonly database: DatabaseService) {}
  @Get("locations")
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: [LocalCategory] })
  async locations(): Promise<LocalCategory[]> {
    if (!pilotEnabled()) throw new NotFoundException();
    const db = await this.database.connect();
    return db.query(`SELECT DISTINCT m.code,m.name AS municipality,d.name AS department,c.slug,c.name AS category
    FROM siryaxis.eligible_offer e JOIN siryaxis.municipality m ON m.code=e.municipality_code
    JOIN siryaxis.department d ON d.code=m.department_code
    JOIN siryaxis.service s ON s.id=e.service_id JOIN siryaxis.category c ON c.id=s.category_id
    ORDER BY m.code,c.slug LIMIT 49999`);
  }
  @Get()
  @Header("Cache-Control", "no-store")
  @ApiQuery({ name: "municipality", required: true, type: String })
  @ApiQuery({ name: "category", required: false, type: String })
  @ApiQuery({ name: "q", required: false, type: String })
  @ApiQuery({ name: "page", required: false, type: String })
  @ApiQuery({ name: "provider", required: false, type: String })
  @ApiOkResponse({ type: DirectoryPage })
  async search(
    @Query() query: Record<string, unknown>,
  ): Promise<DirectoryPage> {
    if (!pilotEnabled()) throw new NotFoundException();
    for (const [key, value] of Object.entries(query)) {
      if (
        !Object.hasOwn(allowed, key) ||
        typeof value !== "string" ||
        value.length > 80 ||
        !allowed[key as keyof typeof allowed].test(value)
      )
        throw new BadRequestException();
    }
    if (!query.municipality) throw new BadRequestException();
    const db = await this.database.connect();
    const rows = await db.query<Listing[]>(
      `WITH matches AS (
    SELECT e.provider_id,p.display_name,c.name AS category,s.name AS service,o.price_from_centavos,o.pricing_unit
    FROM siryaxis.eligible_offer e
    JOIN siryaxis.provider_profile p ON p.id=e.provider_id
    JOIN siryaxis.provider_offer o ON o.provider_id=e.provider_id AND o.service_id=e.service_id
    JOIN siryaxis.service s ON s.id=e.service_id JOIN siryaxis.category c ON c.id=s.category_id
    WHERE e.municipality_code=$1 AND ($2::text IS NULL OR c.slug=$2)
      AND ($3::uuid IS NULL OR p.id=$3)
      AND strpos(${fold("concat_ws(' ',p.display_name,c.name,s.name)")},$4)>0
  ), page AS (
    SELECT provider_id AS id,display_name AS name,string_agg(DISTINCT category,', ' ORDER BY category) AS category,
      string_agg(service || ' desde Q' || (price_from_centavos::numeric/100)::numeric(10,2)::text || ' por ' || pricing_unit,' · ' ORDER BY service,category) AS description
    FROM matches GROUP BY provider_id,display_name ORDER BY display_name,provider_id LIMIT 11 OFFSET $5
  )
  SELECT page.*, ARRAY(SELECT m.name FROM siryaxis.provider_coverage g JOIN siryaxis.municipality m ON m.code=g.municipality_code WHERE g.provider_id=page.id ORDER BY m.name,m.code) AS coverage
  FROM page ORDER BY name,id`,
      [
        query.municipality,
        query.category ?? null,
        query.provider ?? null,
        String(query.q ?? "")
          .trim()
          .toLowerCase()
          .normalize("NFD")
          .replace(/\p{M}/gu, ""),
        (Number(query.page ?? 1) - 1) * 10,
      ],
    );
    return { items: rows.slice(0, 10), more: rows.length > 10 };
  }
}
