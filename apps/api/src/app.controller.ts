import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiTags } from "@nestjs/swagger";

@ApiTags("service")
@Controller()
export class AppController {
  @Get()
  @ApiOkResponse({
    schema: {
      type: "object",
      properties: { name: { type: "string", enum: ["Siryaxis"] } },
      required: ["name"],
    },
  })
  getInfo() {
    return { name: "Siryaxis" };
  }

  @Get("api/v1")
  @ApiOkResponse({
    schema: {
      type: "object",
      properties: { name: { type: "string", enum: ["Siryaxis"] } },
      required: ["name"],
    },
  })
  getVersionedInfo() {
    return this.getInfo();
  }
}
