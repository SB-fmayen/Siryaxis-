import {
  BadRequestException,
  Body,
  Controller,
  UseGuards,
  Get,
  Header,
  Headers,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiNoContentResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { AccountsService, TERMS } from "./accounts.service.js";
import { DAY, IdentityService } from "./identity.service.js";

import {
  COOKIE,
  bearer,
  credential,
  requireBrowserOrigin,
  type HttpHeaders,
} from "./credentials.js";
import { CatalogEditorGuard } from "./catalog-editor.guard.js";
const accountResponse = {
  schema: {
    type: "object",
    required: ["role", "termsVersion", "emailVerified", "phone502"],
    properties: {
      role: { type: "string", enum: ["cliente"] },
      termsVersion: { type: "string", enum: [TERMS] },
      emailVerified: { type: "boolean" },
      phone502: { type: "boolean" },
    },
  },
};
const cookieOptions = {
  path: "/",
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
};
interface SessionResponse {
  cookie(
    name: string,
    value: string,
    options: typeof cookieOptions & { maxAge: number },
  ): void;
  clearCookie(name: string, options: typeof cookieOptions): void;
}
@ApiTags("identidad local")
@ApiUnauthorizedResponse({ description: "Sesión ausente, caducada o revocada" })
@ApiForbiddenResponse({ description: "Cuenta o acción sin autorización" })
@Controller("api/v1/auth")
export class AuthController {
  constructor(
    private readonly identity: IdentityService,
    private readonly accounts: AccountsService,
  ) {}

  @Post("register")
  @Header("Cache-Control", "no-store")
  @ApiOkResponse(accountResponse)
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiBody({
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["termsVersion"],
      properties: { termsVersion: { type: "string", enum: [TERMS] } },
    },
  })
  async register(@Headers() headers: HttpHeaders, @Body() body: unknown) {
    const user = await this.identity.verify(bearer(headers), false);
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      !("termsVersion" in body) ||
      body.termsVersion !== TERMS
    )
      throw new BadRequestException(
        "Se requiere aceptación de los términos de demostración actuales",
      );
    await this.accounts.register(user.uid);
    return this.accounts.current(user);
  }

  @Get("permissions/catalog-edit")
  @UseGuards(CatalogEditorGuard)
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  @ApiBearerAuth()
  @ApiCookieAuth(COOKIE)
  @ApiNoContentResponse({
    description: "La sesi?n actual puede editar el cat?logo",
  })
  catalogEditPermission(): void {}

  @Get("me")
  @ApiOkResponse(accountResponse)
  @Header("Cache-Control", "no-store")
  @ApiBearerAuth()
  @ApiCookieAuth(COOKIE)
  async me(@Headers() headers: HttpHeaders) {
    const auth = credential(headers);
    return this.accounts.current(
      await this.identity.verify(auth.value, auth.cookie),
    );
  }

  @Post("session")
  @HttpCode(204)
  @ApiBearerAuth()
  async session(
    @Headers() headers: HttpHeaders,
    @Res({ passthrough: true }) response: SessionResponse,
  ) {
    requireBrowserOrigin(headers);
    const token = bearer(headers);
    const user = await this.identity.verify(token, false);
    if (Date.now() / 1000 - user.auth_time > 300)
      throw new UnauthorizedException();
    await this.accounts.current(user);
    response.cookie(COOKIE, await this.identity.session(token), {
      ...cookieOptions,
      maxAge: DAY,
    });
  }

  @Post("logout")
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiCookieAuth(COOKIE)
  async logout(
    @Headers() headers: HttpHeaders,
    @Res({ passthrough: true }) response: SessionResponse,
  ) {
    const auth = credential(headers);
    if (auth.cookie) requireBrowserOrigin(headers);
    const user = await this.identity.verify(auth.value, auth.cookie);
    await this.accounts.endSessions(user.uid);
    await this.identity.revoke(user.uid);
    response.clearCookie(COOKIE, cookieOptions);
  }
}
