import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
export const COOKIE = "__Host-siryaxis";
export type HttpHeaders = Record<string, string | string[] | undefined>;
export function bearer(headers: HttpHeaders): string {
  const header = headers.authorization;
  const token =
    typeof header === "string" && /^Bearer ([^\s,]+)$/i.exec(header)?.[1];
  if (!token || token.length > 8192) throw new UnauthorizedException();
  return token;
}
export function credential(headers: HttpHeaders) {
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
export function requireBrowserOrigin(headers: HttpHeaders) {
  if (
    headers.origin !== "http://127.0.0.1:" + (process.env.PORT ?? "3001") ||
    headers["x-siryaxis-request"] !== "session"
  )
    throw new ForbiddenException();
}
