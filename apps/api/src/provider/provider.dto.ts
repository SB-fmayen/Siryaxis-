import { BadRequestException } from "@nestjs/common";
import { ApiProperty } from "@nestjs/swagger";

export class OfferInput {
  @ApiProperty({ format: "uuid" }) serviceId!: string;
  @ApiProperty({ minimum: 1, maximum: 10000000, example: 15000 })
  priceFromCentavos!: number;
  @ApiProperty({ enum: ["hora", "servicio"] }) pricingUnit!:
    "hora" | "servicio";
  @ApiProperty({ enum: ["presencial", "remoto", "ambos"] }) modality!:
    "presencial" | "remoto" | "ambos";
}

export class CoverageInput {
  @ApiProperty({ example: "0135", pattern: "^[0-9]{4}$" })
  municipalityCode!: string;
  @ApiProperty({ minimum: 0, maximum: 10000000, example: 2500 })
  travelFeeCentavos!: number;
}

export class HoursInput {
  @ApiProperty({
    minimum: 1,
    maximum: 7,
    description: "1 = lunes, 7 = domingo",
  })
  weekday!: number;
  @ApiProperty({ example: 480, minimum: 0, maximum: 1439 })
  startMinute!: number;
  @ApiProperty({ example: 1020, minimum: 1, maximum: 1440 }) endMinute!: number;
}

export class ProviderInput {
  @ApiProperty({ minLength: 2, maxLength: 100 }) displayName!: string;
  @ApiProperty({ maxLength: 1000 }) bio!: string;
  @ApiProperty({ pattern: "^[0-9]{4}$" }) baseMunicipalityCode!: string;
  @ApiProperty({ type: [OfferInput], minItems: 1, maxItems: 20 })
  offers!: OfferInput[];
  @ApiProperty({ type: [CoverageInput], minItems: 1, maxItems: 50 })
  coverage!: CoverageInput[];
  @ApiProperty({ type: [HoursInput], minItems: 1, maxItems: 14 })
  hours!: HoursInput[];
}

export class PhotoDto {
  @ApiProperty({ format: "uuid" }) id!: string;
  @ApiProperty({
    description: "Ruta temporal que requiere la sesión del propietario",
  })
  url!: string;
}

export class ProviderProfileDto extends ProviderInput {
  @ApiProperty({ format: "uuid" }) id!: string;
  @ApiProperty({ enum: ["borrador"] }) status!: "borrador";
  @ApiProperty({ type: [PhotoDto] }) photos!: PhotoDto[];
}

const invalid = () => new BadRequestException("Datos del perfil inválidos");

function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw invalid();
  const result = value as Record<string, unknown>;
  if (
    Object.keys(result).length !== keys.length ||
    !keys.every((key) => Object.hasOwn(result, key))
  )
    throw invalid();
  return result;
}

function text(value: unknown, min: number, max: number): string {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max ||
    /[\p{Cc}\p{Cf}]/u.test(value.replaceAll("\n", ""))
  )
    throw invalid();
  return value.trim();
}

function integer(value: unknown, min: number, max: number): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    throw invalid();
  return value;
}

function code(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9]{4}$/.test(value)) throw invalid();
  return value;
}

function array(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > max)
    throw invalid();
  return value;
}

export function validateProviderInput(body: unknown): ProviderInput {
  const input = object(body, [
    "displayName",
    "bio",
    "baseMunicipalityCode",
    "offers",
    "coverage",
    "hours",
  ]);
  const displayName = text(input.displayName, 2, 100);
  if (displayName.includes("\n")) throw invalid();
  const offers = array(input.offers, 20).map((value) => {
    const offer = object(value, [
      "serviceId",
      "priceFromCentavos",
      "pricingUnit",
      "modality",
    ]);
    if (
      typeof offer.serviceId !== "string" ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(offer.serviceId) ||
      (offer.pricingUnit !== "hora" && offer.pricingUnit !== "servicio") ||
      (offer.modality !== "presencial" &&
        offer.modality !== "remoto" &&
        offer.modality !== "ambos")
    )
      throw invalid();
    return {
      serviceId: offer.serviceId.toLowerCase(),
      priceFromCentavos: integer(offer.priceFromCentavos, 1, 10000000),
      pricingUnit: offer.pricingUnit,
      modality: offer.modality,
    } satisfies OfferInput;
  });
  const coverage = array(input.coverage, 50).map((value) => {
    const place = object(value, ["municipalityCode", "travelFeeCentavos"]);
    return {
      municipalityCode: code(place.municipalityCode),
      travelFeeCentavos: integer(place.travelFeeCentavos, 0, 10000000),
    };
  });
  if (
    new Set(offers.map((item) => item.serviceId)).size !== offers.length ||
    new Set(coverage.map((item) => item.municipalityCode)).size !==
      coverage.length
  )
    throw invalid();
  const hours = array(input.hours, 14)
    .map((value) => {
      const hour = object(value, ["weekday", "startMinute", "endMinute"]);
      return {
        weekday: integer(hour.weekday, 1, 7),
        startMinute: integer(hour.startMinute, 0, 1439),
        endMinute: integer(hour.endMinute, 1, 1440),
      };
    })
    .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute);
  for (const [index, hour] of hours.entries()) {
    const previous = hours[index - 1];
    if (
      hour.endMinute <= hour.startMinute ||
      (previous?.weekday === hour.weekday &&
        previous.endMinute > hour.startMinute)
    )
      throw invalid();
  }
  return {
    displayName,
    bio: text(input.bio, 0, 1000),
    baseMunicipalityCode: code(input.baseMunicipalityCode),
    offers,
    coverage,
    hours,
  };
}
