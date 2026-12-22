import { BadRequestException, Controller, Get, Query } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiProperty,
  ApiQuery,
  ApiServiceUnavailableResponse,
  ApiTags,
} from "@nestjs/swagger";
import { GeographyService } from "./geography.service.js";

class DepartmentDto {
  @ApiProperty({ example: "01", pattern: "^[0-9]{2}$" })
  code!: string;
  @ApiProperty({ example: "Guatemala" })
  name!: string;
}

class MunicipalityDto {
  @ApiProperty({ example: "0135", pattern: "^[0-9]{4}$" })
  code!: string;
  @ApiProperty({ example: "Amatitlán" })
  name!: string;
  @ApiProperty({ example: "01", pattern: "^[0-9]{2}$" })
  departmentCode!: string;
}

@ApiTags("geografía")
@ApiServiceUnavailableResponse({
  description: "Catálogo territorial no disponible",
})
@Controller("api/v1")
export class GeographyController {
  constructor(private readonly geography: GeographyService) {}

  @Get("departments")
  @ApiOkResponse({ type: [DepartmentDto] })
  departments() {
    return this.geography.departments();
  }

  @Get("municipalities")
  @ApiQuery({
    name: "departmentCode",
    required: false,
    schema: { type: "string", pattern: "^(0[1-9]|1[0-9]|2[0-2])$" },
  })
  @ApiOkResponse({ type: [MunicipalityDto] })
  @ApiBadRequestResponse({ description: "Código departamental inválido" })
  municipalities(@Query("departmentCode") departmentCode?: unknown) {
    if (
      departmentCode !== undefined &&
      (typeof departmentCode !== "string" ||
        !/^(0[1-9]|1[0-9]|2[0-2])$/.test(departmentCode))
    ) {
      throw new BadRequestException("Código departamental inválido");
    }
    return this.geography.municipalities(departmentCode);
  }
}
