import {
  Body,
  Controller,
  Delete,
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
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPayloadTooLargeResponse,
  ApiQuery,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { COOKIE } from "../auth/credentials.js";
import { ProviderGuard, type ProviderRequest } from "./provider.guard.js";
import {
  PhotoDto,
  ProviderInput,
  ProviderProfileDto,
  validateProviderInput,
} from "./provider.dto.js";
import { MAX_UPLOAD, type IncomingImage } from "./provider-images.js";
import { ProviderService } from "./provider.service.js";

@ApiTags("perfil privado del proveedor")
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@ApiServiceUnavailableResponse()
@UseGuards(ProviderGuard)
@Controller("api/v1/provider/me")
export class ProviderController {
  constructor(private readonly providers: ProviderService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: ProviderProfileDto })
  @ApiNotFoundResponse({ description: "La cuenta aún no tiene un perfil" })
  get(@Req() request: ProviderRequest) {
    return this.providers.get(request.providerOwner);
  }

  @Put()
  @Header("Cache-Control", "no-store")
  @ApiBody({ type: ProviderInput })
  @ApiOkResponse({ type: ProviderProfileDto })
  save(@Req() request: ProviderRequest, @Body() body: unknown) {
    return this.providers.save(
      request.providerOwner,
      validateProviderInput(body),
    );
  }

  @Post("photos")
  @UseInterceptors(
    FileInterceptor("image", {
      limits: { fileSize: MAX_UPLOAD, files: 1, fields: 0 },
    }),
  )
  @Header("Cache-Control", "no-store")
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["image"],
      properties: { image: { type: "string", format: "binary" } },
    },
  })
  @ApiCreatedResponse({ type: PhotoDto })
  @ApiConflictResponse({
    description: "El portafolio alcanzó el límite de seis imágenes",
  })
  @ApiPayloadTooLargeResponse()
  upload(
    @Req() request: ProviderRequest,
    @UploadedFile() image: IncomingImage | undefined,
  ) {
    return this.providers.upload(request.providerOwner, image);
  }

  @Get("photos/:id")
  @Header("Cache-Control", "no-store")
  @Header("Referrer-Policy", "no-referrer")
  @Header("X-Content-Type-Options", "nosniff")
  @ApiQuery({
    name: "expires",
    required: true,
    schema: { type: "string", pattern: "^[0-9]{1,12}$" },
    description: "Caducidad de la firma en segundos Unix",
  })
  @ApiQuery({
    name: "signature",
    required: true,
    schema: { type: "string", pattern: "^[0-9a-f]{64}$" },
  })
  @ApiNotFoundResponse()
  @ApiOkResponse({
    content: { "image/webp": { schema: { type: "string", format: "binary" } } },
  })
  async photo(
    @Req() request: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("expires") expires: unknown,
    @Query("signature") signature: unknown,
  ) {
    return new StreamableFile(
      await this.providers.photo(request.providerOwner, id, expires, signature),
      { type: "image/webp" },
    );
  }

  @Delete("photos/:id")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(
    @Req() request: ProviderRequest,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.providers.removePhoto(request.providerOwner, id);
  }
}
