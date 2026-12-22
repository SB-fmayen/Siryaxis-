import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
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
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { AccountsService, TERMS } from "./accounts.service.js";
import { DAY, IdentityService } from "./identity.service.js";

const COOKIE = "__Host-siryaxis";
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
type HttpHeaders = Record<string, string | string[] | undefined>;
function bearer(headers: HttpHeaders): string {
  const header = headers.authorization;
  const token =
    typeof header === "string" && /^Bearer ([^\s,]+)$/i.exec(header)?.[1];
  if (!token || token.length > 8192) throw new UnauthorizedException();
  return token;
}
function credential(headers: HttpHeaders) {
  const cookies =
    typeof headers.cookie === "string"
      ? headers.cookie
          .split(";")
          .map((part) => part.trim())
          .filter((part) => part.startsWith(COOKIE + "="))
      : [];
  if (cookies.length === 0) return { value: bearer(headers), cookie: false };
  const value = cookies[0].slice(COOKIE.length + 1);
  if (
    headers.authorization ||
    cookies.length !== 1 ||
    !value ||
    value.length > 8192
  )
    throw new UnauthorizedException();
  return { value, cookie: true };
}
function requireBrowserOrigin(headers: HttpHeaders) {
  if (
    headers.origin !== "http://127.0.0.1:" + (process.env.PORT ?? "3001") ||
    headers["x-siryaxis-request"] !== "session"
  )
    throw new ForbiddenException();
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
