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
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import {
  CatalogEditorGuard,
  type CatalogEditorRequest,
} from "../auth/catalog-editor.guard.js";
import { COOKIE } from "../auth/credentials.js";
import {
  CatalogCategory,
  CatalogInput,
  CatalogItem,
  validateCatalogInput,
} from "./catalog.dto.js";
import { CatalogService } from "./catalog.service.js";

@ApiTags("catálogo")
@ApiServiceUnavailableResponse()
@Controller("api/v1/categories")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  @ApiOkResponse({ type: [CatalogCategory] })
  list() {
    return this.catalog.list(false);
  }
}

@ApiTags("administración del catálogo")
@ApiBearerAuth()
@ApiCookieAuth(COOKIE)
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiBadRequestResponse()
@ApiNotFoundResponse()
@ApiConflictResponse()
@ApiServiceUnavailableResponse()
@UseGuards(CatalogEditorGuard)
@Controller("api/v1/admin/categories")
export class CatalogAdminController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: [CatalogCategory] })
  list() {
    return this.catalog.list(true);
  }

  @Post()
  @ApiBody({ type: CatalogInput })
  @ApiCreatedResponse({ type: CatalogItem })
  create(@Req() request: CatalogEditorRequest, @Body() body: unknown) {
    return this.catalog.createCategory(
      request.catalogEditor,
      validateCatalogInput(body),
    );
  }

  @Put(":categoryId")
  @ApiBody({ type: CatalogInput })
  @ApiOkResponse({ type: CatalogItem })
  update(
    @Req() request: CatalogEditorRequest,
    @Param("categoryId", ParseUUIDPipe) categoryId: string,
    @Body() body: unknown,
  ) {
    return this.catalog.updateCategory(
      request.catalogEditor,
      categoryId,
      validateCatalogInput(body),
    );
  }

  @Delete(":categoryId")
  @HttpCode(204)
  @ApiNoContentResponse()
  async deactivate(
    @Req() request: CatalogEditorRequest,
    @Param("categoryId", ParseUUIDPipe) categoryId: string,
  ) {
    await this.catalog.deactivateCategory(request.catalogEditor, categoryId);
  }

  @Post(":categoryId/services")
  @ApiBody({ type: CatalogInput })
  @ApiCreatedResponse({ type: CatalogItem })
  createService(
    @Req() request: CatalogEditorRequest,
    @Param("categoryId", ParseUUIDPipe) categoryId: string,
    @Body() body: unknown,
  ) {
    return this.catalog.createService(
      request.catalogEditor,
      categoryId,
      validateCatalogInput(body),
    );
  }

  @Put(":categoryId/services/:serviceId")
  @ApiBody({ type: CatalogInput })
  @ApiOkResponse({ type: CatalogItem })
  updateService(
    @Req() request: CatalogEditorRequest,
    @Param("categoryId", ParseUUIDPipe) categoryId: string,
    @Param("serviceId", ParseUUIDPipe) serviceId: string,
    @Body() body: unknown,
  ) {
    return this.catalog.updateService(
      request.catalogEditor,
      categoryId,
      serviceId,
      validateCatalogInput(body),
    );
  }

  @Delete(":categoryId/services/:serviceId")
  @HttpCode(204)
  @ApiNoContentResponse()
  async deactivateService(
    @Req() request: CatalogEditorRequest,
    @Param("categoryId", ParseUUIDPipe) categoryId: string,
    @Param("serviceId", ParseUUIDPipe) serviceId: string,
  ) {
    await this.catalog.deactivateService(
      request.catalogEditor,
      categoryId,
      serviceId,
    );
  }
}
